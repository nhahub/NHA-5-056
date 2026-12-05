/**
 * src/components/ui/pagination.tsx
 * ------------------------------------------------------------------
 * Pagination component using shadcn/ui pattern.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import * as React from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  showFirstLast?: boolean
  showPrevNext?: boolean
  ariaLabel?: string
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  showFirstLast = true,
  showPrevNext = true,
  ariaLabel = 'Pagination',
}: PaginationProps) {
  const { text: adminText } = useAdminTextLocale()

  const pages = React.useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }

    const pages: (number | 'ellipsis')[] = []

    if (currentPage <= 4) {
      pages.push(1, 2, 3, 4, 5, 'ellipsis', totalPages)
    } else if (currentPage >= totalPages - 3) {
      pages.push(1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages)
    } else {
      pages.push(1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages)
    }

    return pages
  }, [currentPage, totalPages])

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      onPageChange(page)
    }
  }

  return (
    <nav aria-label={adminText(ariaLabel)} className="flex items-center gap-1">
      {showFirstLast && (
        <Button
          variant="outline"
          size="icon"
          onClick={() => handlePageChange(1)}
          disabled={currentPage === 1}
          aria-label={adminText("Go to first page")}
        >
          <ChevronsLeft className="h-4 w-4 rtl:rotate-180" />
        </Button>
      )}
      {showPrevNext && (
        <Button
          variant="outline"
          size="icon"
          onClick={() => handlePageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label={adminText("Go to previous page")}
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
        </Button>
      )}
      {pages.map((page, index) =>
        page === 'ellipsis' ? (
          <span key={index} className="px-2 text-muted-foreground" aria-hidden="true">
            …
          </span>
        ) : (
          <Button
            key={page}
            variant={page === currentPage ? 'default' : 'outline'}
            size="icon"
            onClick={() => handlePageChange(page)}
            aria-label={adminText("Go to page {p0}", {p0: String(page)})}
            aria-current={page === currentPage ? 'page' : undefined}
          >
            {page}
          </Button>
        )
      )}
      {showPrevNext && (
        <Button
          variant="outline"
          size="icon"
          onClick={() => handlePageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label={adminText("Go to next page")}
        >
          <ChevronRight className="h-4 w-4 rtl:rotate-180" />
        </Button>
      )}
      {showFirstLast && (
        <Button
          variant="outline"
          size="icon"
          onClick={() => handlePageChange(totalPages)}
          disabled={currentPage === totalPages}
          aria-label={adminText("Go to last page")}
        >
          <ChevronsRight className="h-4 w-4 rtl:rotate-180" />
        </Button>
      )}
    </nav>
  )
}

export interface PaginationItemProps extends React.ComponentPropsWithoutRef<'li'> {
  children: React.ReactNode
}

export const PaginationItem = React.forwardRef<HTMLLIElement, PaginationItemProps>(
  ({ className, children, ...props }, ref) => (
    <li ref={ref} className={cn('', className)} {...props}>
      {children}
    </li>
  )
)
PaginationItem.displayName = 'PaginationItem'

interface PaginationLinkProps extends React.ComponentPropsWithoutRef<'a'> {
  isActive?: boolean
}

export const PaginationLink = React.forwardRef<HTMLAnchorElement, PaginationLinkProps>(
  ({ className, isActive, children, ...props }, ref) => (
    <a
      ref={ref}
      className={cn(
        'flex h-9 w-9 items-center justify-center text-sm font-medium transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        isActive && 'bg-primary text-primary-foreground',
        className
      )}
      {...props}
    >
      {children}
    </a>
  )
)
PaginationLink.displayName = 'PaginationLink'

type PaginationPreviousProps = React.ComponentPropsWithoutRef<'a'>

export const PaginationPrevious = React.forwardRef<HTMLAnchorElement, PaginationPreviousProps>(
  ({ className, children = <ChevronLeft className="h-4 w-4 rtl:rotate-180" />, ...props }, ref) => (
    <a
      ref={ref}
      className={cn(
        'flex h-9 w-9 items-center justify-center text-sm font-medium transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className
      )}
      {...props}
    >
      {children}
    </a>
  )
)
PaginationPrevious.displayName = 'PaginationPrevious'

type PaginationNextProps = React.ComponentPropsWithoutRef<'a'>

export const PaginationNext = React.forwardRef<HTMLAnchorElement, PaginationNextProps>(
  ({ className, children = <ChevronRight className="h-4 w-4 rtl:rotate-180" />, ...props }, ref) => (
    <a
      ref={ref}
      className={cn(
        'flex h-9 w-9 items-center justify-center text-sm font-medium transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className
      )}
      {...props}
    >
      {children}
    </a>
  )
)
PaginationNext.displayName = 'PaginationNext'

type PaginationEllipsisProps = React.ComponentPropsWithoutRef<'span'>

export const PaginationEllipsis = React.forwardRef<HTMLSpanElement, PaginationEllipsisProps>(
  ({ className, children = '…', ...props }, ref) => (
    <span
      ref={ref}
      className={cn('flex h-9 w-9 items-center justify-center text-sm text-muted-foreground', className)}
      {...props}
    >
      {children}
    </span>
  )
)
PaginationEllipsis.displayName = 'PaginationEllipsis'