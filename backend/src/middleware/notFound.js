import { ApiError } from '../utils/ApiError.js';

/* Runs when no route matched. Forwards a 404 to errorHandler. */
export function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}
