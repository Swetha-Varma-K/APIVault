import mongoose from 'mongoose';
import { SUPPORTED_METHODS } from '../models/ApiRequest.js';

const SENSITIVE_KEY_PATTERN =
  /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|x-auth-token|x-access-token|x-secret|token|secret|password|passwd|bearer)$/i;

const SENSITIVE_SUBSTRING_PATTERN = /(auth|token|secret|password|passwd|api[-_]?key|credential|cookie|session)/i;

export class ValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

export const isSensitiveKey = (key) =>
  SENSITIVE_KEY_PATTERN.test(String(key)) || SENSITIVE_SUBSTRING_PATTERN.test(String(key));

export const sanitizeJsonBodyForHistory = (body) => {
  if (body === undefined || body === null || body === '') {
    return '';
  }

  let parsed;
  try {
    parsed = typeof body === 'string' ? JSON.parse(body) : JSON.parse(JSON.stringify(body));
  } catch {
    return '[OMITTED: invalid JSON]';
  }

  const redact = (value) => {
    if (Array.isArray(value)) {
      return value.map(redact);
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, nestedValue]) => [
          key,
          isSensitiveKey(key) ? '[REDACTED]' : redact(nestedValue),
        ])
      );
    }
    return value;
  };

  let sanitized;
  try {
    sanitized = JSON.stringify(redact(parsed));
  } catch {
    return '[OMITTED: invalid JSON]';
  }

  if (Buffer.byteLength(sanitized, 'utf8') > 65536) {
    return '[OMITTED: body exceeds 64 KB]';
  }

  return sanitized;
};

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const assertValidObjectId = (id, label = 'Resource') => {
  if (!isValidObjectId(id)) {
    throw new ValidationError(`Invalid ${label} ID format`, 400);
  }
};

export const normalizeMethod = (method) => {
  if (typeof method !== 'string' || !method.trim()) {
    throw new ValidationError('HTTP method is required');
  }
  const normalized = method.trim().toUpperCase();
  if (!SUPPORTED_METHODS.includes(normalized)) {
    throw new ValidationError(
      `Unsupported HTTP method "${normalized}". Allowed methods: ${SUPPORTED_METHODS.join(', ')}`
    );
  }
  return normalized;
};

export const validateHttpUrl = (rawUrl) => {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new ValidationError('Request URL is required');
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    throw new ValidationError('Request URL cannot exceed 2048 characters');
  }
  if (/\s/.test(trimmed)) {
    throw new ValidationError('Request URL must not contain whitespace');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError('Invalid URL format. Include protocol (e.g., https://api.example.com)');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ValidationError('Only HTTP and HTTPS protocols are allowed');
  }

  if (!parsed.hostname) {
    throw new ValidationError('Request URL must include a valid hostname');
  }

  if (parsed.username || parsed.password) {
    throw new ValidationError('URLs with embedded credentials are not allowed');
  }

  return parsed;
};

export const validateKeyValuePairs = (items, fieldName = 'items') => {
  if (items === undefined || items === null) {
    return [];
  }
  if (!Array.isArray(items)) {
    throw new ValidationError(`${fieldName} must be an array`);
  }
  if (items.length > 100) {
    throw new ValidationError(`${fieldName} cannot exceed 100 entries`);
  }

  return items.map((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ValidationError(`Each entry in ${fieldName} must be an object (index ${idx})`);
    }
    if (typeof item.key !== 'string') {
      throw new ValidationError(`${fieldName} key at index ${idx} must be a string`);
    }
    if (typeof item.value !== 'string') {
      throw new ValidationError(`${fieldName} value at index ${idx} must be a string`);
    }
    if (item.enabled !== undefined && typeof item.enabled !== 'boolean') {
      throw new ValidationError(`${fieldName} enabled at index ${idx} must be a boolean`);
    }

    const key = item.key;
    const value = item.value;
    const enabled = item.enabled === undefined ? true : item.enabled;

    if (key.length > 256) {
      throw new ValidationError(`${fieldName} key at index ${idx} exceeds 256 characters`);
    }
    if (value.length > 4096) {
      throw new ValidationError(`${fieldName} value at index ${idx} exceeds 4096 characters`);
    }

    return { key: key.trim(), value, enabled };
  });
};

export const validateJsonBody = (body, method) => {
  if (body === undefined || body === null || body === '') {
    return '';
  }

  if (typeof body !== 'string' && typeof body !== 'object') {
    throw new ValidationError('Request body must be a JSON string or JSON object');
  }

  const serialized = typeof body === 'string' ? body : JSON.stringify(body, null, 2);

  if (!serialized.trim()) {
    return '';
  }

  try {
    JSON.parse(serialized);
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }

  return serialized;
};

export const sanitizeUrlForHistory = (rawUrl) => {
  try {
    const parsed = new URL(rawUrl);
    parsed.username = '';
    parsed.password = '';
    for (const key of [...parsed.searchParams.keys()]) {
      if (SENSITIVE_KEY_PATTERN.test(key) || SENSITIVE_SUBSTRING_PATTERN.test(key)) {
        parsed.searchParams.set(key, '[REDACTED]');
      }
    }
    return parsed.toString();
  } catch {
    return String(rawUrl || '').slice(0, 2048);
  }
};

export const sanitizeHeadersForHistory = (headers = []) => {
  if (!Array.isArray(headers)) return [];
  return headers.filter((h) => {
    const key = (h?.key || '').trim();
    if (!key) return false;
    return !isSensitiveKey(key);
  });
};

export const sanitizeParamsForHistory = (params = []) => {
  if (!Array.isArray(params)) return [];
  return params
    .filter((p) => (p?.key || '').trim() !== '')
    .map((p) => {
      const key = p.key.trim();
      const isSensitive = isSensitiveKey(key);
      return {
        key,
        value: isSensitive ? '[REDACTED]' : String(p.value ?? ''),
        enabled: p.enabled !== false,
      };
    });
};
