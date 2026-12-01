import type { ErrorRequestHandler, RequestHandler } from 'express';

export interface ErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
  }
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Route not found.'));
};

// Express identifies error middleware by its four-argument signature.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let appError: AppError;
  if (err instanceof AppError) {
    appError = err;
  } else if (isBodyParserError(err, 'entity.parse.failed')) {
    appError = new AppError(400, 'INVALID_JSON', 'Request body is not valid JSON.');
  } else if (isBodyParserError(err, 'entity.too.large')) {
    appError = new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.');
  } else {
    // Log server-side only; never leak internals to the client.
    console.error('Unhandled error:', err);
    appError = new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
  }
  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
    },
  });
};

function isBodyParserError(err: unknown, type: string): boolean {
  return typeof err === 'object' && err !== null && (err as { type?: unknown }).type === type;
}
