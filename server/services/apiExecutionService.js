import dns from 'node:dns';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import axios from 'axios';
import {
  ValidationError,
  normalizeMethod,
  validateHttpUrl,
  validateKeyValuePairs,
  validateJsonBody,
} from '../utils/validators.js';

const dnsLookupAll = (hostname, options) =>
  new Promise((resolve, reject) => {
    dns.lookup(hostname, options, (err, address, family) => {
      if (err) return reject(err);
      if (Array.isArray(address)) return resolve(address);
      return resolve([{ address, family }]);
    });
  });

const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT_MS = 10000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5 MB

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

const HOP_BY_HOP_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'content-length',
]);

const CROSS_ORIGIN_SAFE_HEADERS = new Set([
  'accept',
  'accept-language',
  'user-agent',
]);

const ipv4ToInt = (ip) => {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
};

const isPrivateOrReservedIpv4 = (ip) => {
  const intIp = ipv4ToInt(ip);
  if (intIp === null) return true;

  const ranges = [
    [0x00000000, 0x00ffffff], // 0.0.0.0/8
    [0x0a000000, 0x0affffff], // 10.0.0.0/8
    [0x64400000, 0x647fffff], // 100.64.0.0/10 (CGNAT)
    [0x7f000000, 0x7fffffff], // 127.0.0.0/8 (Loopback)
    [0xa9fe0000, 0xa9feffff], // 169.254.0.0/16 (Link-local / Cloud metadata)
    [0xac100000, 0xac1fffff], // 172.16.0.0/12
    [0xc0000000, 0xc00000ff], // 192.0.0.0/24
    [0xc0000200, 0xc00002ff], // 192.0.2.0/24 (TEST-NET-1)
    [0xc0a80000, 0xc0a8ffff], // 192.168.0.0/16
    [0xc6120000, 0xc613ffff], // 198.18.0.0/15
    [0xc6336400, 0xc63364ff], // 198.51.100.0/24 (TEST-NET-2)
    [0xcb007100, 0xcb0071ff], // 203.0.113.0/24 (TEST-NET-3)
    [0xe0000000, 0xffffffff], // 224.0.0.0/4 Multicast & 240.0.0.0/4 Reserved
  ];

  return ranges.some(([start, end]) => intIp >= start && intIp <= end);
};

export const isPrivateOrReservedIp = (rawIp) => {
  if (!rawIp || typeof rawIp !== 'string') return true;
  const ip = rawIp.split('%')[0].trim().toLowerCase();
  const version = net.isIP(ip);

  if (version === 4) {
    return isPrivateOrReservedIpv4(ip);
  }

  if (version === 6) {
    if (ip === '::' || ip === '::1') return true;

    // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:7f00:1
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) {
        return isPrivateOrReservedIpv4(mapped);
      }
      const hexParts = mapped.split(':');
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPrivateOrReservedIpv4(ipv4);
        }
      }
    }

    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8)
    const firstHextet = parseInt(ip.split(':')[0] || '0', 16);
    if ((firstHextet & 0xfe00) === 0xfc00) return true;
    if ((firstHextet & 0xffc0) === 0xfe80) return true;
    if ((firstHextet & 0xff00) === 0xff00) return true;

    return false;
  }

  return true;
};

export const assertSafeDestination = async (parsedUrl) => {
  const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new ValidationError(
      'Requests to localhost, internal, or local network hostnames are blocked for security reasons',
      400
    );
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new ValidationError(
        'Requests to private, loopback, or reserved IP addresses are blocked for security reasons',
        400
      );
    }
    return;
  }

  let resolved;
  try {
    resolved = await dnsLookupAll(hostname, { all: true });
  } catch {
    throw new ValidationError(`Unable to resolve hostname "${hostname}"`, 400);
  }

  if (!resolved || resolved.length === 0) {
    throw new ValidationError(`Unable to resolve hostname "${hostname}"`, 400);
  }

  for (const record of resolved) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new ValidationError(
        'Target hostname resolves to a private or internal IP address and is blocked for security reasons',
        400
      );
    }
  }
};

const ssrfSafeLookup = (hostname, options, callback) => {
  let opts = options;
  let cb = callback;
  if (typeof options === 'function') {
    cb = options;
    opts = {};
  }

  dns.lookup(hostname, { ...opts, all: true }, (err, addresses) => {
    if (err) return cb(err);
    if (!addresses || addresses.length === 0) {
      return cb(new ValidationError(`Unable to resolve hostname "${hostname}"`, 400));
    }
    for (const addr of addresses) {
      if (isPrivateOrReservedIp(addr.address)) {
        return cb(
          new ValidationError(
            'Target resolved to a private or internal IP address and was blocked',
            400
          )
        );
      }
    }
    if (opts && opts.all) {
      return cb(null, addresses);
    }
    return cb(null, addresses[0].address, addresses[0].family);
  });
};

const httpAgent = new http.Agent({ keepAlive: false, lookup: ssrfSafeLookup });
const httpsAgent = new https.Agent({ keepAlive: false, lookup: ssrfSafeLookup });

export const buildFinalUrl = (rawUrl, queryParams = []) => {
  const parsed = validateHttpUrl(rawUrl);
  const validParams = validateKeyValuePairs(queryParams, 'queryParams');

  for (const param of validParams) {
    if (param.enabled !== false && param.key) {
      parsed.searchParams.append(param.key, param.value);
    }
  }

  return parsed;
};

const buildRequestHeaders = (headers = [], hasBody = false) => {
  const validHeaders = validateKeyValuePairs(headers, 'headers');
  const headerMap = {};

  for (const h of validHeaders) {
    if (h.enabled !== false && h.key) {
      const lower = h.key.toLowerCase();
      if (!HOP_BY_HOP_HEADERS.has(lower)) {
        headerMap[h.key] = h.value;
      }
    }
  }

  const hasContentType = Object.keys(headerMap).some(
    (k) => k.toLowerCase() === 'content-type'
  );
  if (hasBody && !hasContentType) {
    headerMap['Content-Type'] = 'application/json';
  }

  if (!Object.keys(headerMap).some((k) => k.toLowerCase() === 'user-agent')) {
    headerMap['User-Agent'] = 'APIVault/1.0';
  }

  return headerMap;
};

const parseResponsePayload = (rawBuffer, headers) => {
  const sizeBytes = Buffer.isBuffer(rawBuffer) ? rawBuffer.byteLength : 0;
  const contentType = String(headers?.['content-type'] || '').toLowerCase();

  if (sizeBytes === 0) {
    return {
      body: null,
      rawText: '',
      contentType,
      isJson: false,
      sizeBytes: 0,
    };
  }

  const rawText = rawBuffer.toString('utf8');
  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('+json') ||
    rawText.trimStart().startsWith('{') ||
    rawText.trimStart().startsWith('[');

  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(rawText);
      return {
        body: parsed,
        rawText,
        contentType,
        isJson: true,
        sizeBytes,
      };
    } catch {
      // Fallback to raw text when server sends invalid JSON or non-JSON content
    }
  }

  return {
    body: rawText,
    rawText,
    contentType,
    isJson: false,
    sizeBytes,
  };
};

export const executeExternalRequest = async ({
  method,
  url,
  headers = [],
  queryParams = [],
  body = '',
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) => {
  const normalizedMethod = normalizeMethod(method);
  const initialUrlObj = buildFinalUrl(url, queryParams);
  const validatedBody = validateJsonBody(body, normalizedMethod);

  const shouldSendBody =
    normalizedMethod !== 'GET' &&
    normalizedMethod !== 'DELETE' &&
    validatedBody.trim() !== '';

  let requestHeaders = buildRequestHeaders(headers, shouldSendBody);
  const effectiveTimeout = Math.min(Math.max(Number(timeoutMs) || DEFAULT_TIMEOUT_MS, 1000), 30000);

  let currentUrlObj = initialUrlObj;
  let currentMethod = normalizedMethod;
  let currentData = shouldSendBody ? validatedBody : undefined;
  let redirectCount = 0;

  const startedAt = process.hrtime.bigint();

  while (true) {
    await assertSafeDestination(currentUrlObj);

    try {
      const response = await axios.request({
        method: currentMethod,
        url: currentUrlObj.toString(),
        headers: requestHeaders,
        data: currentData,
        timeout: effectiveTimeout,
        maxRedirects: 0,
        maxContentLength: MAX_RESPONSE_BYTES,
        maxBodyLength: MAX_RESPONSE_BYTES,
        responseType: 'arraybuffer',
        validateStatus: () => true,
        httpAgent,
        httpsAgent,
      });

      const isRedirect =
        [301, 302, 303, 307, 308].includes(response.status) &&
        typeof response.headers?.location === 'string' &&
        response.headers.location.trim() !== '';

      if (isRedirect) {
        if (redirectCount >= MAX_REDIRECTS) {
          throw new Error(`Exceeded maximum redirect limit (${MAX_REDIRECTS})`);
        }
        redirectCount += 1;

        let nextUrl;
        try {
          nextUrl = new URL(response.headers.location, currentUrlObj);
        } catch {
          throw new Error('Upstream server returned an invalid redirect location');
        }

        if (nextUrl.protocol !== 'http:' && nextUrl.protocol !== 'https:') {
          throw new ValidationError('Redirect to non-HTTP(S) protocol is blocked', 400);
        }
        if (nextUrl.username || nextUrl.password) {
          throw new ValidationError('Redirect with embedded credentials is blocked', 400);
        }

        if (nextUrl.origin !== currentUrlObj.origin) {
          requestHeaders = Object.fromEntries(
            Object.entries(requestHeaders).filter(([key]) =>
              CROSS_ORIGIN_SAFE_HEADERS.has(key.toLowerCase())
            )
          );
          currentData = undefined;
        }

        if ([301, 302, 303].includes(response.status) && currentMethod !== 'GET') {
          currentMethod = 'GET';
          currentData = undefined;
        }

        currentUrlObj = nextUrl;
        continue;
      }

      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const responseTime = Math.max(1, Math.round(elapsedMs));

      const rawBuffer = Buffer.isBuffer(response.data)
        ? response.data
        : Buffer.from(response.data || '');

      const parsedPayload = parseResponsePayload(rawBuffer, response.headers);

      return {
        finalUrl: initialUrlObj.toString(),
        statusCode: response.status,
        statusMessage: response.statusText || '',
        headers: response.headers || {},
        body: parsedPayload.body,
        rawText: parsedPayload.rawText,
        isJson: parsedPayload.isJson,
        contentType: parsedPayload.contentType,
        sizeBytes: parsedPayload.sizeBytes,
        responseTime,
        redirectsFollowed: redirectCount,
      };
    } catch (err) {
      if (err instanceof ValidationError) {
        throw err;
      }

      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const responseTime = Math.max(1, Math.round(elapsedMs));

      let errorMessage = 'External API request failed';
      let errorCode = err?.code || 'REQUEST_FAILED';

      if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
        errorMessage = `Request timed out after ${effectiveTimeout} ms`;
        errorCode = 'TIMEOUT';
      } else if (err?.code === 'ERR_FR_MAX_CONTENT_LENGTH_EXCEEDED' || String(err?.message).includes('maxContentLength')) {
        errorMessage = `Response size exceeded maximum limit of ${MAX_RESPONSE_BYTES / (1024 * 1024)} MB`;
        errorCode = 'RESPONSE_TOO_LARGE';
      } else if (err?.code === 'ENOTFOUND') {
        errorMessage = `Host not found: ${currentUrlObj.hostname}`;
        errorCode = 'DNS_NOT_FOUND';
      } else if (err?.code === 'ECONNREFUSED') {
        errorMessage = `Connection refused by ${currentUrlObj.hostname}`;
        errorCode = 'CONNECTION_REFUSED';
      } else if (err?.message) {
        errorMessage = err.message;
      }

      const execError = new Error(errorMessage);
      execError.isExecutionFailure = true;
      execError.errorCode = errorCode;
      execError.responseTime = responseTime;
      execError.finalUrl = initialUrlObj.toString();
      throw execError;
    }
  }
};
