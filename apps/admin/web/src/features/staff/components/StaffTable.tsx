import { formatDateTime } from '@/lib/format'
/**
 * src/features/staff/components/StaffTable.tsx
 * ------------------------------------------------------------------
 * Data table for staff management with filters, sorting, and actions.
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState, Fragment } from 'react';
import { Search, ChevronDown, UserPlus, Shield, ShieldCheck, RotateCcw, UserX, UserCheck, CheckCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { PermissionPicker } from './PermissionPicker';

import type { Staff, StaffRole, StaffStatus, StaffListParams, StaffPermissions } from '../types';
import {
  getRoleBadgeClass,
  getStatusBadgeClass,
  PERMISSION_LABELS,
  STAFF_STATUS_FILTERS,
  getAvailableRoles,
  canCreateStaff,
  getGrantablePermissions,
  DEFAULT_PERMISSIONS,
} from '../hooks/useStaff';
import { useStaffActions } from '../hooks/useStaff';

// Type for form state
interface StaffFormState {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  role: StaffRole;
  permissions: StaffPermissions;
}

/**
 * Compact permissions summary — one pill with a count; the full list is
 * revealed in a popover so the table stays clean without hiding information.
 */
function PermissionsSummary({ permissions }: { permissions: StaffPermissions }) {
  const { text: adminText } = useAdminTextLocale()

  if (permissions.length === 0) {
    return <span className="text-xs text-muted-foreground">{adminText("No permissions")}</span>;
  }

  const label = permissions.length === 1 ? 'Permission' : 'Permissions';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={adminText("View {p0} assigned {p1}", {p0: String(permissions.length), p1: adminText(label.toLowerCase())})}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span className="tabular-nums">{permissions.length}</span>
          <span>{adminText(label)}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{adminText("Granted Access")}</p>
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {permissions.length}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {permissions.map((perm) => (
            <Badge key={perm} variant="secondary" className="text-xs font-normal">
              {adminText(PERMISSION_LABELS[perm] ?? perm)}
            </Badge>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface StaffTableProps {
  staff: Staff[];
  currentPage: number;
  total: number;
  onPageChange: (page: number) => void;
  onFilterChange: (filters: StaffListParams) => void;
  initialFilters: StaffListParams;
  isLoading?: boolean;
  currentUserRole: StaffRole;
  currentUserPermissions: StaffPermissions;
}

const ITEMS_PER_PAGE = 20;

export function StaffTable({
  staff,
  currentPage,
  total,
  onPageChange,
  onFilterChange,
  initialFilters,
  isLoading,
  currentUserRole,
  currentUserPermissions,
}: StaffTableProps) {
  const { text: adminText, t } = useAdminTextLocale()

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StaffStatus | 'all'>(initialFilters.status || 'all');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editType, setEditType] = useState<'permissions' | 'role'>('permissions');
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'deactivate' | 'reactivate' | 'resetMfa' | 'delete'>('deactivate');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Form state for create/edit
  const [formData, setFormData] = useState<StaffFormState>({
    name: '',
    email: '',
    password: '',
    passwordConfirm: '',
    role: 'admin' as StaffRole,
    permissions: [...DEFAULT_PERMISSIONS],
  });

  const { create, updatePermissions, updateRole, deactivate, reactivate, resetMfa } = useStaffActions();
  const availableRoles = getAvailableRoles(currentUserRole);
  const mayCreate = canCreateStaff(currentUserRole, currentUserPermissions);
  const grantablePermissions = getGrantablePermissions(currentUserPermissions, currentUserRole, formData.role);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!mayCreate) { setCreateError(t("Owner authorization is required to create admin accounts", "يلزم تفويض المالك لإنشاء حسابات الأدمن")); return; }
    try {
      await create({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        passwordConfirm: formData.passwordConfirm,
        role: formData.role,
        permissions: formData.permissions,
        currentPassword,
      }).unwrap();
      setCreateDialogOpen(false);
      resetForm();
      setCurrentPassword('');
    } catch (error) {
      const message = (error as { data?: { message?: string } })?.data?.message;
      setCreateError(message ? adminText(message) : t('Failed to create staff member. Please try again.', 'تعذر إنشاء حساب الموظف. حاول مرة أخرى.'));
    }
  };

  const handleEditPermissions = async () => {
    if (!selectedStaff) return;
    try {
      await updatePermissions({
        id: selectedStaff.id,
        data: { permissions: formData.permissions, currentPassword },
      }).unwrap();
      setEditDialogOpen(false);
      resetForm();
      setCurrentPassword('');
    } catch (error) {
      setEditError((error as {data?:{message?:string}})?.data?.message ?? t('Unable to update permissions.','تعذر تعديل الصلاحيات.'));
    }
  };

  const handleEditRole = async () => {
    if (!selectedStaff) return;
    try {
      await updateRole({
        id: selectedStaff.id,
        data: { role: formData.role, currentPassword },
      }).unwrap();
      setEditDialogOpen(false);
      resetForm();
      setCurrentPassword('');
    } catch (error) {
      setEditError((error as {data?:{message?:string}})?.data?.message ?? t('Unable to update role.','تعذر تعديل الدور.'));
    }
  };

  const handleConfirmAction = async () => {
    if (!selectedStaff) return;

    try {
      switch (confirmAction) {
        case 'deactivate':
          await deactivate({ id: selectedStaff.id, data: { currentPassword } });
          break;
        case 'reactivate':
          await reactivate({ id: selectedStaff.id, data: { currentPassword } });
          break;
        case 'resetMfa':
          await resetMfa({ id: selectedStaff.id, data: { currentPassword } });
          break;
      }
      setConfirmDialogOpen(false);
      setCurrentPassword('');
      setSelectedStaff(null);
    } catch (error) {
      console.error(`Failed to ${confirmAction}:`, error);
    }
  };

  const handleActionClick = (action: 'deactivate' | 'reactivate' | 'resetMfa', member: Staff) => {
    setSelectedStaff(member);
    setConfirmAction(action);
    setConfirmMessage(
      action === 'deactivate'
        ? adminText("Are you sure you want to deactivate {p0}? They will lose access to the admin console.", {p0: String(member.name)})
        : action === 'reactivate'
        ? adminText("Are you sure you want to reactivate {p0}?", {p0: String(member.name)})
        : adminText("Are you sure you want to reset MFA for {p0}? This will disable their two-factor authentication and end all sessions.", {p0: String(member.name)})
    );
    setConfirmDialogOpen(true);
  };

  const openCreateDialog = () => {
    if (!mayCreate) return;
    resetForm();
    setCreateError(null);
    setCurrentPassword('');
    setFormData({
      name: '',
      email: '',
      password: '',
      passwordConfirm: '',
      role: 'admin' as StaffRole,
      permissions: [...DEFAULT_PERMISSIONS],
    });
    setCreateDialogOpen(true);
  };

  const openEditDialog = (member: Staff, type: 'permissions' | 'role') => {
    setSelectedStaff(member);
    setEditType(type);
    setEditError(null);
    setCurrentPassword('');
    setFormData({
      name: member.name,
      email: member.email,
      password: '',
      passwordConfirm: '',
      role: member.role,
      permissions: [...member.permissions],
    });
    setEditDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      passwordConfirm: '',
      role: 'admin',
      permissions: [...DEFAULT_PERMISSIONS],
    });
    setSelectedStaff(null);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onFilterChange({ ...initialFilters, q: searchQuery, page: 1 });
  };

  const handleStatusChange = (value: StaffStatus | 'all') => {
    setStatusFilter(value);
    onFilterChange({ ...initialFilters, status: value === 'all' ? undefined : value, page: 1 });
  };

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="space-y-4">
            <div className="flex gap-4">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-10 w-48" />
            </div>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-12 w-12 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-6 w-20" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Fragment>
      <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-lg">{adminText("Staff Members")}</CardTitle>
        <CardDescription>{adminText("Manage admin staff accounts")}</CardDescription>
        {mayCreate && (
          <Button onClick={openCreateDialog}>
            <UserPlus className="mr-2 h-4 w-4" />{adminText("Add Staff")}</Button>
        )}
      </CardHeader>
      <CardContent>
        {currentUserRole === 'super-admin' && !mayCreate && <p role="status" className="mb-4 flex items-center gap-2 rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground"><Shield className="h-4 w-4 shrink-0" />{t('Creating Admin accounts requires explicit authorization from the Owner. Existing staff management permissions remain unchanged.','إنشاء حسابات الأدمن يحتاج تفويضًا صريحًا من المالك. صلاحيات إدارة الموظفين الحاليين لم تتغير.')}</p>}
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <form onSubmit={handleSearch} className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={adminText("Search by name, email...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                aria-label={adminText("Search staff")}
              />
            </div>
          </form>
          <Select value={statusFilter} onValueChange={handleStatusChange}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder={adminText("All Statuses")} />
            </SelectTrigger>
            <SelectContent>
              {STAFF_STATUS_FILTERS.map((filter) => (
                <SelectItem key={filter.value} value={filter.value}>
                  {adminText(filter.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="rounded-md border overflow-x-auto">
          <table className="w-full caption-bottom text-sm" role="table">
            <thead className="[&_tr]:border-b">
              <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">{adminText("Staff Member")}</th>
                <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">{adminText("Role")}</th>
                <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">{adminText("Status")}</th>
                <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">{adminText("Permissions")}</th>
                <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">{adminText("MFA")}</th>
                <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">{adminText("Last Login")}</th>
                <th className="h-10 px-3 text-right align-middle font-medium text-muted-foreground">{adminText("Actions")}</th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child]:border-0">
              {staff.length === 0 ? (
                <tr>
                  <td colSpan={7} className="h-24 text-center text-muted-foreground">{adminText("No staff members found")}</td>
                </tr>
              ) : (
                staff.map((member) => (
                  <tr key={member.id} className="border-b transition-colors hover:bg-muted/50">
                    <td className="p-3">
                      <div className="min-w-0 max-w-[220px]">
                        <p className="truncate font-medium text-foreground">{member.name}</p>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <p className="truncate text-xs text-muted-foreground" tabIndex={0}>
                              {member.email}
                            </p>
                          </TooltipTrigger>
                          <TooltipContent>{member.email}</TooltipContent>
                        </Tooltip>
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge className={getRoleBadgeClass(member.role)}>
                        {adminText(member.role.replace('-', ' '))}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge className={getStatusBadgeClass(member.status)}>
                        {adminText(member.status)}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <PermissionsSummary permissions={member.permissions} />
                    </td>
                    <td className="p-3">
                      <Badge variant={member.mfaEnabled ? 'default' : 'secondary'}>
                        {member.mfaEnabled ? <CheckCircle className="mr-1 h-3 w-3" /> : <Shield className="mr-1 h-3 w-3" />}
                        {member.mfaEnabled ? adminText("Enabled") : adminText("Disabled")}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap p-3 text-muted-foreground">
                      {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : adminText("Never")}
                    </td>
                    <td className="p-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0" aria-label={adminText("More actions")}>
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuLabel>{member.name}</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => openEditDialog(member, 'permissions')}>
                            <Shield className="mr-2 h-4 w-4" />{adminText("Edit Permissions")}</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(member, 'role')}>
                            <UserPlus className="mr-2 h-4 w-4" />{adminText("Change Role")}</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleActionClick('resetMfa', member)}>
                            <RotateCcw className="mr-2 h-4 w-4" />{adminText("Reset MFA")}</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {member.status === 'active' ? (
                            <DropdownMenuItem onClick={() => handleActionClick('deactivate', member)} className="text-red-600 focus:text-red-600">
                              <UserX className="mr-2 h-4 w-4" />{adminText("Deactivate")}</DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => handleActionClick('reactivate', member)} className="text-green-600 focus:text-green-600">
                              <UserCheck className="mr-2 h-4 w-4" />{adminText("Reactivate")}</DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-muted-foreground">{adminText("Page") + " "}{currentPage}{" " + adminText("of") + " "}{totalPages} ({total}{" " + adminText("total)")}</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage === 1}
              >{adminText("Previous")}</Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
              >{adminText("Next")}</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>

      {/* Create Staff Dialog */}
      <Dialog open={mayCreate && createDialogOpen} onOpenChange={open => { setCreateDialogOpen(mayCreate && open); if (!open) { resetForm(); setCurrentPassword(''); setCreateError(null); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{adminText("Add New Staff Member")}</DialogTitle>
            <DialogDescription>{adminText("Create a new admin staff account")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} autoComplete="off">
            <div className="py-4 space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="staff-name">{adminText("Name")}</Label>
                  <Input
                    id="staff-name"
                    name="staff-name"
                    autoComplete="off"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-email">{adminText("Email")}</Label>
                  <Input
                    id="staff-email"
                    name="staff-email"
                    type="email"
                    autoComplete="off"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="staff-password">{adminText("Password")}</Label>
                  <Input
                    id="staff-password"
                    name="staff-password"
                    type="password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
                    minLength={10}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="staff-password-confirm">{adminText("Confirm Password")}</Label>
                  <Input
                    id="staff-password-confirm"
                    name="staff-password-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={formData.passwordConfirm}
                    onChange={(e) => setFormData({ ...formData, passwordConfirm: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">{adminText("Role")}</Label>
                <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value as StaffRole, permissions: (formData.permissions ?? []).filter(p => p !== 'staff_create_admin' || value === 'super-admin') })}>
                  <SelectTrigger>
                    <SelectValue placeholder={adminText("Select role")} />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRoles.map((role) => (
                      <SelectItem key={role} value={role}>
                        {adminText(role.replace('-', ' '))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{adminText("Permissions")}</Label>
                <PermissionPicker value={formData.permissions ?? []} grantable={grantablePermissions} onChange={permissions => setFormData(prev => ({ ...prev, permissions }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-create-current-password">{adminText("Your Current Password (required)")}</Label>
                <Input
                  id="staff-create-current-password"
                  name="staff-create-current-password"
                  type="password"
                  autoComplete="off"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder={adminText("Enter your password to confirm")}
                />
              </div>
              {createError && (
                <p role="alert" className="text-sm text-destructive">
                  {createError}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>{adminText("Cancel")}</Button>
              <Button type="submit" disabled={!mayCreate || formData.password !== formData.passwordConfirm}>{adminText("Create Staff")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Permissions/Role Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editType === 'permissions' ? adminText("Edit Permissions") : adminText("Change Role")}</DialogTitle>
            <DialogDescription>
              {selectedStaff
                ? editType === 'permissions'
                  ? adminText("Update permissions for {p0}", {p0: String(selectedStaff.name)})
                  : adminText("Change role for {p0}", {p0: String(selectedStaff.name)})
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4 max-h-[60vh] overflow-y-auto">
            {editType === 'permissions' && (
              <>
                <div className="space-y-2">
                  <Label>{adminText("Permissions")}</Label>
                  <PermissionPicker value={formData.permissions ?? []} grantable={grantablePermissions} onChange={permissions => setFormData(prev => ({ ...prev, permissions }))} />
                </div>
              </>
            )}
            {editError && <p role="alert" className="text-sm text-destructive">{adminText(editError)}</p>}
            {editType === 'role' && selectedStaff?.permissions.includes('staff_create_admin') && <p className="rounded-lg border p-3 text-sm text-muted-foreground">{t('Revoke Create admin accounts before changing this Super Admin to Admin.','اسحب صلاحية إنشاء حسابات الأدمن قبل تغيير الدور إلى أدمن.')}</p>}
            {editType === 'role' && (
              <div className="space-y-2">
                <Label htmlFor="role">{adminText("Role")}</Label>
                <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value as StaffRole })}>
                  <SelectTrigger>
                    <SelectValue placeholder={adminText("Select role")} />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRoles.map((role) => (
                      <SelectItem key={role} value={role}>
                        {adminText(role.replace('-', ' '))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="staff-edit-current-password">{adminText("Your Current Password (required)")}</Label>
              <Input
                id="staff-edit-current-password"
                name="staff-edit-current-password"
                type="password"
                autoComplete="off"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder={adminText("Enter your password to confirm")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>{adminText("Cancel")}</Button>
            <Button
              type="button"
              disabled={!currentPassword || (editType === 'role' && formData.role !== 'super-admin' && !!selectedStaff?.permissions.includes('staff_create_admin'))}
              onClick={editType === 'permissions' ? handleEditPermissions : handleEditRole}
            >{adminText("Save Changes")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Action Dialog */}
      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{adminText("Confirm Action")}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>{confirmMessage}</p>
            <div className="mt-4 space-y-2">
              <Label htmlFor="staff-confirm-current-password">{adminText("Your Current Password (required)")}</Label>
              <Input
                id="staff-confirm-current-password"
                name="staff-confirm-current-password"
                type="password"
                autoComplete="off"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder={adminText("Enter your password to confirm")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialogOpen(false)}>{adminText("Cancel")}</Button>
            <Button variant="destructive" onClick={handleConfirmAction} disabled={!currentPassword}>{adminText("Confirm")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Fragment>
  );
}