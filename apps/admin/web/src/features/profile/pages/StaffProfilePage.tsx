
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/profile/pages/StaffProfilePage.tsx
 * ------------------------------------------------------------------
 * Unified self-profile for the authenticated Admin Console Staff account.
 *
 * One implementation serves every role — Owner, Super Admin and Admin. The
 * information is identical; only the role identity changes, driven by the shared
 * role tokens (Owner = GOLD · Super Admin = VIOLET · Admin = BLUE) through
 * `@/lib/roleIdentity`, so every role gets the same premium treatment.
 *
 * Provider professional profiles are separate and remain Provider-Portal-owned:
 * this page reads only the authenticated Staff record from `useAuth()`.
 *
 * Presentational only — there is no self-service editing here because Staff
 * accounts are managed by console administration, not by the account holder.
 */

import type { ReactNode } from 'react';
import { Mail, ShieldCheck, UserRound } from 'lucide-react';
import { Navigate } from 'react-router';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RoleBadge } from '@/features/dashboard/components/RoleBadge';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime, getInitials } from '@/lib/format';
import {
  getRoleAccentClasses,
  getRoleAvatarClasses,
  getRoleHeroClasses,
  getRoleRuleClasses,
} from '@/lib/roleIdentity';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/routes/paths';
import { PERMISSION_LABELS, ROLE_LABELS } from '@/types/enums';

function permissionLabel(permission: string): string {
  return PERMISSION_LABELS[permission as keyof typeof PERMISSION_LABELS] ?? permission;
}

/** One labelled row of the account / security detail lists. */
function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1.5 min-w-0 text-sm">{children}</dd>
    </div>
  );
}

export function StaffProfilePage() {
  const { text: adminText } = useAdminTextLocale()

  const { user } = useAuth();

  if (!user) return <Navigate to={ROUTES.login} replace />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={adminText("Staff Profile")}
        icon={UserRound}
        description={adminText("Your account, role identity and sign-in protection.")}
      />

      {/* Staff-vs-Provider distinction (unchanged meaning, cleaner presentation). */}
      <Alert variant="default" icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}>
        <AlertDescription className="leading-relaxed">{adminText("This profile belongs to your")}{' '}
          <span className="font-medium text-foreground">{adminText("Staff account")}</span>{adminText(". Provider professional profiles are managed separately by providers through the Provider Portal.")}</AlertDescription>
      </Alert>

      {/* ── Identity hero (role-tinted) ───────────────────────────────── */}
      <Card className={cn('overflow-hidden', getRoleHeroClasses(user.role))}>
        <div aria-hidden="true" className={cn('h-1.5 w-full', getRoleRuleClasses(user.role))} />
        <CardContent className="p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <span
              aria-hidden="true"
              className={cn(
                'grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-2xl font-semibold',
                getRoleAvatarClasses(user.role),
              )}
            >
              {getInitials(user.name)}
            </span>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 className="break-words text-2xl font-bold tracking-tight">{user.name}</h2>
                <RoleBadge role={user.role} />
              </div>
              <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="break-all">{user.email}</span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Details + security ────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle level={3} className="flex items-center gap-2 text-base">
              <UserRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Account details")}</CardTitle>
            <CardDescription>{adminText("Identity and account metadata from the Staff record.")}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <DetailRow label={adminText("Staff ID")}>
                <span className="break-all font-mono text-xs">{user.id}</span>
              </DetailRow>
              <DetailRow label={adminText("Role")}>
                <span className={cn('font-medium', getRoleAccentClasses(user.role))}>
                  {adminText(ROLE_LABELS[user.role])}
                </span>
              </DetailRow>
              <DetailRow label={adminText("Status")}>
                <Badge variant={user.status === 'active' ? 'success' : 'outline'}>
                  {user.status === 'active' ? adminText("Active") : adminText("Inactive")}
                </Badge>
              </DetailRow>
              <DetailRow label={adminText("Last sign-in")}>
                <span className="tabular-nums">
                  {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : adminText("First sign-in pending")}
                </span>
              </DetailRow>
              <DetailRow label={adminText("Account created")}>
                <span className="tabular-nums">{formatDateTime(user.createdAt)}</span>
              </DetailRow>
              <DetailRow label={adminText("Last updated")}>
                <span className="tabular-nums">{formatDateTime(user.updatedAt)}</span>
              </DetailRow>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle level={3} className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Access and security")}</CardTitle>
            <CardDescription>{adminText("Sign-in protection and module access for this account.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{adminText("Two-factor authentication")}</h3>
              <Badge variant={user.mfaEnabled ? 'success' : 'warning'} className="mt-2">
                {user.mfaEnabled ? adminText("Enabled") : adminText("Not enabled")}
              </Badge>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{adminText("Module permissions")}</h3>
              {user.permissions.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {user.permissions.map((permission) => (
                    <Badge key={permission} variant="secondary">
                      {adminText(permissionLabel(permission))}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">{adminText("No module permissions assigned.")}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
