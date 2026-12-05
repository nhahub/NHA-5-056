/**
 * src/features/professions/types/index.ts
 * ------------------------------------------------------------------
 * Reference data shared by providers (application review) and services (catalog).
 */

export interface Profession {
  id: string
  code: string
  nameAr: string
  nameEn: string
  requiredDocumentTypes: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ProfessionListParams {
  /** 'true' (default on the backend) | 'false' | 'all' */
  active?: 'true' | 'false' | 'all'
}
