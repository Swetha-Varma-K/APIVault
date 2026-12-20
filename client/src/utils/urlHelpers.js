export const isValidHttpUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
};

export const stripQueryFromUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const idx = rawUrl.indexOf('?');
  return idx === -1 ? rawUrl.trim() : rawUrl.slice(0, idx).trim();
};

export const parseQueryParamsFromUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return [];
  const idx = rawUrl.indexOf('?');
  if (idx === -1) return [];
  const queryStr = rawUrl.slice(idx + 1);
  if (!queryStr) return [];
  const searchParams = new URLSearchParams(queryStr);
  const result = [];
  for (const [key, value] of searchParams.entries()) {
    result.push({ key, value, enabled: true });
  }
  return result;
};

export const buildPreviewUrl = (baseUrl, queryParams = []) => {
  const cleanBase = stripQueryFromUrl(baseUrl);
  if (!cleanBase) return '';

  const enabled = (queryParams || []).filter((p) => p.enabled !== false && p.key?.trim());
  if (enabled.length === 0) return cleanBase;

  const search = new URLSearchParams();
  for (const param of enabled) {
    search.append(param.key.trim(), param.value ?? '');
  }
  const qs = search.toString();
  return qs ? `${cleanBase}?${qs}` : cleanBase;
};
