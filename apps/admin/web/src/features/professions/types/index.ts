/**
 * src/features/professions/types/index.ts
 * ------------------------------------------------------------------
 * Reference data shared by providers (application review) and services (catalog).
 */

export type DocumentFileFormat = 'pdf' | 'jpg' | 'jpeg' | 'png' | 'webp'

/**
 * One document a provider of this type uploads in the provider app. `key` is what the app uploads under (fixed once
 * documents exist); the names are what the provider sees and what the admin reviews under.
 */
export interface DocumentRequirement {
  key: string
  nameAr: string
  nameEn: string
  description?: string
  required: boolean
  acceptedFormats: DocumentFileFormat[]
  maxSizeMb: number
  expiryRequired: boolean
  displayOrder?: number
  legacyType?: string
}

export interface Profession {
  id: string
  code: string
  nameAr: string
  nameEn: string
  requiredDocumentTypes: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
  /** v3 lifecycle; older rows only have `isActive`. */
  status?: 'draft' | 'active' | 'inactive'
  /** The documents providers of this type upload: the saved list, or the built-in list when none is saved. */
  documentRequirements?: DocumentRequirement[]
  documentRequirementsSource?: 'configured' | 'default'
  providersCount?: number
}

export interface ProfessionListParams {
  /** 'true' (default on the backend) | 'false' | 'all' */
  active?: 'true' | 'false' | 'all'
}
