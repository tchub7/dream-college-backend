import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { API_MESSAGES } from '../../constants/apiMessages.js';
import { usersService } from './users.service.js';
import type {
  CreateUserInput,
  PatchUserInput,
  ReplaceUserInput,
} from './users.validation.js';
import { created, noContent, ok } from '../../utils/ApiResponse.js';

export const usersController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const input = req.body as CreateUserInput;
    const user = await usersService.createUser(input);
    return created(res, API_MESSAGES.USERS.USER_CREATED, user);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params as { id: string };
    const user = await usersService.getUserById(id);
    return ok(res, API_MESSAGES.USERS.USER_FETCHED, user);
  }),

  replace: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params as { id: string };
    const input = req.body as ReplaceUserInput;
    const user = await usersService.replaceUser(id, input);
    return ok(res, API_MESSAGES.USERS.USER_UPDATED, user);
  }),

  patch: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params as { id: string };
    const input = req.body as PatchUserInput;
    const user = await usersService.patchUser(id, input);
    return ok(res, API_MESSAGES.USERS.USER_UPDATED, user);
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params as { id: string };
    await usersService.deleteUser(id);
    return noContent(res);
  }),
};
