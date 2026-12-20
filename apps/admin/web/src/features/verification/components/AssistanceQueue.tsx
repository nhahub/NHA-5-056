import { useState } from 'react';
import { baseApi } from '@/store/baseApi';
import { useAdminLocale } from '@/features/services/i18n';
import { Button } from '@/components/ui/button';
type Role='patient'|'provider';
type Row={reference:string;state:'requested'|'acknowledged';revision:number;requestedAt:string};
type Result={enabled:boolean;requests:Row[];hasMore:boolean};
const endpoint=(role:Role)=>role==='patient'?'/patient-verifications/assistance':'/provider-applications/assistance';
const api=baseApi.injectEndpoints({endpoints:b=>({
  assistanceQueue:b.query<{data:Result},{role:Role;page:number}>({query:({role,page})=>({url:endpoint(role),params:{page}}),keepUnusedDataFor:0}),
  assistanceAction:b.mutation<unknown,{role:Role;row:Row;action:'acknowledge'|'close'}>({query:({role,row,action})=>({url:`${endpoint(role)}/${row.reference}`,method:'PATCH',body:{action,revision:row.revision}})}),
})});
export function AssistanceQueue({role}:{role:Role}) {
  const {t}=useAdminLocale();const [open,setOpen]=useState(false),[page,setPage]=useState(1),[error,setError]=useState(false);
  const q=api.useAssistanceQueueQuery({role,page},{skip:!open,refetchOnMountOrArgChange:true});const [act,m]=api.useAssistanceActionMutation();
  async function change(row:Row,action:'acknowledge'|'close') {setError(false);try{await act({role,row,action}).unwrap();}catch{setError(true);}finally{void q.refetch();}}
  const data=q.currentData?.data;
  return <section className="space-y-3 rounded-xl border p-4">
    <Button variant="outline" onClick={()=>setOpen(!open)} aria-expanded={open}>{t('Camera assistance queue','طلبات المساعدة بالكاميرا')}</Button>
    {open&&<><p className="text-sm text-muted-foreground">{t('Coordinate a supervised session using the existing secure capture. Never ask for passwords, QR codes or identity files outside the platform. Closing a request does not approve identity.','نسّق جلسة بإشراف الإدارة باستخدام التصوير الآمن الحالي. لا تطلب كلمات المرور أو رموز QR أو ملفات الهوية خارج المنصة. إغلاق الطلب لا يعني اعتماد الهوية.')}</p>
      {q.isFetching&&<p role="status">{t('Loading…','جارٍ التحميل…')}</p>}
      {(q.isError||error)&&<p role="alert">{t('Unable to update or load the queue. Refresh and retry.','تعذر تحميل الطلبات أو تحديثها. حدّث وحاول مرة أخرى.')}</p>}
      {data&&!data.enabled&&<p>{t('Assistance is disabled.','المساعدة غير مفعلة.')}</p>}
      {data?.enabled&&<>{data.requests.length===0&&<p>{t('No requests on this page.','لا توجد طلبات في هذه الصفحة.')}</p>}{data.requests.map(row=><div key={row.reference} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><div><p dir="ltr" className="break-all font-mono">{row.reference}</p><p>{row.state==='requested'?t('Requested','طلب جديد'):t('Acknowledged','تم الاستلام')}</p></div><Button size="sm" variant="outline" disabled={m.isLoading||q.isFetching} onClick={()=>void change(row,row.state==='requested'?'acknowledge':'close')}>{row.state==='requested'?t('Acknowledge','استلام الطلب'):t('Close assistance','إغلاق المساعدة')}</Button></div>)}<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={page===1||q.isFetching} onClick={()=>setPage(page-1)}>{t('Previous','السابق')}</Button><Button variant="outline" disabled={!data.hasMore||q.isFetching} onClick={()=>setPage(page+1)}>{t('Next','التالي')}</Button><Button variant="ghost" disabled={q.isFetching} onClick={()=>void q.refetch()}>{t('Refresh','تحديث')}</Button></div></>}
    </>}
  </section>;
}
