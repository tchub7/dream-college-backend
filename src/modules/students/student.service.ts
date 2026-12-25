import { and, asc, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../config/database.js';
import {
  addresses,
  districts,
  forces,
  jobs,
  mandals,
  states,
  studentEducation,
  studentFamily,
  students,
  villages,
} from '../../db/schema/index.js';
import { ApiError } from '../../utils/ApiError.js';
import type { z } from 'zod';
import type {
  listSchema,
  studentCreateSchema,
  studentUpdateSchema,
} from './student.schemas.js';
type CreateInput = z.infer<typeof studentCreateSchema>;
type UpdateInput = z.infer<typeof studentUpdateSchema>;
type ListInput = z.infer<typeof listSchema>;

const base = {
  id: students.id,
  studentCode: students.studentCode,
  fullName: students.fullName,
  slug: students.slug,
  avatarUrl: students.avatarUrl,
  mobile: students.mobile,
  bloodGroup: students.bloodGroup,
  status: students.status,
  featured: students.featured,
  createdAt: students.createdAt,
  updatedAt: students.updatedAt,
  deletedAt: students.deletedAt,
  forceId: forces.id,
  forceCode: forces.code,
  forceName: forces.name,
  forceLogoUrl: forces.logoUrl,
  jobId: jobs.id,
  jobTitle: jobs.title,
  jobCategory: jobs.category,
  joiningYear: jobs.joiningYear,
  addressId: addresses.id,
  houseNo: addresses.houseNo,
  villageId: villages.id,
  villageName: villages.name,
  villageLgdCode: villages.lgdCode,
  mandalId: mandals.id,
  mandalName: mandals.name,
  mandalLgdCode: mandals.lgdCode,
  districtId: districts.id,
  districtName: districts.name,
  districtLgdCode: districts.lgdCode,
  stateId: states.id,
  stateName: states.name,
};
type StudentRow = {
  id: string;
  studentCode: string;
  fullName: string;
  slug: string;
  avatarUrl: string | null;
  mobile: string;
  bloodGroup: string | null;
  status: 'draft' | 'published';
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  forceId: string;
  forceCode: string;
  forceName: string;
  forceLogoUrl: string | null;
  jobId: string;
  jobTitle: string;
  jobCategory: string;
  joiningYear: number;
  addressId: string;
  houseNo: string;
  villageId: string;
  villageName: string;
  villageLgdCode: string | null;
  mandalId: string;
  mandalName: string;
  mandalLgdCode: string | null;
  districtId: string;
  districtName: string;
  districtLgdCode: string | null;
  stateId: string;
  stateName: string;
};
const shape = (row: StudentRow) => ({
  id: row.id,
  studentCode: row.studentCode,
  fullName: row.fullName,
  slug: row.slug,
  avatarUrl: row.avatarUrl,
  mobile: row.mobile,
  bloodGroup: row.bloodGroup,
  status: row.status,
  featured: row.featured,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  deletedAt: row.deletedAt,
  force: {
    id: row.forceId,
    code: row.forceCode,
    name: row.forceName,
    logoUrl: row.forceLogoUrl,
  },
  job: {
    id: row.jobId,
    title: row.jobTitle,
    category: row.jobCategory,
    joiningYear: row.joiningYear,
  },
  address: {
    id: row.addressId,
    houseNo: row.houseNo,
    village: {
      id: row.villageId,
      name: row.villageName,
      lgdCode: row.villageLgdCode,
    },
    mandal: {
      id: row.mandalId,
      name: row.mandalName,
      lgdCode: row.mandalLgdCode,
    },
    district: {
      id: row.districtId,
      name: row.districtName,
      lgdCode: row.districtLgdCode,
    },
    state: { id: row.stateId, name: row.stateName },
  },
});
const educationAndFamily = async (id: string) => ({
  education: await db
    .select()
    .from(studentEducation)
    .where(eq(studentEducation.studentId, id)),
  family: await db
    .select()
    .from(studentFamily)
    .where(eq(studentFamily.studentId, id)),
});
const selectStudent = () =>
  db
    .select(base)
    .from(students)
    .innerJoin(forces, eq(students.forceId, forces.id))
    .innerJoin(jobs, eq(students.jobId, jobs.id))
    .innerJoin(addresses, eq(students.addressId, addresses.id))
    .innerJoin(villages, eq(addresses.villageId, villages.id))
    .innerJoin(mandals, eq(villages.mandalId, mandals.id))
    .innerJoin(districts, eq(mandals.districtId, districts.id))
    .innerJoin(states, eq(districts.stateId, states.id));
const detail = async (id: string, includeDeleted = false) => {
  const conditions = includeDeleted
    ? eq(students.id, id)
    : and(eq(students.id, id), isNull(students.deletedAt));
  const row = await selectStudent().where(conditions).limit(1);
  if (!row[0]) throw new ApiError(404, 'Student not found', 'NOT_FOUND');
  return { ...shape(row[0]), ...(await educationAndFamily(id)) };
};
const publicStudent = <T extends Record<string, unknown>>(student: T) => ({
  id: student.id,
  studentCode: student.studentCode,
  fullName: student.fullName,
  slug: student.slug,
  avatarUrl: student.avatarUrl,
  force: student.force,
  job: student.job,
  status: student.status,
  createdAt: student.createdAt,
  updatedAt: student.updatedAt,
});

export class StudentService {
  async create(input: CreateInput) {
    return db.transaction(async (tx) => {
      const [address] = await tx
        .insert(addresses)
        .values({
          houseNo: input.address.houseNo,
          villageId: input.address.villageId,
        })
        .returning();
      if (!address) throw new ApiError(500, 'Could not create address');
      const [student] = await tx
        .insert(students)
        .values({
          studentCode: input.studentCode,
          fullName: input.fullName,
          slug: input.slug,
          avatarUrl: input.avatarUrl ?? null,
          mobile: input.mobile,
          bloodGroup: input.bloodGroup ?? null,
          forceId: input.forceId,
          jobId: input.jobId,
          addressId: address.id,
          status: input.status,
          featured: input.featured,
        })
        .returning();
      if (!student) throw new ApiError(500, 'Could not create student');
      if (input.education.length)
        await tx
          .insert(studentEducation)
          .values(
            input.education.map((e) => ({
              ...e,
              studentId: student.id,
              percentage: e.percentage?.toFixed(2) ?? null,
              grade: e.grade ?? null,
            })),
          );
      if (input.family.length)
        await tx
          .insert(studentFamily)
          .values(
            input.family.map((f) => ({
              ...f,
              studentId: student.id,
              occupation: f.occupation ?? null,
              contactNumber: f.contactNumber ?? null,
            })),
          );
      return detail(student.id);
    });
  }
  async get(id: string, includeDeleted = false) {
    return detail(id, includeDeleted);
  }
  async getBySlug(slug: string, publishedOnly = false) {
    const where = publishedOnly
      ? and(
          eq(students.slug, slug),
          eq(students.status, 'published'),
          isNull(students.deletedAt),
        )
      : and(eq(students.slug, slug), isNull(students.deletedAt));
    const row = await selectStudent().where(where).limit(1);
    if (!row[0]) throw new ApiError(404, 'Student not found', 'NOT_FOUND');
    return { ...shape(row[0]), ...(await educationAndFamily(row[0].id)) };
  }
  async list(input: ListInput, publicOnly = false) {
    const filters = [isNull(students.deletedAt)];
    if (publicOnly) filters.push(eq(students.status, 'published'));
    if (input.forceId) filters.push(eq(students.forceId, input.forceId));
    if (input.category) filters.push(eq(jobs.category, input.category));
    if (input.joiningYear)
      filters.push(eq(jobs.joiningYear, input.joiningYear));
    if (input.featured !== undefined)
      filters.push(eq(students.featured, input.featured));
    if (input.search)
      filters.push(
        or(
          ilike(students.fullName, `%${input.search}%`),
          ilike(students.studentCode, `%${input.search}%`),
        )!,
      );
    const sort =
      input.sort === 'fullName'
        ? students.fullName
        : input.sort === 'joiningYear'
          ? jobs.joiningYear
          : students.createdAt;
    const rows = (
      await selectStudent()
        .where(and(...filters))
        .orderBy(input.order === 'asc' ? asc(sort) : desc(sort))
        .limit(input.limit)
        .offset((input.page - 1) * input.limit)
    ).map(shape);
    const [count] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(students)
      .innerJoin(jobs, eq(students.jobId, jobs.id))
      .where(and(...filters));
    return {
      data: publicOnly ? rows.map(publicStudent) : rows,
      meta: { page: input.page, limit: input.limit, total: count?.total ?? 0 },
    };
  }
  async update(id: string, input: UpdateInput) {
    await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: students.id, addressId: students.addressId })
        .from(students)
        .where(and(eq(students.id, id), isNull(students.deletedAt)))
        .limit(1);
      if (!existing[0])
        throw new ApiError(404, 'Student not found', 'NOT_FOUND');
      const { address, education, family, ...studentInput } = input;
      if (Object.keys(studentInput).length)
        await tx
          .update(students)
          .set({
            ...studentInput,
            avatarUrl:
              studentInput.avatarUrl === undefined
                ? undefined
                : studentInput.avatarUrl,
            bloodGroup:
              studentInput.bloodGroup === undefined
                ? undefined
                : studentInput.bloodGroup,
            updatedAt: new Date(),
          })
          .where(eq(students.id, id));
      if (address)
        await tx
          .update(addresses)
          .set({
            houseNo: address.houseNo,
            villageId: address.villageId,
            updatedAt: new Date(),
          })
          .where(eq(addresses.id, existing[0].addressId));
      if (education) {
        await tx
          .delete(studentEducation)
          .where(eq(studentEducation.studentId, id));
        if (education.length)
          await tx
            .insert(studentEducation)
            .values(
              education.map((e) => ({
                ...e,
                studentId: id,
                percentage: e.percentage?.toFixed(2) ?? null,
                grade: e.grade ?? null,
              })),
            );
      }
      if (family) {
        await tx.delete(studentFamily).where(eq(studentFamily.studentId, id));
        if (family.length)
          await tx
            .insert(studentFamily)
            .values(
              family.map((f) => ({
                ...f,
                studentId: id,
                occupation: f.occupation ?? null,
                contactNumber: f.contactNumber ?? null,
              })),
            );
      }
    });
    return detail(id);
  }
  async softDelete(id: string) {
    const result = await db
      .update(students)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(students.id, id), isNull(students.deletedAt)))
      .returning({ id: students.id });
    if (!result[0]) throw new ApiError(404, 'Student not found', 'NOT_FOUND');
  }
  async restore(id: string) {
    const result = await db
      .update(students)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(students.id, id))
      .returning({ id: students.id });
    if (!result[0]) throw new ApiError(404, 'Student not found', 'NOT_FOUND');
    return detail(id);
  }
  async permanentlyDelete(id: string) {
    const result = await db
      .delete(students)
      .where(eq(students.id, id))
      .returning({ id: students.id });
    if (!result[0]) throw new ApiError(404, 'Student not found', 'NOT_FOUND');
  }
  async publication(id: string, status: 'draft' | 'published') {
    const result = await db
      .update(students)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(students.id, id), isNull(students.deletedAt)))
      .returning({ id: students.id });
    if (!result[0]) throw new ApiError(404, 'Student not found', 'NOT_FOUND');
    return detail(id);
  }
}
export const studentService = new StudentService();
