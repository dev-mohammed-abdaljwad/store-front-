import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '../../lib/utils';

const getPageNumbers = (current, last) => {
  if (last <= 1) return [1];
  const pages = [];
  const delta = 1;
  const rangeStart = Math.max(2, current - delta);
  const rangeEnd = Math.min(last - 1, current + delta);

  pages.push(1);
  if (rangeStart > 2) pages.push('...');
  for (let p = rangeStart; p <= rangeEnd; p += 1) {
    pages.push(p);
  }
  if (rangeEnd < last - 1) pages.push('...');
  pages.push(last);

  return pages;
};

export default function PaginationControls({
  page,
  perPage,
  total,
  lastPage,
  onPageChange,
  onPerPageChange,
  isLoading = false,
  className,
}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLastPage = Math.max(1, Number(lastPage) || 1);
  const safeTotal = Math.max(0, Number(total) || 0);
  const safePerPage = Math.max(1, Number(perPage) || 25);

  const canPrev = safePage > 1 && !isLoading;
  const canNext = safePage < safeLastPage && !isLoading;
  const start = safeTotal === 0 ? 0 : (safePage - 1) * safePerPage + 1;
  const end = Math.min(safePage * safePerPage, safeTotal);

  const pageNumbers = getPageNumbers(safePage, safeLastPage);

  return (
    <div
      className={cn(
        'mt-4 flex flex-col gap-3 rounded-xl border border-border bg-white p-3 sm:flex-row sm:items-center sm:justify-between',
        isLoading && 'opacity-75',
        className
      )}
    >
      {/* Top row on mobile: range summary + per-page selector */}
      <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start sm:gap-3">
        <div className="text-xs text-text-muted sm:text-sm">
          عرض <span className="font-semibold text-text">{start.toLocaleString('en-US')}</span> -{' '}
          <span className="font-semibold text-text">{end.toLocaleString('en-US')}</span> من{' '}
          <span className="font-semibold text-text">{safeTotal.toLocaleString('en-US')}</span>
        </div>

        <select
          value={safePerPage}
          disabled={isLoading}
          onChange={(event) => onPerPageChange(Number(event.target.value))}
          aria-label="عدد العناصر في الصفحة"
          className="h-10 rounded-lg border border-border bg-white px-2.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:text-sm"
        >
          {[10, 25, 50, 100].map((size) => (
            <option key={size} value={size}>
              {size} / صفحة
            </option>
          ))}
        </select>
      </div>

      {/* Bottom row on mobile: touch-friendly navigation */}
      {safeTotal > 0 && (
        <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(1)}
              disabled={!canPrev}
              className="inline-flex h-11 w-10 items-center justify-center rounded-lg border border-border text-text transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
              aria-label="الصفحة الأولى"
              title="الصفحة الأولى"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onPageChange(safePage - 1)}
              disabled={!canPrev}
              className="inline-flex h-11 items-center justify-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-text transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9 sm:px-0"
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="h-4 w-4" />
              <span className="sm:hidden">السابق</span>
            </button>
          </div>

          {/* Mobile: compact page indicator */}
          <span className="min-w-[80px] text-center text-xs font-semibold text-text sm:hidden">
            {safePage.toLocaleString('en-US')} / {safeLastPage.toLocaleString('en-US')}
          </span>

          {/* Tablet/Desktop: numbered page pills */}
          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((item, idx) =>
              item === '...' ? (
                <span key={`dots-${idx}`} className="select-none px-1.5 text-sm text-text-muted">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onPageChange(item)}
                  className={cn(
                    'inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2 text-sm font-medium transition-colors disabled:cursor-not-allowed',
                    item === safePage
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-white text-text hover:border-primary hover:text-primary'
                  )}
                >
                  {item.toLocaleString('en-US')}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(safePage + 1)}
              disabled={!canNext}
              className="inline-flex h-11 items-center justify-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-text transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9 sm:px-0"
              aria-label="الصفحة التالية"
            >
              <span className="sm:hidden">التالي</span>
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onPageChange(safeLastPage)}
              disabled={!canNext}
              className="inline-flex h-11 w-10 items-center justify-center rounded-lg border border-border text-text transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
              aria-label="الصفحة الأخيرة"
              title="الصفحة الأخيرة"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
