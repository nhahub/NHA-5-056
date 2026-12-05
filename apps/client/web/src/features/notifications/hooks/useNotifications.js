'use client';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {listNotifications,markNotifications} from '../services/notification-api';
export function useNotifications(query={page:1,limit:5}){return useQuery({queryKey:['notifications',query],queryFn:({signal})=>listNotifications(query,signal),refetchInterval:30000,refetchIntervalInBackground:false});}
export async function refreshNotifications(client){await Promise.all([client.invalidateQueries({queryKey:['notifications']},{cancelRefetch:false}),client.invalidateQueries({queryKey:['patient','notifications']},{cancelRefetch:false}),client.invalidateQueries({queryKey:['booking','notifications']},{cancelRefetch:false})]);}
export function useMarkNotifications(){const qc=useQueryClient();return useMutation({mutationFn:markNotifications,onSuccess:()=>refreshNotifications(qc)});}
