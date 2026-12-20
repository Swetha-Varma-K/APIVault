import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Save,
  Plus,
  Trash2,
  Wand2,
  CheckCircle2,
  Info,
  FilePlus2,
} from 'lucide-react';
import {
  createRequest,
  updateRequest,
  executeRequest,
} from '../services/requestService';
import { extractErrorMessage } from '../services/api';
import {
  isValidHttpUrl,
  stripQueryFromUrl,
  parseQueryParamsFromUrl,
  buildPreviewUrl,
} from '../utils/urlHelpers';
import { getMethodBadgeClass } from '../utils/formatters';
import ErrorMessage from './ErrorMessage';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const emptyRow = () => ({ key: '', value: '', enabled: true });

const KeyValueEditor = ({ items, onChange, keyPlaceholder, valuePlaceholder, addLabel }) => {
  const handleUpdate = (index, field, val) => {
    const next = items.map((row, i) => (i === index ? { ...row, [field]: val } : row));
    onChange(next);
  };

  const handleDelete = (index) => {
    const next = items.filter((_, i) => i !== index);
    onChange(next.length > 0 ? next : [emptyRow()]);
  };

  const handleAdd = () => {
    onChange([...items, emptyRow()]);
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="w-10 px-3 py-2 text-center font-semibold">On</th>
              <th className="px-3 py-2 font-semibold">Key</th>
              <th className="px-3 py-2 font-semibold">Value</th>
              <th className="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {items.map((row, index) => (
              <tr key={index} className={row.enabled === false ? 'bg-slate-50/70 opacity-65' : ''}>
                <td className="px-3 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={row.enabled !== false}
                    onChange={(e) => handleUpdate(index, 'enabled', e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                    aria-label="Enable row"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) => handleUpdate(index, 'key', e.target.value)}
                    placeholder={keyPlaceholder}
                    className="w-full rounded border border-transparent bg-transparent px-2 py-1 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-300 focus:bg-slate-50 focus:outline-none"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="text"
                    value={row.value}
                    onChange={(e) => handleUpdate(index, 'value', e.target.value)}
                    placeholder={valuePlaceholder}
                    className="w-full rounded border border-transparent bg-transparent px-2 py-1 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-300 focus:bg-slate-50 focus:outline-none"
                  />
                </td>
                <td className="px-2 py-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => handleDelete(index)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>{addLabel}</span>
      </button>
    </div>
  );
};

const RequestBuilder = ({
  initialRequest,
  collections = [],
  defaultCollectionId = '',
  onResponse,
  onExecutionError,
  onSaved,
  isExecuting,
  setIsExecuting,
}) => {
  const [savedId, setSavedId] = useState(null);
  const [requestName, setRequestName] = useState('');
  const [collectionId, setCollectionId] = useState(defaultCollectionId);
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('');
  const [queryParams, setQueryParams] = useState([emptyRow()]);
  const [headers, setHeaders] = useState([emptyRow()]);
  const [body, setBody] = useState('');
  const [activeTab, setActiveTab] = useState('params');

  const [validationError, setValidationError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialRequest) {
      setSavedId(initialRequest._id || null);
      setRequestName(initialRequest.name || '');
      const resolvedColId =
        typeof initialRequest.collectionId === 'object'
          ? initialRequest.collectionId?._id
          : initialRequest.collectionId;
      setCollectionId(resolvedColId || defaultCollectionId || '');
      setMethod((initialRequest.method || 'GET').toUpperCase());

      const rawUrl = initialRequest.url || '';
      const existingParams = Array.isArray(initialRequest.queryParams)
        ? initialRequest.queryParams
        : [];
      const extractedFromUrl =
        existingParams.length === 0 ? parseQueryParamsFromUrl(rawUrl) : [];

      setUrl(
        existingParams.length > 0 || extractedFromUrl.length > 0
          ? stripQueryFromUrl(rawUrl)
          : rawUrl
      );

      const mergedParams =
        existingParams.length > 0
          ? existingParams.map((p) => ({
              key: p.key || '',
              value: p.value || '',
              enabled: p.enabled !== false,
            }))
          : extractedFromUrl;
      setQueryParams(mergedParams.length > 0 ? mergedParams : [emptyRow()]);

      const existingHeaders = Array.isArray(initialRequest.headers)
        ? initialRequest.headers.map((h) => ({
            key: h.key || '',
            value: h.value || '',
            enabled: h.enabled !== false,
          }))
        : [];
      setHeaders(existingHeaders.length > 0 ? existingHeaders : [emptyRow()]);
      setBody(initialRequest.body || '');
      setValidationError('');
      setSaveMessage('');
    } else if (defaultCollectionId) {
      setCollectionId(defaultCollectionId);
    }
  }, [initialRequest, defaultCollectionId]);

  const jsonValidation = useMemo(() => {
    if (method === 'GET' || method === 'DELETE' || !body.trim()) {
      return { valid: true, message: '' };
    }
    try {
      JSON.parse(body);
      return { valid: true, message: 'Valid JSON' };
    } catch (err) {
      return { valid: false, message: err.message };
    }
  }, [body, method]);

  const finalUrlPreview = useMemo(() => {
    if (!url.trim()) return '';
    return buildPreviewUrl(url, queryParams);
  }, [url, queryParams]);

  const cleanPairs = (rows) =>
    rows
      .filter((r) => r.key.trim() !== '' || r.value.trim() !== '')
      .map((r) => ({
        key: r.key.trim(),
        value: r.value,
        enabled: r.enabled !== false,
      }));

  const handleExtractUrlParams = () => {
    if (!url.includes('?')) return;
    const parsed = parseQueryParamsFromUrl(url);
    const cleaned = stripQueryFromUrl(url);
    setUrl(cleaned);
    if (parsed.length > 0) {
      const existingNonEmpty = queryParams.filter((p) => p.key.trim() || p.value.trim());
      setQueryParams([...existingNonEmpty, ...parsed]);
      setActiveTab('params');
    }
  };

  const handleFormatJson = () => {
    if (!body.trim()) return;
    try {
      const parsed = JSON.parse(body);
      setBody(JSON.stringify(parsed, null, 2));
      setValidationError('');
    } catch {
      setValidationError('Cannot format body: invalid JSON syntax.');
    }
  };

  const validateBeforeRun = () => {
    if (!url.trim()) {
      setValidationError('Please enter a request URL.');
      return false;
    }
    if (!isValidHttpUrl(url.trim())) {
      setValidationError(
        'Enter a valid HTTP or HTTPS URL (for example, https://jsonplaceholder.typicode.com/posts).'
      );
      return false;
    }
    if (method !== 'GET' && method !== 'DELETE' && body.trim() && !jsonValidation.valid) {
      setValidationError(`Invalid JSON request body: ${jsonValidation.message}`);
      setActiveTab('body');
      return false;
    }
    setValidationError('');
    return true;
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (isExecuting) return;
    if (!validateBeforeRun()) return;

    setIsExecuting(true);
    setSaveMessage('');
    onExecutionError(null);

    try {
      const baseUrl = url.includes('?') ? url.trim() : stripQueryFromUrl(url);
      const result = await executeRequest({
        method,
        url: baseUrl,
        queryParams: cleanPairs(queryParams),
        headers: cleanPairs(headers),
        body: method === 'GET' || method === 'DELETE' ? '' : body,
        collectionId: collectionId || undefined,
      });
      onResponse(result);
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 400) {
        setValidationError(data?.message || 'Invalid request parameters');
      } else {
        onExecutionError({
          message: extractErrorMessage(err, 'Failed to execute request'),
          errorCode: data?.errorCode || (status === 504 ? 'TIMEOUT' : 'EXECUTION_ERROR'),
          responseTime: data?.responseTime || 0,
        });
      }
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSave = async (asNew = false) => {
    if (isSaving) return;
    if (!requestName.trim()) {
      setValidationError('Please enter a descriptive name before saving this request.');
      return;
    }
    if (!collectionId) {
      setValidationError('Please select a collection to save this request into.');
      return;
    }
    if (!validateBeforeRun()) return;

    setIsSaving(true);
    setSaveMessage('');

    const payload = {
      collectionId,
      name: requestName.trim(),
      method,
      url: stripQueryFromUrl(url),
      queryParams: cleanPairs(queryParams),
      headers: cleanPairs(headers),
      body,
    };

    try {
      const saved =
        savedId && !asNew
          ? await updateRequest(savedId, payload)
          : await createRequest(payload);
      setSavedId(saved._id);
      setSaveMessage(savedId && !asNew ? 'Request updated' : 'Saved to collection');
      setTimeout(() => setSaveMessage(''), 2500);
      if (onSaved) onSaved(saved);
    } catch (err) {
      setValidationError(extractErrorMessage(err, 'Failed to save request'));
    } finally {
      setIsSaving(false);
    }
  };

  const enabledParamsCount = queryParams.filter((p) => p.enabled !== false && p.key.trim()).length;
  const enabledHeadersCount = headers.filter((h) => h.enabled !== false && h.key.trim()).length;
  const hasUrlQuery = url.includes('?');

  return (
    <form
      onSubmit={handleSend}
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Top Save / Metadata Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-[260px]">
          <input
            type="text"
            value={requestName}
            onChange={(e) => setRequestName(e.target.value)}
            placeholder="Request name (e.g., Fetch User Profile)"
            className="w-full max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />

          <select
            value={collectionId}
            onChange={(e) => setCollectionId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-slate-400 focus:outline-none"
            aria-label="Target collection"
          >
            <option value="">Select Collection...</option>
            {collections.map((col) => (
              <option key={col._id} value={col._id}>
                {col.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {saveMessage && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {saveMessage}
            </span>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savedId ? 'Update' : 'Save'}</span>
          </button>

          {savedId && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              title="Save as a new copy"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>Save Copy</span>
            </button>
          )}
        </div>
      </div>

      {/* Method + URL + Send Bar */}
      <div className="p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            aria-label="HTTP Method"
            className={`rounded-lg border px-3 py-2.5 font-mono text-xs font-bold focus:outline-none sm:w-32 ${getMethodBadgeClass(
              method
            )}`}
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m} className="bg-white text-slate-900">
                {m}
              </option>
            ))}
          </select>

          <div className="relative flex-1">
            <input
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (validationError) setValidationError('');
              }}
              placeholder="https://jsonplaceholder.typicode.com/posts"
              aria-label="Request URL"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
            />
            {hasUrlQuery && (
              <button
                type="button"
                onClick={handleExtractUrlParams}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                Extract Params
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isExecuting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{isExecuting ? 'Sending...' : 'Send'}</span>
          </button>
        </div>

        {finalUrlPreview && enabledParamsCount > 0 && (
          <div className="mt-2 flex items-center gap-2 rounded-md bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-600">
            <span className="font-sans font-semibold text-slate-500">Final URL:</span>
            <span className="truncate">{finalUrlPreview}</span>
          </div>
        )}

        {validationError && (
          <div className="mt-3">
            <ErrorMessage
              title="Validation Error"
              message={validationError}
              onDismiss={() => setValidationError('')}
            />
          </div>
        )}

        {/* Request Configuration Tabs */}
        <div className="mt-5 border-b border-slate-200">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('params')}
              className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'params'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Query Params ({enabledParamsCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('headers')}
              className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'headers'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Headers ({enabledHeadersCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('body')}
              className={`border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'body'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Body (JSON)
            </button>
          </div>
        </div>

        <div className="mt-4">
          {activeTab === 'params' && (
            <KeyValueEditor
              items={queryParams}
              onChange={setQueryParams}
              keyPlaceholder="param_name"
              valuePlaceholder="value"
              addLabel="Add Query Parameter"
            />
          )}

          {activeTab === 'headers' && (
            <div className="space-y-3">
              <KeyValueEditor
                items={headers}
                onChange={setHeaders}
                keyPlaceholder="Header-Name"
                valuePlaceholder="Header value"
                addLabel="Add Header"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Quick add:</span>
                <button
                  type="button"
                  onClick={() =>
                    setHeaders((prev) => [
                      ...prev.filter((h) => h.key.trim() || h.value.trim()),
                      { key: 'Content-Type', value: 'application/json', enabled: true },
                    ])
                  }
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:bg-slate-100"
                >
                  + Content-Type: application/json
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setHeaders((prev) => [
                      ...prev.filter((h) => h.key.trim() || h.value.trim()),
                      { key: 'Accept', value: 'application/json', enabled: true },
                    ])
                  }
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:bg-slate-100"
                >
                  + Accept: application/json
                </button>
              </div>
            </div>
          )}

          {activeTab === 'body' && (
            <div className="space-y-2.5">
              {(method === 'GET' || method === 'DELETE') && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <Info className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {method} requests do not send a request body by default. Switch to POST, PUT, or PATCH to include a JSON payload.
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-medium ${
                    jsonValidation.valid ? 'text-slate-500' : 'text-rose-600'
                  }`}
                >
                  {body.trim()
                    ? jsonValidation.valid
                      ? 'Valid JSON syntax'
                      : `JSON error: ${jsonValidation.message}`
                    : 'Optional JSON payload'}
                </span>

                <button
                  type="button"
                  onClick={handleFormatJson}
                  disabled={!body.trim()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Format JSON</span>
                </button>
              </div>

              <textarea
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={'{\n  "title": "APIVault Test",\n  "completed": true\n}'}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>
    </form>
  );
};

export default RequestBuilder;
