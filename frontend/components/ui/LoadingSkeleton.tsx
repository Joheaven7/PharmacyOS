import React from 'react';

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="divide-y divide-[#edf2f7]" aria-label="Loading data">
    {Array.from({ length: rows }).map((_, index) => (
      <div key={index} className="flex items-center gap-4 px-5 py-4">
        <div className="h-9 w-9 animate-pulse rounded-xl bg-[#eef2f7]" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-1/3 animate-pulse rounded bg-[#eef2f7]" />
          <div className="h-2 w-1/2 animate-pulse rounded bg-[#f1f5f9]" />
        </div>
      </div>
    ))}
  </div>
);
