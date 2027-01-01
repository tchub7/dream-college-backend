import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../../config/database.js';
import {
  usersTable,
  type NewUserRecord,
  type SafeUserRecord,
  type UserRecord,
} from '../../db/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { API_MESSAGES } from '../../constants/apiMessages.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

const safeUserSelection = {
  id: usersTable.id,
  email: usersTable.email,
  mobile: usersTable.mobile,
  role: usersTable.role,
  emailVerified: usersTable.emailVerified,
  mobileVerified: usersTable.mobileVerified,
  isActive: usersTable.isActive,
  createdAt: usersTable.createdAt,
  updatedAt: usersTable.updatedAt,
};

export type ReplaceUserRecord = Pick<
  UserRecord,
  'email' | 'mobile' | 'isActive'
>;

export type PatchUserRecord = Partial<
  Pick<
    UserRecord,
    | 'email'
    | 'mobile'
    | 'passwordHash'
    | 'emailVerified'
    | 'mobileVerified'
    | 'isActive'
  >
>;

export type AuthUserRecord = Pick<
  UserRecord,
  | 'id'
  | 'email'
  | 'mobile'
  | 'role'
  | 'passwordHash'
  | 'isActive'
  | 'emailVerified'
>;

export const usersRepo = {
  // CREATE
  async create(data: NewUserRecord): Promise<SafeUserRecord> {
    const [created] = await db
      .insert(usersTable)
      .values(data)
      .returning(safeUserSelection);

    if (!created) {
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        API_MESSAGES.USERS.USER_CREATE_FAILED,
        'USER_CREATE_FAILED',
      );
    }

    return created;
  },

  // FETCH BY ID (active, non-deleted)
  async findById(id: string): Promise<SafeUserRecord | null> {
    const [row] = await db
      .select(safeUserSelection)
      .from(usersTable)
      .where(and(eq(usersTable.id, id), isNull(usersTable.deletedAt)))
      .limit(1);

    return row ?? null;
  },

  // FETCH FOR AUTH / SYNC
  async findAuthByEmail(email: string): Promise<AuthUserRecord | null> {
    const [row] = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        mobile: usersTable.mobile,
        role: usersTable.role,
        passwordHash: usersTable.passwordHash,
        isActive: usersTable.isActive,
        emailVerified: usersTable.emailVerified,
      })
      .from(usersTable)
      .where(
        and(
          eq(sql`lower(${usersTable.email})`, email.trim().toLowerCase()),
          isNull(usersTable.deletedAt),
        ),
      )
      .limit(1);

    return row ?? null;
  },

  // PUT (full replacement of editable fields)
  async replaceById(
    id: string,
    data: ReplaceUserRecord,
  ): Promise<SafeUserRecord | null> {
    const [updated] = await db
      .update(usersTable)
      .set({
        email: data.email,
        mobile: data.mobile,
        isActive: data.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(usersTable.id, id), isNull(usersTable.deletedAt)))
      .returning(safeUserSelection);

    return updated ?? null;
  },

  // PATCH (partial update)
  async patchById(
    id: string,
    patch: PatchUserRecord,
  ): Promise<SafeUserRecord | null> {
    const [updated] = await db
      .update(usersTable)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(and(eq(usersTable.id, id), isNull(usersTable.deletedAt)))
      .returning(safeUserSelection);

    return updated ?? null;
  },

  // SOFT DELETE
  async softDeleteById(
    id: string,
  ): Promise<Pick<UserRecord, 'id' | 'deletedAt'> | null> {
    const [deleted] = await db
      .update(usersTable)
      .set({
        deletedAt: new Date(),
        isActive: false,
        updatedAt: new Date(),
      })
      .where(and(eq(usersTable.id, id), isNull(usersTable.deletedAt)))
      .returning({
        id: usersTable.id,
        deletedAt: usersTable.deletedAt,
      });

    return deleted ?? null;
  },
};
