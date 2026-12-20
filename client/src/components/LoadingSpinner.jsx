import React from 'react';

const LoadingSpinner = ({ size = 'md', label = 'Loading...' }) => {
  const sizeClass =
    size === 'sm' ? 'h-4 w-4 border-2' : size === 'lg' ? 'h-8 w-8 border-2' : 'h-6 w-6 border-2';

  return (
    <div className="flex items-center justify-center gap-2.5 text-slate-500">
      <div
        className={`${sizeClass} animate-spin rounded-full border-slate-300 border-t-slate-800`}
        role="status"
        aria-label={label}
      />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
};

export default LoadingSpinner;
