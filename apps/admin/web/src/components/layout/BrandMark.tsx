
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
import { Link } from 'react-router'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/lib/utils'

interface BrandMarkProps { className?: string; compact?: boolean; onHero?: boolean }
/** Canonical compact/full artwork, synchronized with the Client public assets. */
export function BrandMark({ className, compact = true, onHero = false }: BrandMarkProps) {
  return <span aria-hidden="true" className={cn('tg-brand-logo', compact ? 'tg-brand-icon' : 'tg-brand-wordmark', onHero && 'tg-brand-on-dark', className)} />
}
interface BrandLockupProps { compact?: boolean; onHero?: boolean; className?: string; onClick?: () => void }
export function BrandLockup({ compact = false, onHero = false, className, onClick }: BrandLockupProps) {
  const { text: adminText } = useAdminTextLocale()

  return <Link to={ROUTES.root} onClick={onClick} aria-label={adminText("Tabibi Go Console — go to Home")}
    className={cn('inline-flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2', className)}>
    <BrandMark compact={compact} onHero={onHero} />
  </Link>
}
