/**
 * src/features/professions/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for professions (read-only reference list).
 * Matches the backend route GET /api/v1/professions.
 */

import { baseApi } from '@/store/baseApi'
import { unwrapList, type ListEnvelope } from '@/lib/response'
import type { Profession, ProfessionListParams } from '../types'

type ProfessionRecord = Omit<Profession, 'id'> & { _id: string }

export const professionsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** GET /professions?active=true|false|all — small, unpaginated list sorted by nameEn. */
    getProfessions: builder.query<Profession[], ProfessionListParams | void>({
      query: (params) => ({
        url: '/professions',
        params: params ?? undefined,
      }),
      transformResponse: (response: unknown) => {
        const { professions } = unwrapList(
          response as ListEnvelope<{ professions: ProfessionRecord[] }>,
        )
        return professions.map(({ _id, ...profession }) => ({
          ...profession,
          id: String(_id),
        }))
      },
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Profession' as const, id })),
              { type: 'Profession', id: 'LIST' },
            ]
          : [{ type: 'Profession', id: 'LIST' }],
    }),
  }),
  overrideExisting: false,
})

export const { useGetProfessionsQuery } = professionsApi
