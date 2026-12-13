const { AppError, ValidationError, ImmutableRecordError } = require('../../src/shared/AppError');
const asyncHandler = require('../../src/shared/asyncHandler');
const { paginationMeta } = require('../../src/shared/response');
const { parsePagination } = require('../../src/shared/pagination');

describe('BE-00 shared public interface', () => {
  test('AppError supports both catalogue codes and explicit status/code arguments', () => {
    const catalogue = new AppError('RESOURCE_NOT_FOUND');
    expect(catalogue.httpStatus).toBe(404);
    expect(catalogue.code).toBe('RESOURCE_NOT_FOUND');
    expect(catalogue.message).toBeTruthy();

    const explicit = new AppError(418, 'TEAPOT', 'Short and stout', [{ field: 'x' }]);
    expect(explicit.httpStatus).toBe(418);
    expect(explicit.code).toBe('TEAPOT');
    expect(explicit.details).toEqual([{ field: 'x' }]);
  });

  test('AppError subclasses expose the contract error codes', () => {
    const validation = new ValidationError('Invalid.', [{ field: 'name', message: 'Required.' }]);
    expect(validation.httpStatus).toBe(400);
    expect(validation.code).toBe('VALIDATION_ERROR');

    const immutable = new ImmutableRecordError();
    expect(immutable.httpStatus).toBe(409);
    expect(immutable.code).toBe('IMMUTABLE_RECORD');
  });

  test('asyncHandler forwards rejected promises to next', async () => {
    const error = new Error('boom');
    const next = jest.fn();
    const handler = asyncHandler(async () => {
      throw error;
    });

    await handler({}, {}, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(next).toHaveBeenCalledWith(error);
  });

  test('parsePagination applies D-25 defaults and bounds', () => {
    expect(parsePagination()).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(parsePagination({ page: '3', limit: '50' })).toEqual({ page: 3, limit: 50, skip: 100 });

    expect(() => parsePagination({ page: '0' })).toThrow(ValidationError);
    expect(() => parsePagination({ limit: '51' })).toThrow(ValidationError);
  });

  test('paginationMeta computes totalPages including the empty case', () => {
    expect(paginationMeta({ page: 2, limit: 20, total: 45 })).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
    });
    expect(paginationMeta({ page: 1, limit: 20, total: 0 })).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });
});
