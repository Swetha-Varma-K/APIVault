import React from 'react';
import { AlertCircle, X } from 'lucide-react';

const ErrorMessage = ({ message, title = 'Error', onDismiss }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      <div className="flex-1">
        {title && <p className="font-semibold text-rose-900">{title}</p>}
        <p className="text-rose-700">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
          aria-label="Dismiss error"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export default ErrorMessage;
