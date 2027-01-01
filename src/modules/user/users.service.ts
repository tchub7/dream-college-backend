import argon2 from 'argon2';

import type {
  CreateUserInput,
  PatchUserInput,
  ReplaceUserInput,
} from './users.validation.js';
import {
  usersRepo,
  type PatchUserRecord,
  type ReplaceUserRecord,
} from './users.repo.js';
import { ApiError } from '../../utils/ApiError.js';
import { API_MESSAGES } from '../../constants/apiMessages.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import type { SafeUserRecord } from '../../db/index.js';
import { extractPgError } from '../../utils/extractPgError.js';

function mapAndThrowRepoError(err: unknown): never {
  console.dir(err, { depth: 5 });
  const { code, constraint } = extractPgError(err);
  console.log({ code, constraint });
  if (code === '23505') {
    if (constraint?.includes('email')) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        API_MESSAGES.USERS.EMAIL_ALREADY_EXISTS,
        'EMAIL_ALREADY_EXISTS',
      );
    }
    if (constraint?.includes('mobile')) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        API_MESSAGES.USERS.MOBILE_ALREADY_EXISTS,
        'MOBILE_ALREADY_EXISTS',
      );
    }
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      API_MESSAGES.USERS.DUPLICATE_USER,
      'DUPLICATE_USER',
    );
  }

  throw err;
}

export const usersService = {
  async createUser(input: CreateUserInput): Promise<SafeUserRecord> {
    const passwordHash = input.password
      ? await argon2.hash(input.password)
      : null;

    try {
      return await usersRepo.create({
        email: input.email ?? null,
        mobile: input.mobile ?? null,
        passwordHash,
      });
    } catch (err) {
      mapAndThrowRepoError(err);
    }
  },

  async getUserById(id: string): Promise<SafeUserRecord> {
    const user = await usersRepo.findById(id);
    if (!user) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        API_MESSAGES.USERS.USER_NOT_FOUND,
        'USER_NOT_FOUND',
      );
    }
    return user;
  },

  async replaceUser(
    id: string,
    input: ReplaceUserInput,
  ): Promise<SafeUserRecord> {
    const payload: ReplaceUserRecord = {
      email: input.email,
      mobile: input.mobile,
      isActive: input.isActive,
    };

    try {
      const updated = await usersRepo.replaceById(id, payload);
      if (!updated) {
        throw new ApiError(
          HTTP_STATUS.NOT_FOUND,
          API_MESSAGES.USERS.USER_NOT_FOUND,
          'USER_NOT_FOUND',
        );
      }
      return updated;
    } catch (err) {
      mapAndThrowRepoError(err);
    }
  },

  async patchUser(id: string, input: PatchUserInput): Promise<SafeUserRecord> {
    const patch: PatchUserRecord = {};

    if (input.email !== undefined) {
      patch.email = input.email;
      patch.emailVerified = false;
    }
    if (input.mobile !== undefined) {
      patch.mobile = input.mobile;
      patch.mobileVerified = false;
    }
    if (input.isActive !== undefined) {
      patch.isActive = input.isActive;
    }

    try {
      const updated = await usersRepo.patchById(id, patch);
      if (!updated) {
        throw new ApiError(
          HTTP_STATUS.NOT_FOUND,
          API_MESSAGES.USERS.USER_NOT_FOUND,
          'USER_NOT_FOUND',
        );
      }
      return updated;
    } catch (err) {
      mapAndThrowRepoError(err);
    }
  },

  async deleteUser(
    id: string,
  ): Promise<{ id: string; deletedAt: Date | null }> {
    const deleted = await usersRepo.softDeleteById(id);
    if (!deleted) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        API_MESSAGES.USERS.USER_NOT_FOUND,
        'USER_NOT_FOUND',
      );
    }
    return deleted;
  },
};
