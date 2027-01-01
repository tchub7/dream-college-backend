# Database schema — సులభమైన గైడ్

ఈ గైడ్ Dream College backend లో tables ఎక్కడ నిర్వచించబడ్డాయి, అవి ఎలా కలుస్తాయి, migration విషయంలో ఏమి జాగ్రత్తలు తీసుకోవాలి అనే విషయాలను సులభంగా వివరిస్తుంది.

## Schema files ఎక్కడ ఉన్నాయి?

ప్రతి table కి దాని domain లో ప్రత్యేక file ఉంది. ఉదాహరణకు student address, education, family tables అన్నీ `students/` లో ఉంటాయి.

```text
src/db/schema/
├── auth/          Better Auth tables, OTP verification
├── force/         forces, service roles, పాత jobs table
├── locations/     states, districts, mandals, villages
├── rbac/          roles, permissions, mapping tables
├── students/      students, addresses, education, family
├── users.schema.ts      application user profile
├── enums.ts             PostgreSQL enum definitions
└── index.ts             అన్ని schema files కి central exports
```

`src/db/index.ts` లో table definitions లేవు. పాత imports పని చేయడానికి అది `schema/index.ts` ని re-export చేస్తుంది. Database connection `src/config/database.ts` లో ఈ central schema export ని ఉపయోగిస్తుంది.

## `user` మరియు `users` వేర్వేరు

- `user` (singular): Better Auth login account. Email/password login, sessions, accounts ఇక్కడ ఉంటాయి. Better Auth ఈ table ని ఉపయోగిస్తుంది.
- `users` (plural): application profile. ఇది Better Auth `user.id` ని `auth_user_id` ద్వారా సూచిస్తుంది.
- `roles`, `permissions`, `user_roles`, `role_permissions`: application-level role/permission mapping కోసం.

ఇవి ఒకే table కావు. Login identity ని profile/permissions తో కలపకుండా వేరుగా ఉంచాం. ప్రస్తుతం ఉన్న admin middleware మాత్రం Better Auth `user.role` ని చదువుతుంది; కొత్త RBAC tables ని చదివేలా అది ఇంకా మార్చలేదు.

## Location hierarchy

```text
state → district → mandal → village
```

ప్రతి location table స్వతంత్రంగా ఉంది; child table లో parent ID foreign key గా ఉంటుంది. Live DB లో IDs UUIDలు. Village కి district ID వేరుగా నిల్వ చేయలేదు: village → mandal → district ద్వారా district తెలుసుకోవచ్చు.

Location records లో ఇవి ఉన్నాయి:

- `lgd_code`: LGD code; nullable గా ఉంచాం.
- `verification_status`: `DRAFT`, `PENDING`, `VERIFIED`, `REJECTED`.
- `verified_by`: application `users.id`.
- `verified_at`, `rejection_reason`.

ప్రస్తుత codebase లో location create/approve/reject APIs లేదా service లేదు. ఈ columns ఆ workflow కి database foundation మాత్రమే. “Verified master data మాత్రమే వాడాలి” అనే నియమాన్ని service/query layer లో అమలు చేయాలి.

## Forces మరియు career data

- `forces`: Army, Navy, Air Force వంటి catalog.
- `jobs`: live DB లో ఇప్పటికే ఉన్న పాత career table; compatibility కోసం అలాగే ఉంచాం.
- `service_roles`: కొత్త normalized career-role catalog. ఒక force లో ఒకే title మళ్లీ రాకుండా `(force_id, title)` unique constraint ఉంది.

`students` లో:

- Current career: `force_id`, పాత `job_id`, కొత్త `service_role_id`, `joining_year`.
- Future goal: `target_force_id`, `target_service_role_id`.
- `career_status`: `PREPARING`, `APPLIED`, `IN_PROGRESS`, `SELECTED`, `JOINED`; default `PREPARING`.

Current force/job/address columns nullable గా మారేలా schema రూపొందించాం—ఇంకా join కాని student ని కూడా represent చేయడానికి. Composite foreign keys service role దాని force కి match అవుతుందో database స్థాయిలో చెక్ చేస్తాయి.

## Student data

```text
students
├── student_addresses   ఒక student కి గరిష్ఠంగా ఒక address
├── student_education   ఒకటి లేదా ఎక్కువ education rows
└── student_family      ఒకటి లేదా ఎక్కువ family rows
```

Education/family rows student delete అయితే cascade-delete అవుతాయి. Address లో village ID మాత్రమే నిల్వ ఉంటుంది; location పేర్లను student row లో duplicate చేయదు.

Live DB లో పాత `addresses` table ని `students.address_id` ఉపయోగిస్తోంది. దాన్ని తొలగించలేదు. `student_addresses` కొత్త one-to-one model. StudentService ప్రస్తుతం legacy `addresses` table read/write చేస్తోంది; normalized `student_addresses` table read/write చేయాలంటే service update വേണം. Schema మార్పు ఒక్కటే data flow ని కొత్త table కి మార్చదు.

## Leads మరియు enums

`leads` schema, migrations, API code, live table ఒకే structure చూపించాయి (`id`, `mobile`, `source`, timestamps). అందువల్ల ఆ structure ని అలాగే ఉంచాం.

Enums `src/db/schema/enums.ts` లో central గా ఉన్నాయి. Live DB లో `role`, `publication_status`, `relation_type`, `lead_source` enums ఉన్నాయి. కొత్తగా verification/career enums ఉన్నాయి. Live DB లో `students.blood_group` మాత్రం `varchar`; దాన్ని enum గా మార్చలేదు. Data audit మరియు conversion plan లేకుండా మార్చడం ప్రమాదం.

## Indexes ఎందుకు ఉన్నాయి?

Indexes అనేవి table లో data వెతకడాన్ని వేగవంతం చేసే database structures. ఈ schema లో:

- Relationships కోసం FK columns: location parent IDs, student/job/force/address IDs, education/family student IDs.
- Filters కోసం: location verification status, force/service-role status, student publication/career status.
- Search/sort కోసం: student code/slug unique indexes, student created time, force/category, lead mobile.
- LGD lookup కోసం states/districts/mandals/villages `lgd_code` మీద non-unique indexes.

LGD codes ని globally unique అనుకోలేదు. Nullable LGD values అలాగే ఉన్నాయి.

## CSV/JSON location import

`src/scripts/import-locations.ts` CSV లేదా JSON array files చదువుతుంది. Header names ని snake_case కి normalize చేస్తుంది (`districtId` → `district_id`); source slugs ని UUID columns లో నేరుగా పంపదు. ప్రతి child record కోసం parent UUID ని source key, normalized name, LGD code ఆధారంగా resolve చేస్తుంది. `villages.json` లోని `districtId` ని mandal ద్వారా దొరికే district తో compare చేసి mismatch అయితే skip చేసి report చేస్తుంది.

Import repeatable కావడానికి ప్రతి location table లో nullable `source_key` మరియు scoped unique index ఉంటాయి. Example: ఒక district లో `(state_id, source_key)` unique. Source slug ఈ separate column లోనే ఉంటుంది; primary keys/foreign keys అన్నీ UUIDలుగానే ఉంటాయి. పాత rows లో `source_key` null ఉంటే importer parent + LGD/name తో existing row ని కనుక్కొని source key ని attach చేస్తుంది. ఈ pipeline కి మాత్రమే అవసరమైన migration draft: `docs/migrations/location-import-uuid-mapping.sql`.

మీ files లో states file లేదు. District data లో `stateId: telangana` ఉంది, కాబట్టి ఒక state seed name explicit గా ఇవ్వాలి లేదా `states.csv/json` ఇవ్వాలి. First run no-write validation:

```powershell
npm run db:import:locations -- `
  --districts "C:\Users\tinku\OneDrive\Desktop\DREAM DEFENCE ACADEMY\Example folder\districts.json" `
  --mandals "C:\Users\tinku\OneDrive\Desktop\DREAM DEFENCE ACADEMY\Example folder\mandals.json" `
  --villages "C:\Users\tinku\OneDrive\Desktop\DREAM DEFENCE ACADEMY\Example folder\villages.json" `
  --state telangana:Telangana --dry-run
```

CSV files కావాలంటే ఇదే flags కి `.csv` paths ఇవ్వండి. `--state key:name[:LGD]` repeat చేయవచ్చు; states file ఉంటే ఆ flag అవసరం లేదు. Import నిజంగా చేయాలంటే migration review/staging పూర్తయిన తర్వాత మాత్రమే `--dry-run` తీసేయాలి. Import valid rows ని transaction లో insert/update చేస్తుంది, repeat runs లో duplicate rows సృష్టించదు. Unmatched rows console లో చూపించి `reports/location-import-unmatched-*.csv` లో పూర్తి వివరాలు రాస్తుంది. Database preflight UUID types, required FK chain, `source_key` columns verify చేస్తుంది.

ఇచ్చిన district/mandal/village JSON files పై dry-run hierarchy check: 33 districts, 621 mandals, 11,308 villages; mandal parent mismatches 0, village mandal/district mismatches 0. ఈ validation database write చేయలేదు.

## Live DB కి spec లో ఉన్న తేడాలు

Read-only inspection లో ఇవి కనిపించాయి:

| విషయం | Live DB లో | Schema నిర్ణయం |
|---|---|---|
| Location IDs | UUID | UUIDలుగానే ఉంచాం |
| Village district | Mandal ద్వారా తెలుసుకోవచ్చు | duplicate `district_id` add చేయలేదు |
| Blood group | `varchar` | enum conversion చేయలేదు |
| Application `users`/RBAC | లేవు | వేరే tables గా additive design |
| `service_roles`, `student_addresses` | లేవు | పాత tables ఉంచి కొత్త tables జోడించే design |
| Existing jobs/student/location data | inspection సమయంలో 0 rows | migration draft లో copy/backfill step ఉంది; apply చేసే ముందు staging లో మళ్లీ చెక్ చేయాలి |
| Leads | table ఉంది, 2 rows | existing shape preserve చేశాం |

## Migration జాగ్రత్త

ప్రస్తుత worktree లో పాత Drizzle migration journal/files లేవు. అందువల్ల `npm run db:generate` existing live tables ని మళ్లీ `CREATE TABLE` చేసే fresh baseline రూపొందిస్తుంది. ప్రస్తుతం `src/db/migrations/0000_unusual_sasquatch.sql` అలాంటి generated baseline ఉంది. Live DB పై దాన్ని apply చేయకండి; table create statements ఇప్పటికే ఉన్న tables తో conflict అవుతాయి.

`docs/migrations/schema-additions-review.sql` additive SQL draft మాత్రమే. ఇది review కోసం; Drizzle migration chain కి ప్రత్యామ్నాయం కాదు. ముందుగా పాత migration history ని restore/reconcile చేయాలి, draft ని staging clone పై పరీక్షించాలి, constraints/indexes/backfill ని సమీక్షించాలి. Production migration నడపలేదు.

## Checks

ఈ schema మార్పుల తర్వాత ఇవి విజయవంతమయ్యాయి:

- `npm run typecheck`
- `npm test` — 2 test files, 2 tests pass
- `npm run build`

ఈ checks TypeScript/tests ని మాత్రమే validate చేస్తాయి; SQL draft ని database పై అమలు చేసి పరీక్షించలేదు.
