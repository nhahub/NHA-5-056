/**
 * src/features/professions/hooks/useProfessions.ts
 * ------------------------------------------------------------------
 * Convenience hook over the professions list endpoint.
 */

import { useGetProfessionsQuery } from '../api'
import type { ProfessionListParams } from '../types'

export type { Profession } from '../types'

export function useProfessions(active: ProfessionListParams['active'] = 'all') {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetProfessionsQuery({ active })

  return {
    professions: data ?? [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  }
}
