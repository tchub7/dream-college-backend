import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { db, pool } from '../config/database.js';
import { districts, mandals, states, villages } from '../db/schema/index.js';

type Row = Record<string, string> & { __row: string };
type Args = {
  dir: string;
  paths: Partial<Record<'states' | 'districts' | 'mandals' | 'villages', string>>;
  seedStates: Array<{ sourceKey: string; name: string; lgdCode: string | null }>;
  dryRun: boolean;
};
type Issue = { file: string; row: string; id: string; reason: string };
type Counters = Record<'inserted' | 'updated' | 'unchanged' | 'unmatched', number>;

const slug = (value: string) =>
  value.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const clean = (value: unknown) => String(value ?? '').trim();
const normalizeHeader = (header: string) => header.trim().replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const canonicalHeader = (header: string) => ({ vill_status: 'status', vill_category: 'category' })[header] ?? header;

function parseCsv(text: string, file: string): Row[] {
  const input = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]!;
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { record.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      record.push(field); field = '';
      if (record.some((cell) => cell.trim() !== '')) records.push(record);
      record = [];
    } else field += char;
  }
  if (quoted) throw new Error(`${file}: CSV has an unterminated quoted field`);
  if (field.length || record.length) {
    record.push(field);
    if (record.some((cell) => cell.trim() !== '')) records.push(record);
  }
  if (!records.length) return [];
  const headers = records[0]!.map((header) => canonicalHeader(normalizeHeader(header)));
  if (new Set(headers).size !== headers.length) throw new Error(`${file}: headers collide after camelCase-to-snake_case normalization`);
  return records.slice(1).map((cells, index) => {
    if (cells.length !== headers.length) throw new Error(`${file}: row ${index + 2} has ${cells.length} columns; expected ${headers.length}`);
    return Object.fromEntries(headers.map((header, cell) => [header, cells[cell]!.trim()]).concat([['__row', String(index + 2)]])) as Row;
  });
}

async function parseSource(path: string): Promise<Row[]> {
  const raw = await readFile(path, 'utf8');
  if (path.toLowerCase().endsWith('.json')) {
    const json: unknown = JSON.parse(raw);
    if (!Array.isArray(json)) throw new Error(`${path}: expected a JSON array`);
    return json.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`${path}: row ${index + 1} must be an object`);
      const values = Object.fromEntries(Object.entries(item).map(([key, value]) => [canonicalHeader(normalizeHeader(key)), clean(value)]));
      return { ...values, __row: String(index + 1) } as Row;
    });
  }
  return parseCsv(raw, path);
}

function parseArgs(argv: string[]): Args {
  const dir = resolve(process.cwd(), 'data', 'locations');
  const result: Args = { dir, paths: {}, seedStates: [], dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const [rawKey, rawValue] = argv[i]!.startsWith('--') ? argv[i]!.slice(2).split('=', 2) : ['', undefined];
    if (!rawKey) throw new Error(`Unexpected argument: ${argv[i]}`);
    if (rawKey === 'dry-run') { result.dryRun = true; continue; }
    const value = rawValue ?? argv[++i];
    if (!value) throw new Error(`Missing value for --${rawKey}`);
    if (rawKey === 'dir') result.dir = resolve(value);
    else if (rawKey === 'states' || rawKey === 'districts' || rawKey === 'mandals' || rawKey === 'villages') result.paths[rawKey] = resolve(value);
    else if (rawKey === 'state') {
      const [sourceKey, name, lgdCode] = value.split(':');
      if (!sourceKey || !name) throw new Error('--state format is source-slug:State Name[:LGD code]');
      result.seedStates.push({ sourceKey: slug(sourceKey), name: name.trim(), lgdCode: lgdCode?.trim() || null });
    } else throw new Error(`Unknown argument: --${rawKey}`);
  }
  return result;
}

async function locateFile(args: Args, kind: 'states' | 'districts' | 'mandals' | 'villages', required: boolean) {
  const explicit = args.paths[kind];
  if (explicit) {
    if (!existsSync(explicit)) throw new Error(`${kind} input file not found: ${explicit}`);
    return explicit;
  }
  for (const extension of ['json', 'csv']) {
    const candidate = resolve(args.dir, `${kind}.${extension}`);
    if (existsSync(candidate)) return candidate;
  }
  if (required) throw new Error(`Missing ${kind} input. Pass --${kind} <file> or place ${kind}.json/.csv under ${args.dir}`);
  return undefined;
}

function keyOf(row: Row) { return slug(row.source_key || row.id || row.name || ''); }
function label(row: Row) { return clean(row.name); }
function code(row: Row) { return clean(row.lgd_code) || null; }
function addAlias(map: Map<string, string[]>, key: string, id: string) {
  if (!key) return;
  const existing = map.get(key) ?? [];
  if (!existing.includes(id)) existing.push(id);
  map.set(key, existing);
}
function mapAliases(map: Map<string, string[]>, sourceKey: string | null, name: string, id: string) {
  if (sourceKey) addAlias(map, slug(sourceKey), id);
  addAlias(map, slug(name), id);
}
function resolveAlias(map: Map<string, string[]>, ref: string) {
  const candidates = map.get(slug(ref)) ?? [];
  return candidates.length === 1 ? candidates[0] : undefined;
}
function getIssue(issues: Issue[], file: string, row: Row, reason: string) {
  issues.push({ file, row: row.__row, id: row.source_key || row.id || '', reason });
}
function sourceRowsValid(file: string, rows: Row[], issues: Issue[], scopeColumn?: string) {
  const valid: Row[] = [];
  const seen = new Set<string>();
  rows.forEach((row) => {
    const sourceKey = keyOf(row);
    if (!sourceKey || !label(row)) { getIssue(issues, file, row, 'id/source_key and name are required'); return; }
    if (sourceKey.length > 160) { getIssue(issues, file, row, 'normalized source key exceeds 160 characters'); return; }
    const scopedKey = scopeColumn ? `${slug(row[scopeColumn] ?? '')}\u0000${sourceKey}` : sourceKey;
    if (seen.has(scopedKey)) { getIssue(issues, file, row, `duplicate source key ${sourceKey}${scopeColumn ? ` under ${scopeColumn}=${row[scopeColumn]}` : ''}`); return; }
    seen.add(scopedKey);
    valid.push({ ...row, source_key: sourceKey });
  });
  return valid;
}

type Entity = { id: string; name: string; sourceKey: string | null; lgdCode?: string | null };
const bucket = <T,>(map: Map<string, T[]>, key: string) => map.get(key) ?? [];
function entityIndex<T extends Entity>(rows: T[], parentId: (entity: T) => string) {
  const byKey = new Map<string, T[]>();
  const byName = new Map<string, T[]>();
  const byLgd = new Map<string, T[]>();
  const keyFor = (parent: string, value: string) => `${parent}\u0000${slug(value)}`;
  const add = (entity: T) => {
    const parent = parentId(entity);
    if (entity.sourceKey) byKey.set(keyFor(parent, entity.sourceKey), [...bucket(byKey, keyFor(parent, entity.sourceKey)).filter((x) => x.id !== entity.id), entity]);
    byName.set(keyFor(parent, entity.name), [...bucket(byName, keyFor(parent, entity.name)).filter((x) => x.id !== entity.id), entity]);
    if (entity.lgdCode) byLgd.set(keyFor(parent, entity.lgdCode), [...bucket(byLgd, keyFor(parent, entity.lgdCode)).filter((x) => x.id !== entity.id), entity]);
  };
  rows.forEach(add);
  const find = (parent: string, row: Row) => {
    const bySource = bucket(byKey, keyFor(parent, keyOf(row)));
    if (bySource.length === 1) return bySource[0];
    if (bySource.length > 1) return null;
    const byCode = code(row) ? bucket(byLgd, keyFor(parent, code(row)!)) : [];
    const byExactName = bucket(byName, keyFor(parent, label(row)));
    if (byCode.length > 1 || byExactName.length > 1) return null;
    if (byCode.length === 1 && byExactName.length === 1 && byCode[0]!.id !== byExactName[0]!.id) return null;
    return byCode[0] ?? byExactName[0] ?? undefined;
  };
  return { add, find };
}

async function writeIssues(issues: Issue[]) {
  if (!issues.length) return;
  const reportDir = resolve(process.cwd(), 'reports');
  await mkdir(reportDir, { recursive: true });
  const target = resolve(reportDir, `location-import-unmatched-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`);
  const esc = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const lines = ['file,row,id,reason', ...issues.map((item) => [item.file, item.row, item.id, item.reason].map(esc).join(','))];
  await writeFile(target, `${lines.join('\n')}\n`, 'utf8');
  for (const issue of issues.slice(0, 30)) console.error(`[${issue.file} row ${issue.row}${issue.id ? ` id=${issue.id}` : ''}] ${issue.reason}`);
  if (issues.length > 30) console.error(`... ${issues.length - 30} more unmatched rows are listed in ${target}`);
  console.error(`Unmatched report: ${target}`);
}

async function verifyDatabaseShape() {
  const columns = await pool.query<{ table_name: string; column_name: string; data_type: string }>(
    `select table_name, column_name, data_type
       from information_schema.columns
      where table_schema = 'public'
        and table_name = any($1::text[])
        and column_name = any($2::text[])`,
    [['states', 'districts', 'mandals', 'villages'], ['id', 'state_id', 'district_id', 'mandal_id', 'source_key']],
  );
  const found = new Map(columns.rows.map((column) => [`${column.table_name}.${column.column_name}`, column.data_type]));
  const expected: Array<[string, string, string]> = [
    ['states', 'id', 'uuid'], ['states', 'source_key', 'character varying'],
    ['districts', 'id', 'uuid'], ['districts', 'state_id', 'uuid'], ['districts', 'source_key', 'character varying'],
    ['mandals', 'id', 'uuid'], ['mandals', 'district_id', 'uuid'], ['mandals', 'source_key', 'character varying'],
    ['villages', 'id', 'uuid'], ['villages', 'mandal_id', 'uuid'], ['villages', 'source_key', 'character varying'],
  ];
  const missing = expected.filter(([table, column, type]) => found.get(`${table}.${column}`) !== type)
    .map(([table, column, type]) => `${table}.${column} must exist as ${type}`);
  const foreignKeys = await pool.query<{ table_name: string; column_name: string; foreign_table_name: string; foreign_column_name: string }>(
    `select kcu.table_name, kcu.column_name, ccu.table_name as foreign_table_name, ccu.column_name as foreign_column_name
       from information_schema.key_column_usage kcu
       join information_schema.constraint_column_usage ccu
         on ccu.constraint_schema = kcu.constraint_schema and ccu.constraint_name = kcu.constraint_name
      where kcu.constraint_schema = 'public' and kcu.table_name = any($1::text[])`,
    [['districts', 'mandals', 'villages']],
  );
  const fkSet = new Set(foreignKeys.rows.map((fk) => `${fk.table_name}.${fk.column_name}->${fk.foreign_table_name}.${fk.foreign_column_name}`));
  const requiredFks = [
    'districts.state_id->states.id',
    'mandals.district_id->districts.id',
    'villages.mandal_id->mandals.id',
  ];
  for (const fk of requiredFks) if (!fkSet.has(fk)) missing.push(`required foreign key ${fk}`);
  if (found.has('villages.district_id')) missing.push('villages.district_id is denormalized; remove it or add the required composite foreign key before import');
  if (missing.length) throw new Error(`Location schema preflight failed:\n- ${missing.join('\n- ')}\nApply/review the UUID-preserving location migration before importing.`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const files = {
    states: await locateFile(args, 'states', false),
    districts: await locateFile(args, 'districts', true),
    mandals: await locateFile(args, 'mandals', true),
    villages: await locateFile(args, 'villages', true),
  };
  const loaded = {
    states: files.states ? await parseSource(files.states) : [],
    districts: await parseSource(files.districts!),
    mandals: await parseSource(files.mandals!),
    villages: await parseSource(files.villages!),
  };
  for (const state of args.seedStates) loaded.states.push({ source_key: state.sourceKey, name: state.name, lgd_code: state.lgdCode ?? '', __row: 'cli' });

  const issues: Issue[] = [];
  const source = {
    states: sourceRowsValid('states', loaded.states, issues),
    districts: sourceRowsValid('districts', loaded.districts, issues),
    mandals: sourceRowsValid('mandals', loaded.mandals, issues, 'district_id'),
    villages: sourceRowsValid('villages', loaded.villages, issues),
  };
  if (!source.states.length) {
    console.error('No states source rows supplied. Add states.json/csv or pass --state telangana:Telangana[:LGD]. Existing DB states may still resolve district stateId values.');
  }

  if (args.dryRun) {
    const stateKeys = new Set(source.states.flatMap((row) => [keyOf(row), slug(label(row))]));
    const districtKeys = new Set(source.districts.map(keyOf));
    const mandalDistrict = new Map(source.mandals.map((row) => [keyOf(row), slug(row.district_id ?? '')]));
    const mandalKeys = new Set(source.mandals.map(keyOf));
    source.districts.forEach((row) => { if (!stateKeys.has(slug(row.state_id ?? ''))) getIssue(issues, 'districts', row, `stateId ${row.state_id ?? '(blank)'} absent from states source`); });
    source.mandals.forEach((row) => { if (!districtKeys.has(slug(row.district_id ?? ''))) getIssue(issues, 'mandals', row, `districtId ${row.district_id ?? '(blank)'} absent from districts source`); });
    source.villages.forEach((row) => {
      const mandalKey = slug(row.mandal_id ?? '');
      if (!mandalKeys.has(mandalKey)) getIssue(issues, 'villages', row, `mandalId ${row.mandal_id ?? '(blank)'} absent from mandals source`);
      const districtRef = slug(row.district_id ?? '');
      if (districtRef && !districtKeys.has(districtRef)) getIssue(issues, 'villages', row, `districtId ${row.district_id} absent from districts source`);
      else if (districtRef && mandalDistrict.get(mandalKey) !== districtRef) getIssue(issues, 'villages', row, `districtId ${row.district_id} does not match the referenced mandal parent`);
    });
    console.log(`Dry run (no database connection/write): source rows states=${source.states.length}, districts=${source.districts.length}, mandals=${source.mandals.length}, villages=${source.villages.length}`);
    await writeIssues(issues);
    return;
  }

  await verifyDatabaseShape();

  const emptyCounters = (): Counters => ({ inserted: 0, updated: 0, unchanged: 0, unmatched: 0 });
  const totals: Record<'states' | 'districts' | 'mandals' | 'villages', Counters> = {
    states: emptyCounters(), districts: emptyCounters(), mandals: emptyCounters(), villages: emptyCounters(),
  };
  const runIssues = [...issues];
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('dream-college:location-import'))`);

    let stateRows = await tx.select().from(states);
    const stateIndex = entityIndex(stateRows, () => '');
    const stateAliases = new Map<string, string[]>();
    for (const row of stateRows) mapAliases(stateAliases, row.sourceKey, row.name, row.id);
    for (const row of source.states) {
      const existing = stateIndex.find('', row);
      if (existing === null) { getIssue(runIssues, 'states', row, 'ambiguous state match by source key/name/LGD code'); totals.states.unmatched += 1; continue; }
      const values = { sourceKey: keyOf(row), name: label(row), code: row.code || null, lgdCode: code(row) };
      let savedId: string;
      if (existing) {
        savedId = existing.id;
        if (existing.sourceKey !== values.sourceKey || existing.name !== values.name || (existing.code ?? null) !== values.code || (existing.lgdCode ?? null) !== values.lgdCode) {
          await tx.update(states).set({ ...values, updatedAt: new Date() }).where(eq(states.id, existing.id)); totals.states.updated += 1;
        } else totals.states.unchanged += 1;
      } else {
        const [inserted] = await tx.insert(states).values(values).returning({ id: states.id });
        if (!inserted) throw new Error(`Could not insert state ${values.sourceKey}`);
        savedId = inserted.id; totals.states.inserted += 1;
      }
      mapAliases(stateAliases, values.sourceKey, values.name, savedId);
      const saved = { id: savedId, ...values } as (typeof stateRows)[number];
      const currentIndex = stateRows.findIndex((item) => item.id === savedId);
      if (currentIndex < 0) stateRows.push(saved); else stateRows[currentIndex] = saved;
      stateIndex.add(saved);
    }

    let districtRows = await tx.select().from(districts);
    const districtIndex = entityIndex(districtRows, (item) => item.stateId);
    const districtAliases = new Map<string, string[]>();
    for (const row of districtRows) mapAliases(districtAliases, row.sourceKey, row.name, row.id);
    for (const row of source.districts) {
      const stateRef = clean(row.state_id);
      const parentIds = stateAliases.get(slug(stateRef)) ?? stateRows.filter((s) => slug(s.name) === slug(stateRef) || slug(s.code ?? '') === slug(stateRef) || s.lgdCode === stateRef).map((s) => s.id);
      const parentId = parentIds.length === 1 ? parentIds[0] : undefined;
      if (!parentId) { getIssue(runIssues, 'districts', row, `unmatched/ambiguous stateId ${stateRef}`); totals.districts.unmatched += 1; continue; }
      const existing = districtIndex.find(parentId, row);
      if (existing === null) { getIssue(runIssues, 'districts', row, 'ambiguous district match under resolved state'); totals.districts.unmatched += 1; continue; }
      const values = { sourceKey: keyOf(row), stateId: parentId, name: label(row), lgdCode: code(row) };
      let savedId: string;
      if (existing) {
        savedId = existing.id;
        if (existing.sourceKey !== values.sourceKey || existing.name !== values.name || (existing.lgdCode ?? null) !== values.lgdCode) {
          await tx.update(districts).set({ ...values, updatedAt: new Date() }).where(eq(districts.id, existing.id)); totals.districts.updated += 1;
        } else totals.districts.unchanged += 1;
      } else {
        const [inserted] = await tx.insert(districts).values(values).returning({ id: districts.id });
        if (!inserted) throw new Error(`Could not insert district ${values.sourceKey}`);
        savedId = inserted.id; totals.districts.inserted += 1;
      }
      mapAliases(districtAliases, values.sourceKey, values.name, savedId);
      const saved = { id: savedId, ...values } as (typeof districtRows)[number];
      const currentIndex = districtRows.findIndex((item) => item.id === savedId);
      if (currentIndex < 0) districtRows.push(saved); else districtRows[currentIndex] = saved;
      districtIndex.add(saved);
    }

    let mandalRows = await tx.select().from(mandals);
    const mandalIndex = entityIndex(mandalRows, (item) => item.districtId);
    const mandalAliases = new Map<string, string[]>();
    for (const row of mandalRows) mapAliases(mandalAliases, row.sourceKey, row.name, row.id);
    for (const row of source.mandals) {
      const districtRef = clean(row.district_id);
      const parentIds = districtAliases.get(slug(districtRef)) ?? districtRows.filter((d) => slug(d.name) === slug(districtRef) || d.lgdCode === districtRef).map((d) => d.id);
      const parentId = parentIds.length === 1 ? parentIds[0] : undefined;
      if (!parentId) { getIssue(runIssues, 'mandals', row, `unmatched/ambiguous districtId ${districtRef}`); totals.mandals.unmatched += 1; continue; }
      const existing = mandalIndex.find(parentId, row);
      if (existing === null) { getIssue(runIssues, 'mandals', row, 'ambiguous mandal match under resolved district'); totals.mandals.unmatched += 1; continue; }
      const values = { sourceKey: keyOf(row), districtId: parentId, name: label(row), lgdCode: code(row) };
      let savedId: string;
      if (existing) {
        savedId = existing.id;
        if (existing.sourceKey !== values.sourceKey || existing.name !== values.name || (existing.lgdCode ?? null) !== values.lgdCode) {
          await tx.update(mandals).set({ ...values, updatedAt: new Date() }).where(eq(mandals.id, existing.id)); totals.mandals.updated += 1;
        } else totals.mandals.unchanged += 1;
      } else {
        const [inserted] = await tx.insert(mandals).values(values).returning({ id: mandals.id });
        if (!inserted) throw new Error(`Could not insert mandal ${values.sourceKey}`);
        savedId = inserted.id; totals.mandals.inserted += 1;
      }
      mapAliases(mandalAliases, values.sourceKey, values.name, savedId);
      const saved = { id: savedId, ...values } as (typeof mandalRows)[number];
      const currentIndex = mandalRows.findIndex((item) => item.id === savedId);
      if (currentIndex < 0) mandalRows.push(saved); else mandalRows[currentIndex] = saved;
      mandalIndex.add(saved);
    }

    let villageRows = await tx.select().from(villages);
    const villageIndex = entityIndex(villageRows, (item) => item.mandalId);
    for (const row of source.villages) {
      const districtRef = clean(row.district_id);
      const mandalRef = clean(row.mandal_id);
      const districtIds = districtRef ? (districtAliases.get(slug(districtRef)) ?? districtRows.filter((d) => slug(d.name) === slug(districtRef) || d.lgdCode === districtRef).map((d) => d.id)) : [];
      const mandalCandidates = mandalRows.filter((m) => slug(m.sourceKey ?? '') === slug(mandalRef) || slug(m.name) === slug(mandalRef));
      const scopedMandals = districtIds.length === 1 ? mandalCandidates.filter((m) => m.districtId === districtIds[0]) : mandalCandidates;
      const parentId = scopedMandals.length === 1 ? scopedMandals[0]!.id : undefined;
      if (!parentId) { getIssue(runIssues, 'villages', row, `unmatched/ambiguous mandalId ${mandalRef}${districtRef ? ` under districtId ${districtRef}` : ''}`); totals.villages.unmatched += 1; continue; }
      if (districtRef && (districtIds.length !== 1 || scopedMandals[0]!.districtId !== districtIds[0])) {
        getIssue(runIssues, 'villages', row, `districtId ${districtRef} does not match the referenced mandal parent`); totals.villages.unmatched += 1; continue;
      }
      const existing = villageIndex.find(parentId, row);
      if (existing === null) { getIssue(runIssues, 'villages', row, 'ambiguous village match under resolved mandal'); totals.villages.unmatched += 1; continue; }
      const values = { sourceKey: keyOf(row), mandalId: parentId, name: label(row), lgdCode: code(row), status: row.status || 'ACTIVE', category: row.category || null };
      let savedId: string;
      if (existing) {
        savedId = existing.id;
        if (existing.sourceKey !== values.sourceKey || existing.name !== values.name || (existing.lgdCode ?? null) !== values.lgdCode || existing.status !== values.status || (existing.category ?? null) !== values.category) {
          await tx.update(villages).set({ ...values, updatedAt: new Date() }).where(eq(villages.id, existing.id)); totals.villages.updated += 1;
        } else totals.villages.unchanged += 1;
      } else {
        const [inserted] = await tx.insert(villages).values(values).returning({ id: villages.id });
        if (!inserted) throw new Error(`Could not insert village ${values.sourceKey}`);
        savedId = inserted.id; totals.villages.inserted += 1;
      }
      const saved = { id: savedId, ...values } as (typeof villageRows)[number];
      const currentIndex = villageRows.findIndex((item) => item.id === savedId);
      if (currentIndex < 0) villageRows.push(saved); else villageRows[currentIndex] = saved;
      villageIndex.add(saved);
    }
  });

  console.log(JSON.stringify(totals, null, 2));
  await writeIssues(runIssues);
  if (runIssues.length) process.exitCode = 2;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => {
  await pool.end();
});
