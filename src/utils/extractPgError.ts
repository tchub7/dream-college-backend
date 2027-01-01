interface PgErrorInfo {
  code?: string | undefined;
  constraint?: string | undefined;
}

export function extractPgError(err: unknown): PgErrorInfo {
  if (typeof err !== 'object' || err === null) {
    return {};
  }

  const error = err as Record<string, unknown>;

  return {
    ...(typeof error.code === 'string' && {
      code: error.code,
    }),
    ...(typeof error.constraint === 'string' && {
      constraint: error.constraint,
    }),
  };
}
