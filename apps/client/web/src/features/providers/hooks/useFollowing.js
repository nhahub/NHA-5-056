'use client';
import { useQuery, useMutation, useQueryClient, useIsMutating } from '@tanstack/react-query';
import { useMe } from '@/features/auth/hooks/useMe';
import { followApi } from '../services/follow-api';
import { catalogKeys } from '@/features/service-catalog/hooks/usePublicCatalog';
import { useRef } from 'react';
export const followKeys = { all: ['patient-following'], list: (id,page) => ['patient-following',id,'list',page], states: (id,ids) => ['patient-following',id,'states',ids] };
export function useFollowStates(providers) {
  const me = useMe({staleTime:15_000});
  const ids = [...new Set(providers.map(p => String(p.id)))].sort();
  const patient = me.data?.role === 'patient';
  const query = useQuery({ queryKey: followKeys.states(me.data?.id,ids), enabled: patient && ids.length > 0, queryFn: async ({signal}) => followApi.states(ids,{signal}), staleTime: 15_000 });
  return { me, patient, query, states: Object.fromEntries((query.data || []).map(s => [s.providerId,s])) };
}
export function useFollowing(page) {
  const me = useMe({staleTime:15_000});
  return useQuery({ queryKey: followKeys.list(me.data?.id,page), enabled: me.data?.role === 'patient', queryFn: async ({signal}) => followApi.list(page,{signal}) });
}
export function useToggleFollow(providerId, patientId) {
  const client = useQueryClient();
  const key = ['toggle-follow',patientId,providerId];
  const pending = useIsMutating({ mutationKey:key, exact:true });
  const lock = useRef(false);
  const mutation = useMutation({ mutationKey:key, retry:false, mutationFn: following => followApi.set(providerId,!following), onSuccess:async state => {
    // No optimistic success. Only apply authoritative response to existing identity-scoped status caches.
    await client.cancelQueries({queryKey:['patient-following',patientId,'states']});
    client.setQueriesData({queryKey:['patient-following',patientId,'states']}, old => Array.isArray(old)?old.map(s => s.providerId===providerId?state:s):old);
    await Promise.all([client.invalidateQueries({queryKey:followKeys.all}),client.invalidateQueries({queryKey:catalogKeys.all})]);
  }});
  async function toggle(following) { if(lock.current || client.isMutating({mutationKey:key,exact:true})) return false; lock.current=true; try {const state = await mutation.mutateAsync(following); return state.isFollowing === !following;} finally {lock.current=false;} }
  return {toggle,pending:pending>0 || mutation.isPending};
}
