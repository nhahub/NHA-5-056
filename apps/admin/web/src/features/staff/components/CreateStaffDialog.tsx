/**
 * src/features/staff/components/CreateStaffDialog.tsx
 * ------------------------------------------------------------------
 * Dialog for creating new staff members with role-based constraints.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { UserPlus, Eye, EyeOff } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PermissionPicker } from './PermissionPicker';

import type { StaffRole, StaffPermissions, CreateStaffRequest } from '../types';
import {
  getAvailableRoles,
  canCreateStaff,
  getGrantablePermissions,
  DEFAULT_PERMISSIONS,
} from '../hooks/useStaff';
import { useStaffActions } from '../hooks/useStaff';

interface CreateStaffDialogProps {
  currentUserRole: StaffRole;
  currentUserPermissions: StaffPermissions;
  onSuccess?: () => void;
  onOpenChange?: (open: boolean) => void;
}

export function CreateStaffDialog({
  currentUserRole,
  currentUserPermissions,
  onSuccess,
  onOpenChange,
}: CreateStaffDialogProps) {
  const { text: adminText, t } = useAdminTextLocale()

  const [isOpen, setIsOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState<Partial<CreateStaffRequest>>({
    name: '',
    email: '',
    password: '',
    passwordConfirm: '',
    role: 'admin' as StaffRole,
    permissions: [...DEFAULT_PERMISSIONS],
    currentPassword: '',
  });
  const [serverError, setServerError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof CreateStaffRequest, string>>>({});

  const availableRoles = getAvailableRoles(currentUserRole);
  const mayCreate = canCreateStaff(currentUserRole, currentUserPermissions);
  const grantablePermissions = getGrantablePermissions(currentUserPermissions, currentUserRole, formData.role ?? 'admin');

  const { create } = useStaffActions();

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof CreateStaffRequest, string>> = {};

    if (!formData.name?.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!formData.email?.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 10) {
      newErrors.password = 'Password must be at least 10 characters';
    }
    if (formData.password !== formData.passwordConfirm) {
      newErrors.passwordConfirm = 'Passwords do not match';
    }
    if (!formData.role && availableRoles.length > 0) {
      newErrors.role = 'Role is required';
    }
    if (!formData.currentPassword) {
      newErrors.currentPassword = 'Current password is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mayCreate || !validateForm()) return;

    setServerError(null);
    try {
      await create({
        name: formData.name!,
        email: formData.email!,
        password: formData.password!,
        passwordConfirm: formData.passwordConfirm!,
        role: formData.role!,
        permissions: formData.permissions!,
        currentPassword: formData.currentPassword!,
      }).unwrap();
      setIsOpen(false);
      onOpenChange?.(false);
      onSuccess?.();
      resetForm();
    } catch (error) {
      setServerError((error as {data?:{message?:string}})?.data?.message ?? t('Unable to create staff.','تعذر إنشاء حساب الموظف.'));
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      passwordConfirm: '',
      role: availableRoles[0] || 'admin',
      permissions: [...DEFAULT_PERMISSIONS],
      currentPassword: '',
    } as Partial<CreateStaffRequest>);
    setErrors({});
    setServerError(null);
    setShowPassword(false);
  };

  const handleOpenChange = (open: boolean) => {
    resetForm();
    if (open && !mayCreate) return;
    setIsOpen(open);
    onOpenChange?.(open);
  };

  if (!mayCreate) return null;

  return (
    <>
        <Button onClick={() => handleOpenChange(true)}>
          <UserPlus className="mr-2 h-4 w-4" />{adminText("Add Staff")}</Button>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{adminText("Add New Staff Member")}</DialogTitle>
            <DialogDescription>{adminText("Create a new admin staff account")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="py-4 space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="space-y-2">
                <Label htmlFor="name">{adminText("Name")}</Label>
                <Input
                  id="name"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  aria-invalid={!!errors.name}
                />
                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{adminText("Email")}</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email || ''}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  aria-invalid={!!errors.email}
                />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="password">{adminText("Password")}</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password || ''}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required
                      aria-invalid={!!errors.password}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 p-0"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? adminText("Hide password") : adminText("Show password")}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="passwordConfirm">{adminText("Confirm Password")}</Label>
                  <Input
                    id="passwordConfirm"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.passwordConfirm || ''}
                    onChange={(e) => setFormData({ ...formData, passwordConfirm: e.target.value })}
                    required
                    aria-invalid={!!errors.passwordConfirm}
                  />
                  {errors.passwordConfirm && <p className="text-xs text-destructive">{errors.passwordConfirm}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">{adminText("Role")}</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value as StaffRole, permissions: (formData.permissions ?? []).filter(p => p !== 'staff_create_admin' || value === 'super-admin') })}
                >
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
                {errors.role && <p className="text-xs text-destructive">{errors.role}</p>}
              </div>

              <div className="space-y-2">
                <Label>{adminText("Permissions")}</Label>
                <PermissionPicker value={formData.permissions ?? []} grantable={grantablePermissions} onChange={permissions => setFormData(prev => ({ ...prev, permissions }))} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="currentPassword">{adminText("Your Current Password (required)")}</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={formData.currentPassword || ''}
                  onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                  required
                  aria-invalid={!!errors.currentPassword}
                />
                {errors.currentPassword && <p className="text-xs text-destructive">{errors.currentPassword}</p>}
              </div>
            </div>
            {serverError && <p role="alert" className="text-sm text-destructive">{adminText(serverError)}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>{adminText("Cancel")}</Button>
              <Button type="submit" disabled={!mayCreate || formData.password !== formData.passwordConfirm}>{adminText("Create Staff")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}