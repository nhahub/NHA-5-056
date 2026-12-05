'use client';
import {useQuery} from '@tanstack/react-query';
import {chatApi} from '../api/chat-api';
import {unreadKey} from '../lib/chat-state.mjs';
export function useChatUnread(role){return useQuery({queryKey:unreadKey(role),queryFn:({signal})=>chatApi.unread(signal),refetchInterval:30000,refetchIntervalInBackground:false});}
export async function refreshChat(client){
  await Promise.all([client.invalidateQueries({queryKey:['chat']},{cancelRefetch:false}),client.invalidateQueries({queryKey:unreadKey('patient')},{cancelRefetch:false}),client.invalidateQueries({queryKey:['patient','notifications']},{cancelRefetch:false}),client.invalidateQueries({queryKey:['booking','notifications']},{cancelRefetch:false}),client.invalidateQueries({queryKey:['notifications']},{cancelRefetch:false})]);
}
