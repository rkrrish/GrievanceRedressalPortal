/**
 * Response envelopes (spec 03 §3.1). This is the only place besides the error
 * middleware that may write a JSON response body.
 */
function ok(res, data, meta, status = 200) {
  const body = { success: true, data };
  if (meta !== undefined && meta !== null) {
    body.meta = meta;
  }
  return res.status(status).json(body);
}

function paginationMeta({ page, limit, total }) {
  const safeTotal = Number.isFinite(total) ? total : 0;
  return {
    page,
    limit,
    total: safeTotal,
    totalPages: safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit),
  };
}

function paginated(res, items, pagination) {
  return ok(res, items, paginationMeta(pagination));
}

function noContent(res) {
  return res.status(204).end();
}

module.exports = {
  ok,
  paginated,
  paginationMeta,
  noContent,
};
