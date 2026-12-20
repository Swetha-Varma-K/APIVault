import { describe, expect, it } from 'vitest';
import { validateHttpUrl, validateKeyValuePairs } from '../utils/validators.js';

describe('backend validation boundaries', () => {
  it('accepts 100 key/value entries and rejects 101', () => {
    const entries = Array.from({ length: 100 }, () => ({ key: 'k', value: 'v' }));

    expect(validateKeyValuePairs(entries)).toHaveLength(100);
    expect(() => validateKeyValuePairs([...entries, { key: 'k', value: 'v' }])).toThrow(
      'cannot exceed 100 entries'
    );
  });

  it('accepts a 256-character key and rejects a 257-character key', () => {
    expect(validateKeyValuePairs([{ key: 'k'.repeat(256), value: '' }])).toHaveLength(1);
    expect(() => validateKeyValuePairs([{ key: 'k'.repeat(257), value: '' }])).toThrow(
      'key at index 0 exceeds 256 characters'
    );
  });

  it('accepts a 4096-character value and rejects a 4097-character value', () => {
    expect(validateKeyValuePairs([{ key: '', value: 'v'.repeat(4096) }])).toHaveLength(1);
    expect(() => validateKeyValuePairs([{ key: '', value: 'v'.repeat(4097) }])).toThrow(
      'value at index 0 exceeds 4096 characters'
    );
  });

  it('accepts a 2048-character URL and rejects a 2049-character URL', () => {
    const prefix = 'https://example.com/';
    const acceptedUrl = `${prefix}${'a'.repeat(2048 - prefix.length)}`;

    expect(acceptedUrl).toHaveLength(2048);
    expect(validateHttpUrl(acceptedUrl).hostname).toBe('example.com');
    expect(() => validateHttpUrl(`${acceptedUrl}a`)).toThrow('cannot exceed 2048 characters');
  });
});
