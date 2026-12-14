/**
 * Attachment upload middleware (ADD D-20/D-24, spec 01 §1.3.4).
 *
 * multer diskStorage writes to `UPLOAD_DIR/<YYYY>/<MM>/<uuid>.<ext>`; the
 * extension comes from the claimed MIME type, never from the client filename.
 * After the write, every file's magic bytes are validated against that MIME
 * (D-02). Any failure (multer limit, MIME filter, magic-byte mismatch) removes
 * every file of the request before the error reaches the central serializer.
 */
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const env = require('../../config/env');
const { AppError, ValidationError } = require('../../shared/AppError');
const { EXTENSION_BY_MIME, hasValidSignature } = require('./fileSignature');

function uploadRoot() {
  return path.resolve(env.UPLOAD_DIR);
}

function dateSegments(now = new Date()) {
  return {
    year: String(now.getUTCFullYear()),
    month: String(now.getUTCMonth() + 1).padStart(2, '0'),
  };
}

const storage = multer.diskStorage({
  destination(_req, _file, callback) {
    const { year, month } = dateSegments();
    const directory = path.join(uploadRoot(), year, month);
    fs.mkdir(directory, { recursive: true }, (error) => callback(error, directory));
  },
  filename(_req, file, callback) {
    // D-20: the extension is derived from the validated MIME allowlist.
    callback(null, `${uuidv4()}.${EXTENSION_BY_MIME[file.mimetype]}`);
  },
});

function fileFilter(_req, file, callback) {
  if (!EXTENSION_BY_MIME[file.mimetype]) {
    return callback(new AppError('FILE_TYPE_NOT_ALLOWED'));
  }
  return callback(null, true);
}

const multerUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: env.MAX_FILES_PER_UPLOAD,
  },
}).array('files', env.MAX_FILES_PER_UPLOAD);

/**
 * Delete written files, ignoring already-removed paths (multer may have
 * cleaned some of them up itself when it aborted).
 *
 * @param {Array<{path?: string}>} files
 * @returns {Promise<void>}
 */
async function removeFiles(files = []) {
  await Promise.all(
    files
      .filter((file) => file && file.path)
      .map((file) => fs.promises.unlink(file.path).catch(() => undefined))
  );
}

/**
 * Map multer limit errors to the spec error catalogue: more than
 * `MAX_FILES_PER_UPLOAD` files or a file over `MAX_FILE_SIZE_BYTES` is
 * `413 FILE_SIZE_EXCEEDED` (spec 03 §3.6).
 *
 * @param {Error} error
 * @returns {Error}
 */
function normalizeMulterError(error) {
  if (error && error.name === 'MulterError') {
    if (error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_FILE_COUNT') {
      return new AppError('FILE_SIZE_EXCEEDED');
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE' && error.field === 'files') {
      return new AppError('FILE_SIZE_EXCEEDED');
    }
  }
  return error;
}

/**
 * Express middleware: parse `multipart/form-data` field `files` (1–3), then
 * validate magic bytes. `req.files` holds the accepted files on success.
 *
 * @type {import('express').RequestHandler}
 */
function uploadFiles(req, res, next) {
  multerUpload(req, res, async (error) => {
    const files = Array.isArray(req.files) ? req.files : [];

    if (error) {
      await removeFiles(files);
      return next(normalizeMulterError(error));
    }

    try {
      if (files.length === 0) {
        throw new ValidationError('At least one file is required.', [
          { field: 'files', message: 'Attach 1–3 PDF, JPEG or PNG files.' },
        ]);
      }

      for (const file of files) {
        if (!(await hasValidSignature(file.path, file.mimetype))) {
          throw new AppError('FILE_TYPE_NOT_ALLOWED');
        }
      }

      return next();
    } catch (validationError) {
      await removeFiles(files);
      return next(validationError);
    }
  });
}

module.exports = {
  removeFiles,
  uploadFiles,
};
