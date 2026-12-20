import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, FolderPlus } from 'lucide-react';
import {
  getCollections,
  createCollection,
  updateCollection,
  deleteCollection,
} from '../services/collectionService';
import { extractErrorMessage } from '../services/api';
import CollectionCard from '../components/CollectionCard';
import CollectionModal from '../components/CollectionModal';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

const Collections = () => {
  const navigate = useNavigate();
  const [collections, setCollections] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadCollections = async (searchQuery = search) => {
    setLoading(true);
    setError('');
    try {
      const data = await getCollections(searchQuery);
      setCollections(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load collections'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCollections(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const handleCreateOrUpdate = async (payload) => {
    setIsSubmitting(true);
    try {
      if (editingCollection) {
        await updateCollection(editingCollection._id, payload);
      } else {
        await createCollection(payload);
      }
      setModalOpen(false);
      setEditingCollection(null);
      await loadCollections(search);
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Failed to save collection'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (collection) => {
    const count = collection.requestCount || 0;
    const confirmMsg =
      count > 0
        ? `Delete "${collection.name}" and its ${count} saved request(s)? This cannot be undone.`
        : `Delete collection "${collection.name}"?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await deleteCollection(collection._id);
      await loadCollections(search);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete collection'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search collections by name..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCollection(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Collection</span>
        </button>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <div className="py-16">
          <LoadingSpinner size="lg" label="Loading collections..." />
        </div>
      ) : collections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FolderPlus className="mx-auto h-9 w-9 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">
            {search ? 'No matching collections found' : 'No Collections Yet'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {search
              ? 'Try clearing or adjusting your search query.'
              : 'Group related API endpoints into collections to test and manage them easily.'}
          </p>
          {!search && (
            <button
              type="button"
              onClick={() => {
                setEditingCollection(null);
                setModalOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Collection</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {collections.map((collection) => (
            <CollectionCard
              key={collection._id}
              collection={collection}
              onOpen={(col) => navigate(`/collections/${col._id}`)}
              onEdit={(col) => {
                setEditingCollection(col);
                setModalOpen(true);
              }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <CollectionModal
        isOpen={modalOpen}
        initialData={editingCollection}
        onClose={() => {
          setModalOpen(false);
          setEditingCollection(null);
        }}
        onSubmit={handleCreateOrUpdate}
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default Collections;
