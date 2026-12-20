import React, { useState } from 'react';
import {
  Copy,
  Check,
  Clock,
  HardDrive,
  AlertTriangle,
  Terminal,
} from 'lucide-react';
import LoadingSpinner from './LoadingSpinner';
import { formatBytes, getStatusBadgeClass } from '../utils/formatters';

const JsonHighlight = ({ data }) => {
  const jsonString =
    typeof data === 'string' ? data : JSON.stringify(data, null, 2);

  const lines = jsonString.split('\n');

  const highlightLine = (line) => {
    // Tokenize JSON keys, strings, numbers, booleans, and null safely without dangerouslySetInnerHTML
    const regex =
      /("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"\s*:)|("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }

      const [full, keyToken, stringToken, boolNullToken, numberToken] = match;
      const keyIdx = `${match.index}-${parts.length}`;

      if (keyToken) {
        const colonIdx = keyToken.lastIndexOf(':');
        parts.push(
          <span key={keyIdx} className="text-sky-700 font-medium">
            {keyToken.slice(0, colonIdx)}
          </span>
        );
        parts.push(keyToken.slice(colonIdx));
      } else if (stringToken) {
        parts.push(
          <span key={keyIdx} className="text-emerald-700">
            {full}
          </span>
        );
      } else if (boolNullToken) {
        parts.push(
          <span key={keyIdx} className="text-violet-700 font-medium">
            {full}
          </span>
        );
      } else if (numberToken) {
        parts.push(
          <span key={keyIdx} className="text-amber-700">
            {full}
          </span>
        );
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return parts.length > 0 ? parts : line;
  };

  return (
    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
      {lines.map((line, idx) => (
        <div key={idx} className="whitespace-pre">
          <span className="mr-4 inline-block w-7 select-none text-right text-slate-400">
            {idx + 1}
          </span>
          {highlightLine(line)}
        </div>
      ))}
    </pre>
  );
};

const ResponseViewer = ({ response, error, isLoading }) => {
  const [activeTab, setActiveTab] = useState('body');
  const [viewMode, setViewMode] = useState('pretty');
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
        <LoadingSpinner size="lg" label="Executing API request..." />
        <p className="mt-2 text-xs text-slate-400">
          Waiting for upstream response via APIVault proxy
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 bg-rose-50/70 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <span className="rounded-md border border-rose-200 bg-rose-100 px-2 py-0.5 font-mono text-xs font-semibold text-rose-700">
              {error.errorCode || 'ERROR'}
            </span>
            <span className="text-sm font-medium text-rose-900">
              Request Execution Failed
            </span>
          </div>
          {error.responseTime > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-xs text-rose-700">
              <Clock className="h-3.5 w-3.5" />
              {error.responseTime} ms
            </span>
          )}
        </div>
        <div className="p-5">
          <p className="text-sm text-rose-800">{error.message}</p>
        </div>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Terminal className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-slate-800">
          Ready to Inspect Response
        </h3>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Enter an HTTP/HTTPS endpoint above and click Send to inspect status code, latency, headers, and formatted response body.
        </p>
      </div>
    );
  }

  const headerEntries = Object.entries(response.headers || {});
  const formattedText = response.isJson
    ? JSON.stringify(response.body, null, 2)
    : response.rawText || '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Response
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-xs font-semibold ${getStatusBadgeClass(
              response.statusCode
            )}`}
          >
            <span>{response.statusCode}</span>
            {response.statusMessage && <span>{response.statusMessage}</span>}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{response.responseTime} ms</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono">
            <HardDrive className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatBytes(response.sizeBytes)}</span>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('body')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'body'
                ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Body
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('headers')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'headers'
                ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Headers ({headerEntries.length})
          </button>
        </div>

        {activeTab === 'body' && formattedText && (
          <div className="flex items-center gap-2">
            {response.isJson && (
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('pretty')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    viewMode === 'pretty'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pretty
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('raw')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    viewMode === 'raw'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Raw
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <div className="p-5">
        {activeTab === 'body' ? (
          !formattedText ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
              Empty response body ({response.statusCode}{' '}
              {response.statusMessage || 'No Content'})
            </div>
          ) : response.isJson && viewMode === 'pretty' ? (
            <div className="max-h-[460px] overflow-auto">
              <JsonHighlight data={response.body} />
            </div>
          ) : (
            <pre className="max-h-[460px] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
              {formattedText}
            </pre>
          )
        ) : headerEntries.length === 0 ? (
          <p className="text-xs text-slate-500">No response headers returned.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Header</th>
                  <th className="px-4 py-2.5 font-semibold">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {headerEntries.map(([key, value]) => (
                  <tr key={key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-medium text-slate-800 whitespace-nowrap">
                      {key}
                    </td>
                    <td className="px-4 py-2 text-slate-600 break-all">
                      {Array.isArray(value) ? value.join(', ') : String(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResponseViewer;
