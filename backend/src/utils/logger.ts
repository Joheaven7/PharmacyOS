const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'token',
  'jwt',
  'sessionsecret',
  'authorization',
  'cookie',
  'set-cookie',
]);

function redactSensitive(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }
  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      output[key] = '[REDACTED]';
    } else if (val && typeof val === 'object') {
      output[key] = redactSensitive(val);
    } else {
      output[key] = val;
    }
  }
  return output;
}

const isProduction = process.env.NODE_ENV === 'production';

function emit(level: 'INFO' | 'WARN' | 'ERROR', message: string, meta?: Record<string, unknown>, error?: unknown) {
  const timestamp = new Date().toISOString();
  const safeMeta = meta && Object.keys(meta).length ? (redactSensitive(meta) as Record<string, unknown>) : undefined;

  if (isProduction) {
    const entry: Record<string, unknown> = {
      timestamp,
      level,
      message,
      ...(safeMeta ? { meta: safeMeta } : {}),
    };
    if (error !== undefined) {
      entry.error = error instanceof Error ? { name: error.name, message: error.message } : String(error);
    }
    const line = JSON.stringify(entry);
    if (level === 'ERROR') console.error(line);
    else if (level === 'WARN') console.warn(line);
    else console.log(line);
    return;
  }

  const metaStr = safeMeta ? JSON.stringify(safeMeta) : '';
  if (level === 'ERROR') {
    console.error(`[ERROR] [${timestamp}] ${message}`, error instanceof Error ? error.stack : error ?? '', metaStr);
  } else if (level === 'WARN') {
    console.warn(`[WARN] [${timestamp}] ${message}`, metaStr);
  } else {
    console.log(`[INFO] [${timestamp}] ${message}`, metaStr);
  }
}

export const logger = {
  info: (message: string, meta: Record<string, unknown> = {}) => emit('INFO', message, meta),
  warn: (message: string, meta: Record<string, unknown> = {}) => emit('WARN', message, meta),
  error: (message: string, error?: unknown, meta: Record<string, unknown> = {}) => emit('ERROR', message, meta, error),
};
