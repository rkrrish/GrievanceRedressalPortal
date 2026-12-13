/**
 * Request correlation id: generated per request (or reused from a safe inbound
 * header) and echoed as `X-Request-Id`. The error envelope always includes it.
 */
const { v4: uuidv4 } = require('uuid');

const SAFE_REQUEST_ID = /^[A-Za-z0-9_-]{8,128}$/;

function requestId(req, res, next) {
  const inbound = req.get('X-Request-Id');
  const id =
    inbound && SAFE_REQUEST_ID.test(inbound) ? inbound : `req_${uuidv4().replace(/-/g, '')}`;

  req.id = id;
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}

module.exports = requestId;
