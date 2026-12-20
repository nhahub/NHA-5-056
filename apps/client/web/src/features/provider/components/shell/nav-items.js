import { Wallet, CalendarCheck2, CalendarDays, FileText, House, Inbox, ListChecks, MapPinned, MessageSquare, Stethoscope, UserRound } from 'lucide-react';
import { PROVIDER_ROUTES } from '../../constants/routes';

/**
 * Sidebar and bottom-bar destinations. `when` hides an item until it is useful:
 *   setup    → only while the account isn't approved yet
 *   approved → only once it is
 */
export const MAIN_NAV = Object.freeze([
  { key: 'home', href: PROVIDER_ROUTES.home, icon: House, exact: true },
  ...(process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true' ? [{ key:'community',href:'/community',icon:MessageSquare }] : []),
  { key: 'setup', href: PROVIDER_ROUTES.setup, icon: ListChecks, when: 'setup' },
  { key: 'requests', href: PROVIDER_ROUTES.requests, icon: Inbox, badge: 'pending' },
  { key: 'messages', href: PROVIDER_ROUTES.messages, icon: MessageSquare, badge: 'messages' },
  { key: 'schedule', href: PROVIDER_ROUTES.schedule, icon: CalendarDays },
  { key: 'visits', href: PROVIDER_ROUTES.visits, icon: CalendarCheck2 },
  { key: 'services', href: PROVIDER_ROUTES.services, icon: Stethoscope },
  { key: 'applications', href: PROVIDER_ROUTES.applications, icon: FileText },
  { key: 'assessments', href: PROVIDER_ROUTES.assessments, icon: ListChecks },
]);

export const ACCOUNT_NAV = Object.freeze([
  { key: 'profile', href: PROVIDER_ROUTES.profile, icon: UserRound },
  { key: 'reports', href: '/provider/reports', icon: FileText },
  { key: 'wallet', href: '/provider/wallet', icon: Wallet },
  { key: 'reviews', href: '/provider/reviews', icon: ListChecks },
  { key: 'availability', href: PROVIDER_ROUTES.availability, icon: MapPinned },
  { key: 'documents', href: PROVIDER_ROUTES.documents, icon: FileText },
]);

/** Phones: five thumb-reachable tabs. Documents and availability live on the profile page. */
export const BOTTOM_NAV = Object.freeze([
  { key: 'home', href: PROVIDER_ROUTES.home, icon: House, exact: true },
  { key: 'requests', href: PROVIDER_ROUTES.requests, icon: Inbox, badge: 'pending' },
  { key: 'visits', href: PROVIDER_ROUTES.visits, icon: CalendarCheck2 },
  { key: 'services', href: PROVIDER_ROUTES.services, icon: Stethoscope },
  { key: 'profile', href: PROVIDER_ROUTES.profile, icon: UserRound },
]);

export function isActivePath(pathname, { href, exact }) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
