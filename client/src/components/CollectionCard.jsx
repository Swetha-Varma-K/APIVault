import React from 'react';
import { Folder, Pencil, Trash2, ArrowRight, FileCode2 } from 'lucide-react';
import { formatRelativeTime } from '../utils/formatters';

const CollectionCard = ({ collection, onOpen, onEdit, onDelete }) => {
  return (
    <div className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-slate-300 hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
              <Folder className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">
                {collection.name}
              </h3>
              <p className="text-xs text-slate-500">
                Updated {formatRelativeTime(collection.updatedAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(collection)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="Edit collection"
                aria-label={`Edit ${collection.name}`}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(collection)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                title="Delete collection"
                aria-label={`Delete ${collection.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-3 min-h-[2.5rem] text-xs leading-relaxed text-slate-600 line-clamp-2">
          {collection.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
          {collection.requestCount ?? 0}{' '}
          {(collection.requestCount ?? 0) === 1 ? 'request' : 'requests'}
        </span>

        <button
          type="button"
          onClick={() => onOpen(collection)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-emerald-700"
        >
          <span>Open</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
};

export default CollectionCard;
