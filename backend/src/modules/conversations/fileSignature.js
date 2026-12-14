/**
 * Magic-byte validation for attachment uploads (ADD D-02/D-20).
 *
 * No `file-type` dependency: the three allowed formats are identified by their
 * leading bytes. The stored extension is always derived from the claimed MIME
 * type (`EXTENSION_BY_MIME`), never from the client filename; the claimed MIME
 * is only trusted after it matches these signatures.
 */
const fs = require('fs');

const SIGNATURE_LENGTH = 8;

const SIGNATURES = Object.freeze({
  'application/pdf': Object.freeze([0x25, 0x50, 0x44, 0x46, 0x2d]), // %PDF-
  'image/jpeg': Object.freeze([0xff, 0xd8, 0xff]),
  'image/png': Object.freeze([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
});

const EXTENSION_BY_MIME = Object.freeze({
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
});

const ALLOWED_MIME_TYPES = Object.freeze(Object.keys(EXTENSION_BY_MIME));

/**
 * Does the leading byte sequence match the allowlisted signature for `mimeType`?
 *
 * @param {Buffer|Uint8Array} bytes first bytes read from the file
 * @param {string} mimeType claimed MIME type
 * @returns {boolean}
 */
function matchesSignature(bytes, mimeType) {
  const signature = SIGNATURES[mimeType];
  if (!signature || !bytes || bytes.length < signature.length) return false;

  return signature.every((byte, index) => bytes[index] === byte);
}

/**
 * Read the first bytes of a written file and validate them against the MIME
 * type multer reported. Called after the file is on disk (D-20).
 *
 * @param {string} filePath
 * @param {string} mimeType
 * @returns {Promise<boolean>}
 */
async function hasValidSignature(filePath, mimeType) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(SIGNATURE_LENGTH);
    const { bytesRead } = await handle.read(buffer, 0, SIGNATURE_LENGTH, 0);
    return matchesSignature(buffer.subarray(0, bytesRead), mimeType);
  } finally {
    await handle.close();
  }
}

module.exports = {
  ALLOWED_MIME_TYPES,
  EXTENSION_BY_MIME,
  SIGNATURE_LENGTH,
  hasValidSignature,
  matchesSignature,
};
