import type { RequestHandler } from 'express';
import { ok } from '../../utils/ApiResponse.js';
import { studentService } from './student.service.js';
export const createStudent: RequestHandler = async (req, res) =>
  ok(
    res,
    201,
    'Student created successfully',
    await studentService.create(req.body),
  );
export const listStudents: RequestHandler = async (req, res) => {
  const result = await studentService.list(req.query as never);
  ok(res, 200, 'Students retrieved successfully', result.data, result.meta);
};
export const getStudent: RequestHandler = async (req, res) =>
  ok(
    res,
    200,
    'Student retrieved successfully',
    await studentService.get(String(req.params.id)),
  );
export const updateStudent: RequestHandler = async (req, res) =>
  ok(
    res,
    200,
    'Student updated successfully',
    await studentService.update(String(req.params.id), req.body),
  );
export const deleteStudent: RequestHandler = async (req, res) => {
  await studentService.softDelete(String(req.params.id));
  ok(res, 200, 'Student deleted successfully', null);
};
export const restoreStudent: RequestHandler = async (req, res) =>
  ok(
    res,
    200,
    'Student restored successfully',
    await studentService.restore(String(req.params.id)),
  );
export const purgeStudent: RequestHandler = async (req, res) => {
  await studentService.permanentlyDelete(String(req.params.id));
  ok(res, 200, 'Student permanently deleted', null);
};
export const setPublication: RequestHandler = async (req, res) =>
  ok(
    res,
    200,
    'Publication status updated',
    await studentService.publication(String(req.params.id), req.body.status),
  );
