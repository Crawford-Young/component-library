import * as React from 'react'
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

export interface PaginationControlProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  pageSize?: number
  totalItems?: number
  className?: string
}

type PageItem = number | 'ellipsis-left' | 'ellipsis-right'

function getPages(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  const pages: PageItem[] = [1]
  const left = Math.max(2, page - 1)
  const right = Math.min(totalPages - 1, page + 1)
  if (left > 2) pages.push('ellipsis-left')
  for (let i = left; i <= right; i++) pages.push(i)
  if (right < totalPages - 1) pages.push('ellipsis-right')
  pages.push(totalPages)
  return pages
}

export function PaginationControl({
  page,
  totalPages,
  onPageChange,
  pageSize,
  totalItems,
  className,
}: PaginationControlProps) {
  const pages = getPages(page, totalPages)
  const showInfo = pageSize !== undefined && totalItems !== undefined
  const rangeStart = showInfo ? (page - 1) * pageSize! + 1 : 0
  const rangeEnd = showInfo ? Math.min(page * pageSize!, totalItems!) : 0

  return (
    <nav
      role="navigation"
      aria-label="Pagination"
      className={cn('flex items-center gap-1 [@media(pointer:coarse)]:flex-wrap', className)}
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Go to previous page"
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded transition-colors',
          COARSE_TARGET,
          'text-muted-foreground hover:bg-item-hover hover:text-foreground',
          'disabled:pointer-events-none disabled:opacity-50',
          `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
        )}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>

      {pages.map((p) =>
        p === 'ellipsis-left' || p === 'ellipsis-right' ? (
          <span key={p} className="flex h-9 w-9 items-center justify-center text-muted-foreground">
            <MoreHorizontal className="size-4" aria-hidden="true" role="img" />
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-label={`Go to page ${p}`}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded text-sm tabular-nums transition-colors',
              COARSE_TARGET,
              `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
              p === page
                ? `bg-accent text-accent-foreground ${FORCED_FILL}`
                : 'text-foreground hover:bg-item-hover',
            )}
          >
            {p}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Go to next page"
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded transition-colors',
          COARSE_TARGET,
          'text-muted-foreground hover:bg-item-hover hover:text-foreground',
          'disabled:pointer-events-none disabled:opacity-50',
          `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
        )}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>

      {showInfo && (
        <span className="ml-4 text-sm tabular-nums text-muted-foreground">
          {rangeStart}–{rangeEnd} of {totalItems}
        </span>
      )}
    </nav>
  )
}
