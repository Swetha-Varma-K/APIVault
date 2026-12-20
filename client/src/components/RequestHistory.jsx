import React from 'react';
import { Clock, RotateCcw, ExternalLink } from 'lucide-react';
import {
  getMethodBadgeClass,
  getStatusBadgeClass,
  formatRelativeTime,
  formatTimestamp,
} from '../utils/formatters';

const RequestHistory = ({ items = [], onReopen }) => {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <Clock className="mx-auto h-8 w-8 text-slate-400" />
        <h3 className="mt-3 text-sm font-semibold text-slate-800">
          No Request History Yet
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Execute an API request in the Request Builder to see your activity log here.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Method</th>
              <th className="px-4 py-3 font-semibold">URL</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Time</th>
              <th className="px-4 py-3 font-semibold">Executed</th>
              {onReopen && <th className="px-4 py-3 text-right font-semibold">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item._id} className="hover:bg-slate-50/80">
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${getMethodBadgeClass(
                      item.method
                    )}`}
                  >
                    {item.method}
                  </span>
                </td>
                <td className="max-w-md px-4 py-3">
                  <div className="truncate font-mono text-xs text-slate-800" title={item.url}>
                    {item.url}
                  </div>
                  {item.errorMessage && (
                    <div className="mt-0.5 truncate text-[11px] text-rose-600">
                      {item.errorMessage}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${getStatusBadgeClass(
                      item.statusCode
                    )}`}
                  >
                    {item.statusCode ?? item.statusMessage ?? 'ERR'}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                  {item.responseTime} ms
                </td>
                <td
                  className="px-4 py-3 text-slate-500 whitespace-nowrap"
                  title={formatTimestamp(item.timestamp)}
                >
                  {formatRelativeTime(item.timestamp)}
                </td>
                {onReopen && (
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onReopen(item)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reopen</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RequestHistory;
