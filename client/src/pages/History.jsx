import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Trash2, RefreshCw } from 'lucide-react';
import { getHistory, clearHistory } from '../services/historyService';
import { extractErrorMessage } from '../services/api';
import RequestHistory from '../components/RequestHistory';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

const METHODS = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const STATUS_FILTERS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: '2xx', label: '2xx Success' },
  { value: '3xx', label: '3xx Redirect' },
  { value: '4xx', label: '4xx Client Error' },
  { value: '5xx', label: '5xx Server Error' },
  { value: 'error', label: 'Network / Timeout' },
];

const History = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [method, setMethod] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getHistory({ method, status, search });
      setItems(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load request history'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory();
    }, 180);
    return () => clearTimeout(timer);
  }, [method, status, search]);

  const handleClearHistory = async () => {
    if (items.length === 0) return;
    if (!window.confirm('Clear all executed request history? This cannot be undone.')) {
      return;
    }

    setClearing(true);
    try {
      await clearHistory();
      await loadHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to clear history'));
    } finally {
      setClearing(false);
    }
  };

  const handleReopen = (historyItem) => {
    navigate('/builder', {
      state: {
        prefillRequest: {
          method: historyItem.method,
          url: historyItem.url,
          queryParams: historyItem.queryParams || [],
          headers: historyItem.headers || [],
          body: historyItem.body || '',
        },
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter history by URL..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            aria-label="Filter by HTTP method"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {m === 'ALL' ? 'All Methods' : m}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">
            {total} {total === 1 ? 'record' : 'records'}
          </span>

          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={clearing || items.length === 0}
            onClick={handleClearHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{clearing ? 'Clearing...' : 'Clear History'}</span>
          </button>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <div className="py-16">
          <LoadingSpinner size="lg" label="Loading request history..." />
        </div>
      ) : (
        <RequestHistory items={items} onReopen={handleReopen} />
      )}
    </div>
  );
};

export default History;
