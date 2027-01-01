import { and, count, desc, eq, gte, ilike, isNull, or, sql } from 'drizzle-orm';
import { auth } from '../../config/auth.js';
import { db } from '../../config/database.js';
import { usersTable } from '../../db/index.js';
import type { UserRole } from '../../db/schema/users/users.schema.js';
import { ApiError } from '../../utils/ApiError.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import type {
  AdminCreateUserInput,
  AdminUpdateUserInput,
} from './admin.validation.js';
import { countUploads, listStoredUploads, type StoredUpload } from './uploads.service.js';

const adminUserSelection = {
  id: usersTable.id,
  name: usersTable.name,
  email: usersTable.email,
  mobile: usersTable.mobile,
  role: usersTable.role,
  isActive: usersTable.isActive,
  emailVerified: usersTable.emailVerified,
  mobileVerified: usersTable.mobileVerified,
  createdAt: usersTable.createdAt,
  updatedAt: usersTable.updatedAt,
};

export type AdminUserDto = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  role: UserRole;
  isActive: boolean;
  emailVerified: boolean;
  mobileVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminUsersQuery = {
  page: number;
  pageSize: number;
  search: string;
  role?: UserRole | undefined;
  isActive?: 'true' | 'false' | undefined;
};

function databaseError(statusCode: 400 | 403 | 404 | 409 | 503, message: string, code: string): ApiError {
  return new ApiError(statusCode, message, code);
}

export async function listAdminUsers(query: AdminUsersQuery) {
  const filters = [isNull(usersTable.deletedAt)];
  if (query.role) filters.push(eq(usersTable.role, query.role));
  if (query.isActive !== undefined) filters.push(eq(usersTable.isActive, query.isActive === 'true'));
  if (query.search) {
    const pattern = `%${query.search.replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
    filters.push(
      or(
        ilike(usersTable.name, pattern),
        ilike(usersTable.email, pattern),
        ilike(usersTable.mobile, pattern),
      )!,
    );
  }

  const where = and(...filters);
  const [items, totalRows] = await Promise.all([
    db
      .select(adminUserSelection)
      .from(usersTable)
      .where(where)
      .orderBy(desc(usersTable.createdAt))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db.select({ total: count() }).from(usersTable).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  return {
    items,
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.ceil(total / query.pageSize),
  };
}

export async function getAdminUser(id: string): Promise<AdminUserDto> {
  const [user] = await db
    .select(adminUserSelection)
    .from(usersTable)
    .where(and(eq(usersTable.id, id), isNull(usersTable.deletedAt)))
    .limit(1);
  if (!user) throw databaseError(404, 'User not found', 'USER_NOT_FOUND');
  return user;
}

export async function createAdminUser(
  input: AdminCreateUserInput,
): Promise<AdminUserDto> {
  const existingEmail = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(sql`lower(${usersTable.email})`, input.email))
    .limit(1);
  if (existingEmail.length) {
    throw databaseError(409, 'Email already registered', 'EMAIL_ALREADY_EXISTS');
  }

  const mobile = input.mobile || null;
  if (mobile) {
    const existingMobile = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.mobile, mobile))
      .limit(1);
    if (existingMobile.length) {
      throw databaseError(409, 'Mobile already registered', 'MOBILE_ALREADY_EXISTS');
    }
  }

  const result = await auth.api.signUpEmail({
    body: {
      name: input.name,
      email: input.email,
      password: input.password,
      ...(mobile ? { mobile } : {}),
    },
  });

  const [created] = await db
    .update(usersTable)
    .set({ role: input.role, mobile, updatedAt: new Date() })
    .where(eq(usersTable.id, result.user.id))
    .returning(adminUserSelection);
  if (!created) throw databaseError(503, 'User creation did not complete', 'USER_CREATE_FAILED');
  return created;
}

export async function updateAdminUser(
  id: string,
  actor: { id: string; role: UserRole },
  input: AdminUpdateUserInput,
): Promise<AdminUserDto> {
  const current = await getAdminUser(id);
  if (actor.id === id) {
    const demotingSelf = input.role !== undefined && input.role !== current.role;
    const deactivatingSelf = input.isActive === false && current.isActive;
    if (demotingSelf || deactivatingSelf) {
      throw databaseError(403, 'You cannot demote or deactivate your own account', 'SELF_MUTATION_FORBIDDEN');
    }
  }
  if (actor.role !== 'SUPER_ADMIN' && current.role === 'SUPER_ADMIN') {
    throw databaseError(403, 'Only a super administrator can manage this account', 'FORBIDDEN');
  }
  if (input.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
    throw databaseError(403, 'Only a super administrator can assign the super admin role', 'FORBIDDEN');
  }

  const patch: Partial<typeof usersTable.$inferInsert> = { updatedAt: new Date() };
  if (input.role !== undefined) patch.role = input.role;
  if (input.isActive !== undefined) patch.isActive = input.isActive;
  const [updated] = await db
    .update(usersTable)
    .set(patch)
    .where(and(eq(usersTable.id, id), isNull(usersTable.deletedAt)))
    .returning(adminUserSelection);
  if (!updated) throw databaseError(404, 'User not found', 'USER_NOT_FOUND');
  return updated;
}

export async function getDashboardOverview() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [
    totalUsersRows,
    activeUsersRows,
    signupRows,
    latestRegistrations,
    totalUploads,
  ] = await Promise.all([
    db.select({ totalUsers: count() }).from(usersTable).where(isNull(usersTable.deletedAt)),
    db
      .select({ activeUsers: count() })
      .from(usersTable)
      .where(and(isNull(usersTable.deletedAt), eq(usersTable.isActive, true))),
    db
      .select({ newSignups7d: count() })
      .from(usersTable)
      .where(and(isNull(usersTable.deletedAt), gte(usersTable.createdAt, sevenDaysAgo))),
    db
      .select(adminUserSelection)
      .from(usersTable)
      .where(isNull(usersTable.deletedAt))
      .orderBy(desc(usersTable.createdAt))
      .limit(8),
    countUploads(),
  ]);
  const totalUsers = totalUsersRows[0]?.totalUsers ?? 0;
  const activeUsers = activeUsersRows[0]?.activeUsers ?? 0;
  const newSignups7d = signupRows[0]?.newSignups7d ?? 0;

  return {
    stats: { totalUsers, activeUsers, newSignups7d, totalUploads },
    latestRegistrations,
  };
}

export async function getAdminUploads(): Promise<{ items: StoredUpload[]; total: number }> {
  const items = await listStoredUploads();
  return { items, total: items.length };
}

export { databaseError };
