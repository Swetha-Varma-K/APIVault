import { ValidationError } from '../utils/validators.js';

export const errorMiddleware = (err, req, res, next) => {
  let statusCode = err?.statusCode || 500;
  let message = err?.message || 'Internal server error';

  if (err instanceof ValidationError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err?.name === 'ValidationError') {
    statusCode = 400;
    const firstError = Object.values(err.errors || {})[0];
    message = firstError?.message || 'Validation failed';
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'ID'} format`;
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload in request body';
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload exceeds the maximum allowed size';
  } else if (statusCode >= 500) {
    console.error(`[ServerError] ${req.method} ${req.originalUrl}: ${err?.message || 'Unknown error'}`);
    message = 'An unexpected server error occurred';
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};
