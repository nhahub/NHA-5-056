/**
 * src/features/services/components/serviceStatusIcons.ts
 * ------------------------------------------------------------------
 * Icon mapping for the service status indicators, kept in a plain module (no
 * React component) so `ServiceStatusBadge.tsx` stays fast-refresh clean.
 */

import type { LucideIcon } from 'lucide-react'
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  Clock,
  EyeOff,
  FileEdit,
  Send,
  ShieldCheck,
  ShieldX,
  XCircle,
} from 'lucide-react'

export const getCatalogStatusIcon = (status: string): LucideIcon => {
  switch (status) {
    case 'published':
      return CheckCircle2
    case 'draft':
      return FileEdit
    case 'archived':
      return Ban
    default:
      return CircleDashed
  }
}

/** Icon for the on/off availability of a catalog service. */
export const getActiveStatusIcon = (isActive: boolean): LucideIcon =>
  isActive ? CheckCircle2 : XCircle

export const getCardStatusIcon = (status: string): LucideIcon => {
  switch (status) {
    case 'published':
      return Send
    case 'draft':
      return FileEdit
    case 'unpublished':
      return EyeOff
    default:
      return CircleDashed
  }
}

export const getApplicationStatusIcon = (status: string): LucideIcon => {
  switch (status) {
    case 'approved':
      return CheckCircle2
    case 'passed':
      return ShieldCheck
    case 'rejected':
    case 'failed':
      return XCircle
    case 'revoked':
      return Ban
    case 'under_review':
      return FileEdit
    case 'action_required':
    case 'requirements_incomplete':
      return ShieldX
    case 'resubmitted_pending_review':
    case 'assessment_scheduled':
    case 'in_assessment':
      return CalendarClock
    case 'new':
    case 'submitted':
    case 'requested':
    case 'assessment_pending':
    case 'assessment_in_progress':
      return Clock
    default:
      return CircleDashed
  }
}

export const getExamStatusIcon = (status: string): LucideIcon => {
  switch (status) {
    case 'completed':
      return CheckCircle2
    case 'scheduled':
    case 'confirmed':
      return CalendarClock
    case 'cancelled':
    case 'absent':
      return XCircle
    default:
      return CircleDashed
  }
}

export const getExamResultIcon = (result: string): LucideIcon => {
  switch (result) {
    case 'passed':
      return ShieldCheck
    case 'failed':
      return ShieldX
    default:
      return Clock
  }
}
