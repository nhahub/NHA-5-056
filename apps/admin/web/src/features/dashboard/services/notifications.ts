import { api } from '@/lib/api'
export interface AdminConsoleNotification {
  id: string; type: string; title: string; titleAr: string; body: string; bodyAr: string; permission: string; entityType: string; entityId: string | null; applicationId: string | null; link: string; isRead: boolean; createdAt: string
}
export interface NotificationPage { unreadCount: number; notifications: AdminConsoleNotification[]; pagination: {page:number;limit:number;total:number;pages:number} }
export async function fetchAdminNotifications(limit=20, query: Record<string,string>={}, signal?:AbortSignal):Promise<NotificationPage> {
 const params=new URLSearchParams({limit:String(limit),...query});const res=await api.get<{status:string;data:NotificationPage}>(`/notifications?${params}`,signal);
 if(res.status!=='success'||!Array.isArray(res.data?.notifications)||!Number.isInteger(res.data?.unreadCount))throw new Error('Invalid notifications response');return res.data;
}
export async function markAdminNotificationRead(id:string):Promise<void>{await api.patch(`/notifications/${encodeURIComponent(id)}/read`,{});window.dispatchEvent(new Event('tabibi:notifications-updated'));}
export async function markAllAdminNotificationsRead():Promise<void>{await api.patch('/notifications/read-all',{});window.dispatchEvent(new Event('tabibi:notifications-updated'));}
export async function adminNotificationChanges(since:string|undefined,signal:AbortSignal){const r=await api.get<{status:string;data:{revision:string;changed:boolean}}>(`/notifications/changes${since?`?since=${encodeURIComponent(since)}`:''}`,signal);if(!/^[a-f0-9]{64}$/.test(r.data?.revision||''))throw new Error('Invalid notification cursor');return r.data;}
export function safeNotificationLink(link:string){return /^\/(?:providers|patients|services|bookings|complaints|reviews|finance|notifications|community)(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(link)?link:'/notifications';}
