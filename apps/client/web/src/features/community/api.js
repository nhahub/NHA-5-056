import { apiRequest, requestApi } from '@/lib/api/client';
import { API_PROXY_PATH } from '@/lib/api/config.mjs';
export const communityEnabled=process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true';
export const readCommunity=async(path,options={})=>(await requestApi(API_PROXY_PATH,`/community${path}`,{credentials:'omit',...options})).data;
export const community=async(path,options={})=>(await apiRequest(`/community${path}`,options)).data;
export const postPath=p=>`/community/post/${p.id}`;
