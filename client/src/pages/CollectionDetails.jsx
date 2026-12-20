import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Plus,
  Search,
  Trash2,
  FileCode2,
} from 'lucide-react';
import {
  getCollectionById,
  getCollections,
  updateCollection,
} from '../services/collectionService';
import { deleteRequest, getRequestById } from '../services/requestService';
import { extractErrorMessage } from '../services/api';
import RequestBuilder from '../components/RequestBuilder';
import ResponseViewer from '../components/ResponseViewer';
import CollectionModal from '../components/CollectionModal';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { getMethodBadgeClass } from '../utils/formatters';

const METHODS = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const CollectionDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [collection, setCollection] = useState(null);
  const [allCollections, setAllCollections] = useState([]);
  const [requests, setRequests] = useState([]);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeRequest, setActiveRequest] = useState(null);
  const [response, setResponse] = useState(null);
  const [execError, setExecError] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [isUpdatingCol, setIsUpdatingCol] = useState(false);

  const loadWorkspace = async (searchVal = search, methodVal = methodFilter) => {
    setError('');
    try {
      const [colData, colsList] = await Promise.all([
        getCollectionById(id, { search: searchVal, method: methodVal }),
        getCollections(),
      ]);
      setCollection(colData);
      setRequests(colData.requests || []);
      setAllCollections(colsList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load collection workspace'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    setActiveRequest(null);
    setResponse(null);
    setExecError(null);
    loadWorkspace('', 'ALL');
  }, [id]);

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        loadWorkspace(search, methodFilter);
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [search, methodFilter]);

  const handleSelectRequest = async (reqItem) => {
    setResponse(null);
    setExecError(null);
    try {
      const fullRequest = await getRequestById(reqItem._id);
      setActiveRequest(fullRequest);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load saved request'));
    }
  };

  const handleNewBlankRequest = () => {
    setActiveRequest({
      collectionId: id,
      name: '',
      method: 'GET',
      url: '',
      headers: [],
      queryParams: [],
      body: '',
    });
    setResponse(null);
    setExecError(null);
  };

  const handleDeleteSavedRequest = async (e, reqItem) => {
    e.stopPropagation();
    if (!window.confirm(`Delete saved request "${reqItem.name}"?`)) return;

    try {
      await deleteRequest(reqItem._id);
      if (activeRequest?._id === reqItem._id) {
        setActiveRequest(null);
      }
      await loadWorkspace(search, methodFilter);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete saved request'));
    }
  };

  const handleEditCollection = async (payload) => {
    setIsUpdatingCol(true);
    try {
      await updateCollection(id, payload);
      setEditModalOpen(false);
      await loadWorkspace(search, methodFilter);
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Failed to update collection'));
    } finally {
      setIsUpdatingCol(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20">
        <LoadingSpinner size="lg" label="Loading collection workspace..." />
      </div>
    );
  }

  if (error && !collection) {
    return (
      <div className="space-y-4">
        <ErrorMessage title="Collection Not Found" message={error} />
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Collections</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Collection Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="mt-0.5 rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Back to collections"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {collection?.name}
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {requests.length} {requests.length === 1 ? 'request' : 'requests'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {collection?.description || 'No description provided.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Collection</span>
          </button>
          <button
            type="button"
            onClick={handleNewBlankRequest}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Request</span>
          </button>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {/* Split Workspace: Saved Requests List + Builder/Response */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <aside className="rounded-xl border border-slate-200 bg-white shadow-xs xl:col-span-4">
          <div className="border-b border-slate-200 p-4 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved requests..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                    methodFilter === m
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {requests.length === 0 ? (
            <div className="p-8 text-center">
              <FileCode2 className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-700">
                {search || methodFilter !== 'ALL'
                  ? 'No matching saved requests'
                  : 'No saved requests in this collection'}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Configure a request on the right and click Save.
              </p>
            </div>
          ) : (
            <ul className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
              {requests.map((reqItem) => {
                const isSelected = activeRequest?._id === reqItem._id;
                return (
                  <li key={reqItem._id}>
                    <div
                      onClick={() => handleSelectRequest(reqItem)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectRequest(reqItem);
                        }
                      }}
                      className={`group flex cursor-pointer items-center justify-between gap-2 px-4 py-3 transition-colors ${
                        isSelected
                          ? 'bg-slate-100/90 border-l-2 border-emerald-500'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${getMethodBadgeClass(
                              reqItem.method
                            )}`}
                          >
                            {reqItem.method}
                          </span>
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {reqItem.name}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                          {reqItem.url}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteSavedRequest(e, reqItem)}
                        className="rounded p-1 text-slate-400 opacity-75 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                        title="Delete saved request"
                        aria-label={`Delete ${reqItem.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <div className="space-y-5 xl:col-span-8">
          <RequestBuilder
            initialRequest={activeRequest}
            collections={allCollections}
            defaultCollectionId={id}
            onResponse={(res) => {
              setExecError(null);
              setResponse(res);
            }}
            onExecutionError={(err) => {
              setResponse(null);
              setExecError(err);
            }}
            onSaved={(saved) => {
              setActiveRequest(saved);
              loadWorkspace(search, methodFilter);
            }}
            isExecuting={isExecuting}
            setIsExecuting={setIsExecuting}
          />

          <ResponseViewer
            response={response}
            error={execError}
            isLoading={isExecuting}
          />
        </div>
      </div>

      <CollectionModal
        isOpen={editModalOpen}
        initialData={collection}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleEditCollection}
        isSubmitting={isUpdatingCol}
      />
    </div>
  );
};

export default CollectionDetails;
