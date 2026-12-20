import { Users, Bell, CalendarCheck2, FileText, LayoutDashboard, MessageSquare, UserRound } from 'lucide-react';
import { PATIENT_ROUTES } from '../../constants/routes';

/**
 * Sidebar and bottom-bar destinations. `badge: 'unread'` shows a dot while there are unread notifications.
 * Only the dashboard exists so far; the other screens are built next (until then they show the 404 page).
 */
export const PATIENT_NAV = Object.freeze([
  { key: 'dashboard', href: PATIENT_ROUTES.dashboard, icon: LayoutDashboard, exact: true },
  ...(process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true' ? [{ key:'community',href:'/community',icon:MessageSquare }] : []),
  { key: 'requests', href: PATIENT_ROUTES.requests, icon: FileText },
  { key: 'bookings', href: PATIENT_ROUTES.bookings, icon: CalendarCheck2 },
  { key: 'messages', href: PATIENT_ROUTES.messages, icon: MessageSquare, badge: 'messages' },
  { key: 'notifications', href: PATIENT_ROUTES.notifications, icon: Bell, badge: 'unread' },
  { key: 'following', href: PATIENT_ROUTES.following, icon: Users },
  { key: 'profile', href: PATIENT_ROUTES.profile, icon: UserRound },
]);

export function isActivePath(pathname, { href, exact }) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
