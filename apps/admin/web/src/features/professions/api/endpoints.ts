/**
 * src/features/professions/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for professions (read-only reference list).
 * Matches the backend route GET /api/v1/professions.
 */

import { baseApi } from '@/store/baseApi'
import { unwrapList, unwrapSingle, type ListEnvelope, type SingleEnvelope } from '@/lib/response'
import type { DocumentRequirement, Profession, ProfessionListParams } from '../types'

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
    createProfession: builder.mutation<Profession, { code: string; nameAr: string; nameEn: string; status: 'draft' } >({
      query: (body) => ({ url: '/professions', method: 'POST', body }),
      transformResponse: (response: unknown) => {
        const { profession } = unwrapSingle(response as SingleEnvelope<{ profession: ProfessionRecord }>)
        const { _id, ...rest } = profession
        return { ...rest, id: String(_id) }
      },
      invalidatesTags: [{ type: 'Profession', id: 'LIST' }],
    }),
    setProfessionActive: builder.mutation<Profession, { id: string; active: boolean }>({
      query: ({ id, active }) => ({ url: `/professions/${id}/${active ? 'activate' : 'deactivate'}`, method: 'PATCH' }),
      transformResponse: (response: unknown) => {
        const { profession } = unwrapSingle(response as SingleEnvelope<{ profession: ProfessionRecord }>)
        const { _id, ...rest } = profession
        return { ...rest, id: String(_id) }
      },
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Profession', id }, { type: 'Profession', id: 'LIST' }, { type: 'ServiceCatalog' }],
    }),
    /** PATCH /professions/:id { documentRequirements } — owner and super-admins; the provider app reads the same list. */
    updateProfessionDocuments: builder.mutation<Profession, { id: string; documentRequirements: DocumentRequirement[] }>({
      query: ({ id, documentRequirements }) => ({
        url: `/professions/${id}`,
        method: 'PATCH',
        body: { documentRequirements },
      }),
      transformResponse: (response: unknown) => {
        const { profession } = unwrapSingle(response as SingleEnvelope<{ profession: ProfessionRecord }>)
        const { _id, ...rest } = profession
        return { ...rest, id: String(_id) }
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Profession', id },
        { type: 'Profession', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
})

export const { useGetProfessionsQuery, useUpdateProfessionDocumentsMutation, useCreateProfessionMutation, useSetProfessionActiveMutation } = professionsApi
