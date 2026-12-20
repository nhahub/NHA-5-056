import 'server-only';
import {serverApiRequest} from '@/lib/api/server';
export async function getCommunity(path,query,timeout=5000){return (await serverApiRequest(`/community${path}`,{query,cache:'no-store',signal:AbortSignal.timeout(timeout)})).data;}
export const enabled=process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true';
