import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  FileCode2,
  Activity,
  ArrowRight,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import { getDashboardData } from '../services/collectionService';
import { extractErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import {
  getMethodBadgeClass,
  getStatusBadgeClass,
  formatRelativeTime,
} from '../utils/formatters';

const Dashboard = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getDashboardData();
      setData(result);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard data'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="py-20">
        <LoadingSpinner size="lg" label="Loading workspace metrics..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <ErrorMessage title="Dashboard Error" message={error} />
        <button
          type="button"
          onClick={loadDashboard}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const stats = data?.stats || {
    totalCollections: 0,
    totalSavedRequests: 0,
    totalExecutedRequests: 0,
  };
  const recentCollections = data?.recentCollections || [];
  const recentActivity = data?.recentActivity || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Collections"
          value={stats.totalCollections}
          icon={FolderKanban}
          hint="Organized API workspaces"
        />
        <StatCard
          label="Saved Requests"
          value={stats.totalSavedRequests}
          icon={FileCode2}
          hint="Endpoints stored in MongoDB"
        />
        <StatCard
          label="Executed Requests"
          value={stats.totalExecutedRequests}
          icon={Activity}
          hint="Total proxy executions logged"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Recently Accessed Collections */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Recently Accessed Collections
            </h2>
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentCollections.length === 0 ? (
            <div className="p-8 text-center">
              <FolderKanban className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-700">
                No collections created yet
              </p>
              <button
                type="button"
                onClick={() => navigate('/collections')}
                className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Create First Collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentCollections.map((col) => (
                <li key={col._id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/collections/${col._id}`)}
                    className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {col.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {col.description || 'No description'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {col.requestCount ?? 0} req
                      </span>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatRelativeTime(col.lastAccessedAt || col.updatedAt)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent API Activity */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent API Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <span>Full history</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentActivity.length === 0 ? (
            <div className="p-8 text-center">
              <Terminal className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-700">
                No executed requests recorded yet
              </p>
              <button
                type="button"
                onClick={() => navigate('/builder')}
                className="mt-3 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Open Request Builder
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentActivity.map((item) => (
                <li
                  key={item._id}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${getMethodBadgeClass(
                        item.method
                      )}`}
                    >
                      {item.method}
                    </span>
                    <div className="min-w-0">
                      <p
                        className="truncate font-mono text-xs text-slate-800"
                        title={item.url}
                      >
                        {item.url}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatRelativeTime(item.timestamp)} · {item.responseTime} ms
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${getStatusBadgeClass(
                        item.statusCode
                      )}`}
                    >
                      {item.statusCode ?? item.statusMessage ?? 'ERR'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('/builder', { state: { prefillRequest: item } })
                      }
                      className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Reopen in Request Builder"
                      aria-label="Reopen request"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
