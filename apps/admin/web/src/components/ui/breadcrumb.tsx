
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/ui/breadcrumb.tsx
 * ------------------------------------------------------------------
 * Breadcrumb navigation using Radix UI.
 */

import * as React from 'react'
import { cn } from '@/lib/utils'
import { MoreHorizontal } from 'lucide-react'

const Breadcrumb = React.forwardRef<
  HTMLElement,
  React.ComponentPropsWithoutRef<'nav'>
>(({ className, ...props }, ref) => {
  const {text:adminText}=useAdminTextLocale()
  return (
  <nav
    ref={ref}
    aria-label={adminText("breadcrumb")}
    className={cn('mb-6 flex items-center space-x-1 text-sm', className)}
    {...props}
  />
)})
Breadcrumb.displayName = 'Breadcrumb'

const BreadcrumbList = React.forwardRef<
  HTMLOListElement,
  React.ComponentPropsWithoutRef<'ol'>
>(({ className, ...props }, ref) => (
  <ol
    ref={ref}
    className={cn(
      'flex flex-col items-center justify-center md:flex-row md:flex-wrap',
      className,
    )}
    {...props}
  />
))
BreadcrumbList.displayName = 'BreadcrumbList'

const BreadcrumbItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentPropsWithoutRef<'li'>
>(({ className, ...props }, ref) => (
  <li ref={ref} className={cn('flex items-center text-sm', className)} {...props} />
))
BreadcrumbItem.displayName = 'BreadcrumbItem'

const BreadcrumbLink = React.forwardRef<
  HTMLAnchorElement,
  React.ComponentPropsWithoutRef<'a'> & { active?: boolean }
>(({ className, active, ...props }, ref) => (
  <a
    ref={ref}
    aria-current={active ? 'page' : undefined}
    className={cn(
      'hover:text-foreground transition-colors',
      active && 'text-foreground font-medium',
      className,
    )}
    {...props}
  />
))
BreadcrumbLink.displayName = 'BreadcrumbLink'

const BreadcrumbSeparator = React.forwardRef<
  HTMLSpanElement,
  React.ComponentPropsWithoutRef<'span'>
>(({ className, ...props }, ref) => (
  <span
    ref={ref}
    className={cn('mx-1 text-muted-foreground', className)}
    {...props}
  >
    {' / '}
  </span>
))
BreadcrumbSeparator.displayName = 'BreadcrumbSeparator'

const BreadcrumbEllipsis = React.forwardRef<
  HTMLSpanElement,
  React.ComponentPropsWithoutRef<'span'>
>(({ className, ...props }, ref) => { const { text: adminText } = useAdminTextLocale(); return ((
  <span
    ref={ref}
    className={cn('flex items-center gap-1 text-muted-foreground', className)}
    {...props}
  >
    <MoreHorizontal className="h-4 w-4" />
    <span className="sr-only">{adminText("More")}</span>
  </span>
)); })
BreadcrumbEllipsis.displayName = 'BreadcrumbEllipsis'

type BreadcrumbComponentProps = {
  items: Array<{
    label: string
    href?: string
    active?: boolean
  }>
} & Omit<React.ComponentPropsWithoutRef<'nav'>, 'children'>

const BreadcrumbComponent = React.forwardRef<HTMLDivElement, BreadcrumbComponentProps>(
  ({ items, className, ...props }, ref) => (
    <Breadcrumb ref={ref} className={cn(className, 'mb-6')} {...props}>
      <BreadcrumbList>
        {items.map((item, i) => (
          <React.Fragment key={i}>
            <BreadcrumbItem>
              {item.href ? (
                <BreadcrumbLink href={item.href} active={item.active}>
                  {item.label}
                </BreadcrumbLink>
              ) : (
                <span aria-current="page">{item.label}</span>
              )}
            </BreadcrumbItem>
            {i < items.length - 1 && <BreadcrumbSeparator />}
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  ),
)
BreadcrumbComponent.displayName = 'BreadcrumbComponent'

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
  BreadcrumbComponent,
}