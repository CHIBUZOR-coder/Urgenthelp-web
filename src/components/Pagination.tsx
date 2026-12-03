import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { UsePaginatedListResult } from '@/hooks/usePaginatedList';

export function PaginationControls<T>({ list }: { list: UsePaginatedListResult<T> }) {
  if (list.initialLoading) return null;

  if (list.error) {
    return (
      <div className="mt-4 flex flex-col items-start gap-2">
        <p className="text-red-600 text-sm">{list.error}</p>
        <button
          type="button"
          onClick={list.retry}
          className="h-9 px-4 rounded-full border border-line text-sm font-semibold text-ink"
        >
          Retry
        </button>
      </div>
    );
  }

  if (list.totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between mt-5 text-sm text-ink-soft">
      <span>
        Page {list.page} of {list.totalPages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          aria-label="Previous page"
          onClick={list.previousPage}
          disabled={list.page <= 1 || list.pageLoading}
          className="w-9 h-9 rounded-full border border-line flex items-center justify-center disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Next page"
          onClick={list.nextPage}
          disabled={list.page >= list.totalPages || list.pageLoading}
          className="w-9 h-9 rounded-full border border-line flex items-center justify-center disabled:opacity-40"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
