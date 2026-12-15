import { env } from '../config/env.js';

/* The last middleware. Every error becomes { message, details? } with a status code. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) console.error(err);

  res.status(statusCode).json({
    message: isServerError && env.isProduction ? 'Internal server error' : err.message,
    ...(err.details && { details: err.details }),
  });
}
