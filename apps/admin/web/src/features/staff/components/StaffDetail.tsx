import { formatDateTime } from '@/lib/format'
/**
 * src/features/staff/components/StaffDetail.tsx
 * ------------------------------------------------------------------
 * Detailed view for a staff member with permissions and audit info.
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { Shield, UserPlus, UserX, UserCheck, RotateCcw, Check } from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PermissionPicker } from './PermissionPicker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import type { Staff, StaffRole, StaffPermissions } from '../types';
import {
  getRoleBadgeClass,
  getStatusBadgeClass,
  PERMISSION_LABELS,
  STAFF_PERMISSIONS,
  getAvailableRoles,
  getGrantablePermissions,
} from '../hooks/useStaff';
import { useStaffActions } from '../hooks/useStaff';

interface StaffDetailProps {
  staff: Staff | undefined;
  currentUserRole: StaffRole;
  currentUserPermissions: StaffPermissions;
  onClose: () => void;
  onRefresh: () => void;
}

export function StaffDetail({
  staff,
  currentUserRole,
  currentUserPermissions,
  onClose,
  onRefresh,
}: StaffDetailProps) {
  const { text: adminText, t } = useAdminTextLocale()

  const [activeTab, setActiveTab] = useState('overview');
  const [editPermissionsOpen, setEditPermissionsOpen] = useState(false);
  const [editRoleOpen, setEditRoleOpen] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'deactivate' | 'reactivate' | 'resetMfa' | 'delete'>('deactivate');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    permissions: [] as StaffPermissions,
    role: 'admin' as StaffRole,
  });

  const { updatePermissions, updateRole, deactivate, reactivate, resetMfa } = useStaffActions();
  const availableRoles = getAvailableRoles(currentUserRole);
  const grantablePermissions = getGrantablePermissions(currentUserPermissions, currentUserRole, formData.role);

  const handleEditPermissions = async () => {
    if (!staff) return;
    try {
      await updatePermissions({
        id: staff.id,
        data: { permissions: formData.permissions, currentPassword },
      }).unwrap();
      setEditPermissionsOpen(false);
      setCurrentPassword('');
      onRefresh();
    } catch (error) {
      setEditError((error as {data?:{message?:string}})?.data?.message ?? t('Unable to update permissions.','تعذر تعديل الصلاحيات.'));
    }
  };

  const handleEditRole = async () => {
    if (!staff) return;
    try {
      await updateRole({
        id: staff.id,
        data: { role: formData.role, currentPassword },
      }).unwrap();
      setEditRoleOpen(false);
      setCurrentPassword('');
      onRefresh();
    } catch (error) {
      setEditError((error as {data?:{message?:string}})?.data?.message ?? t('Unable to update role.','تعذر تعديل الدور.'));
    }
  };

  const handleConfirmAction = async () => {
    if (!staff) return;

    try {
      switch (confirmAction) {
        case 'deactivate':
          await deactivate({ id: staff.id, data: { currentPassword } });
          break;
        case 'reactivate':
          await reactivate({ id: staff.id, data: { currentPassword } });
          break;
        case 'resetMfa':
          await resetMfa({ id: staff.id, data: { currentPassword } });
          break;
      }
      setConfirmDialogOpen(false);
      setCurrentPassword('');
      onRefresh();
      onClose();
    } catch (error) {
      console.error(`Failed to ${confirmAction}:`, error);
    }
  };

  const handleActionClick = (action: 'deactivate' | 'reactivate' | 'resetMfa') => {
    if (!staff) return;
    setConfirmAction(action);
    setConfirmMessage(
      action === 'deactivate'
        ? adminText("Are you sure you want to deactivate {p0}? They will lose access to the admin console.", {p0: String(staff.name)})
        : action === 'reactivate'
        ? adminText("Are you sure you want to reactivate {p0}?", {p0: String(staff.name)})
        : adminText("Are you sure you want to reset MFA for {p0}? This will disable their two-factor authentication and end all sessions.", {p0: String(staff.name)})
    );
    setConfirmDialogOpen(true);
  };

  const openEditPermissions = () => {
    if (!staff) return;
    setFormData({
      permissions: [...staff.permissions],
      role: staff.role,
    });
    setEditError(null);
    setCurrentPassword('');
    setEditPermissionsOpen(true);
  };

  const openEditRole = () => {
    if (!staff) return;
    setFormData({
      permissions: [...staff.permissions],
      role: staff.role,
    });
    setEditError(null);
    setCurrentPassword('');
    setEditRoleOpen(true);
  };

  if (!staff) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">{adminText("Loading...")}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{staff.name}</h2>
          <p className="text-muted-foreground">{staff.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className={getRoleBadgeClass(staff.role)}>
            {staff.role.replace('-', ' ')}
          </Badge>
          <Badge className={getStatusBadgeClass(staff.status)}>
            {adminText(staff.status)}
          </Badge>
        </div>
      </div>

      <Separator />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="overview">{adminText("Overview")}</TabsTrigger>
          <TabsTrigger value="permissions">{adminText("Permissions")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Role")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Badge className={getRoleBadgeClass(staff.role)}>{staff.role.replace('-', ' ')}</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Status")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Badge className={getStatusBadgeClass(staff.status)}>{adminText(staff.status)}</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("MFA")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Badge variant={staff.mfaEnabled ? 'default' : 'secondary'}>
                  {staff.mfaEnabled ? adminText("Enabled") : adminText("Disabled")}
                </Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Last Login")}</CardTitle>
              </CardHeader>
              <CardContent>
                {staff.lastLoginAt ? formatDateTime(staff.lastLoginAt) : adminText("Never")}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{adminText("Account Details")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-sm text-muted-foreground">{adminText("Email")}</Label>
                  <p>{staff.email}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-sm text-muted-foreground">{adminText("Created")}</Label>
                  <p>{formatDateTime(staff.createdAt)}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-sm text-muted-foreground">{adminText("Last Updated")}</Label>
                  <p>{formatDateTime(staff.updatedAt)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{adminText("Permissions")}</CardTitle>
              {availableRoles.length > 0 && (
                <Button variant="outline" size="sm" onClick={openEditPermissions}>{adminText("Edit Permissions")}</Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {STAFF_PERMISSIONS.filter(perm => perm !== 'staff_create_admin' || staff.role === 'super-admin').map((perm) => {
                  const granted = staff.permissions.includes(perm);
                  return (
                    <div
                      key={perm}
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        granted
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                          : 'bg-muted/30'
                      }`}
                    >
                      <div className={`h-5 w-5 rounded border-2 flex items-center justify-center ${
                        granted
                          ? 'bg-green-500 border-green-500'
                          : 'border-muted-foreground/30'
                      }`}>
                        {granted && <Check className="h-3 w-3 text-white" />}
                      </div>
                      <span className="font-medium">{adminText(PERMISSION_LABELS[perm])}</span>
                      {granted && (
                        <Badge variant="secondary" className="ml-auto text-xs">{adminText("Granted")}</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
              {staff.permissions.length === 0 && (
                <p className="text-center text-muted-foreground py-8">{adminText("No permissions granted")}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Actions Dropdown */}
      <div className="flex justify-end pt-4 border-t">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">{adminText("Actions")}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>{staff.name}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={openEditPermissions}>
              <Shield className="mr-2 h-4 w-4" />{adminText("Edit Permissions")}</DropdownMenuItem>
            <DropdownMenuItem onClick={openEditRole}>
              <UserPlus className="mr-2 h-4 w-4" />{adminText("Change Role")}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleActionClick('resetMfa')}>
              <RotateCcw className="mr-2 h-4 w-4" />{adminText("Reset MFA")}</DropdownMenuItem>
            <DropdownMenuSeparator />
            {staff.status === 'active' ? (
              <DropdownMenuItem onClick={() => handleActionClick('deactivate')} className="text-red-600 focus:text-red-600">
                <UserX className="mr-2 h-4 w-4" />{adminText("Deactivate")}</DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => handleActionClick('reactivate')} className="text-green-600 focus:text-green-600">
                <UserCheck className="mr-2 h-4 w-4" />{adminText("Reactivate")}</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Edit Permissions Dialog */}
      <Dialog open={editPermissionsOpen} onOpenChange={setEditPermissionsOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{adminText("Edit Permissions")}</DialogTitle>
            <DialogDescription>{adminText("Update permissions for") + " "}{staff.name}</DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4 max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              <Label>{adminText("Permissions")}</Label>
              <PermissionPicker value={formData.permissions ?? []} grantable={grantablePermissions} onChange={permissions => setFormData(prev => ({ ...prev, permissions }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="staff-permissions-current-password">{adminText("Your Current Password (required)")}</Label>
              <Input
                id="staff-permissions-current-password"
                name="staff-permissions-current-password"
                type="password"
                autoComplete="off"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder={adminText("Enter your password to confirm")}
              />
            </div>
          </div>
          {editError && <p role="alert" className="text-sm text-destructive">{adminText(editError)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditPermissionsOpen(false)}>{adminText("Cancel")}</Button>
            <Button type="button" disabled={!currentPassword} onClick={handleEditPermissions}>{adminText("Save Changes")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Role Dialog */}
      <Dialog open={editRoleOpen} onOpenChange={setEditRoleOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{adminText("Change Role")}</DialogTitle>
            <DialogDescription>{adminText("Change role for") + " "}{staff.name}</DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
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
            <div className="space-y-2">
              <Label htmlFor="staff-role-current-password">{adminText("Your Current Password (required)")}</Label>
              <Input
                id="staff-role-current-password"
                name="staff-role-current-password"
                type="password"
                autoComplete="off"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder={adminText("Enter your password to confirm")}
              />
            </div>
          </div>
          {staff.permissions.includes('staff_create_admin') && <p className="rounded-lg border p-3 text-sm text-muted-foreground">{t('Revoke Create admin accounts before changing this Super Admin to Admin.','اسحب صلاحية إنشاء حسابات الأدمن قبل تغيير الدور إلى أدمن.')}</p>}
          {editError && <p role="alert" className="text-sm text-destructive">{adminText(editError)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditRoleOpen(false)}>{adminText("Cancel")}</Button>
            <Button type="button" disabled={!currentPassword || (formData.role !== 'super-admin' && staff.permissions.includes('staff_create_admin'))} onClick={handleEditRole}>{adminText("Save Changes")}</Button>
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
    </div>
  );
}