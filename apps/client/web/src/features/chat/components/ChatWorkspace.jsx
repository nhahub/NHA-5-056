'use client';
import {useEffect,useRef,useState,useMemo} from 'react';
import {useInfiniteQuery,useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {ArrowLeft,Check,CheckCheck,LockKeyhole,MessageSquare,Search,Send,WifiOff} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import {Button,buttonVariants} from '@/components/ui/Button';
import {Alert} from '@/components/ui/Alert';
import {Input} from '@/components/ui/Input';
import {Textarea} from '@/components/ui/Textarea';
import {tokens} from '@/components/ui/tokens';
import {cn} from '@/lib/utils/cn';
import {ProviderAvatar} from '@/features/provider/components/common/ProviderAvatar';
import {Appointment,BookingStatus,ServiceLabel} from '@/features/booking/components/BookingParts';
import {chatApi} from '../api/chat-api';
import {batches,chatKeys,orderedMessages,receiptState,messageKey,systemBody,isSessionFailure} from '../lib/chat-state.mjs';
import {refreshChat,useChatUnread} from '../hooks/useChat';
import {useChatConnection} from './ChatLive';
const panel=cn('min-w-0 rounded-2xl border',tokens.surface,tokens.border);
function ChatError({error,retry}){const t=useTranslations('common.chat');const code=error?.code;const label=code==='CHAT_CLOSED'?t('closed'):code==='CHAT_UNAVAILABLE'?t('unavailable'):error?.status===404?t('notFound'):code==='MESSAGE_CONFLICT'?t('messageConflict'):t('error');return <Alert tone="error" action={retry&&<Button size="sm" variant="secondary" onClick={retry}>{t('retry')}</Button>}>{label}</Alert>;}
function QueryLoading(){const t=useTranslations('common.chat');return <div role="status" className="space-y-3 p-4"><span className="sr-only">{t('loading')}</span>{[0,1,2].map(n=><div key={n} className={cn('h-16 animate-pulse rounded-xl',tokens.surfaceAlt)}/>)}</div>;}
function ConversationRow({c,role,selected}){
  const t=useTranslations('common.chat');const name=c.other?.name||t('participant');
  return <Link href={`/${role}/messages/${c.id}`} aria-current={selected?'page':undefined} className={cn('block rounded-xl border p-3 transition-colors',selected?'border-primary bg-primary-soft':cn('border-transparent',tokens.hoverFill),tokens.focusRing)}>
    <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={name} photoUrl={c.other?.photoUrl} size={44}/><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><span className="truncate font-semibold">{name}</span>{c.unread>0&&<span className={cn('shrink-0 rounded-full px-2 text-xs leading-5',tokens.countBadge)} aria-label={t('unreadCount',{count:c.unread})}>{c.unread}</span>}</div><p className={cn('truncate text-xs',tokens.textSecondary)}><ServiceLabel service={c.service} fallback={t('booking')}/></p><p dir="auto" className={cn('mt-1 truncate text-sm',tokens.textMuted)}>{c.lastMessage?.senderRole==='system'&&c.lastMessage.body===systemBody?t('systemMessage'):c.lastMessage?.body||t('noMessages')}</p><div className={cn('mt-2 flex flex-wrap justify-between gap-2 text-xs',tokens.textMuted)}><span>{c.canSend?t('active'):t('closed')}</span>{c.lastMessage?.at&&<Appointment at={c.lastMessage.at}/>}</div></div></div>
  </Link>;
}
function Inbox({role,selected}){
  const t=useTranslations('common.chat');const [scope,setScope]=useState('all');const [page,setPage]=useState(1);const [search,setSearch]=useState('');const [term,setTerm]=useState('');
  useEffect(()=>{const timer=setTimeout(()=>{setTerm(search.trim());setPage(1);},300);return()=>clearTimeout(timer);},[search]);
  const unread=useChatUnread(role);const q=useQuery({queryKey:chatKeys.inbox(scope,page,term),queryFn:({signal})=>chatApi.inbox({scope,page,limit:20,search:term},signal)});
  return <aside className={cn(panel,'flex min-h-[480px] flex-col p-3 md:min-h-0 sm:p-4',selected&&'hidden md:flex')} aria-label={t('conversations')}>
    <div className="mb-3"><h2 className="text-lg font-semibold">{t('conversations')}</h2>{unread.isSuccess&&<p className={cn('mt-1 text-sm',tokens.textMuted)}>{t('unreadCount',{count:unread.data})}</p>}{unread.isError&&<p className={cn('text-xs',tokens.textMuted)}>{t('unreadUnavailable')}</p>}</div>
    <div className="relative"><Search aria-hidden="true" className={cn('pointer-events-none absolute start-3 top-3 size-5',tokens.textMuted)}/><Input className="ps-10" type="search" aria-label={t('search')} placeholder={t('search')} value={search} onChange={e=>setSearch(e.target.value)} maxLength={100}/></div>
    <div className="my-3 grid grid-cols-3 gap-1" aria-label={t('filters')}>{['all','active','closed'].map(s=><Button key={s} size="sm" variant={s===scope?'primary':'ghost'} aria-pressed={s===scope} onClick={()=>{setScope(s);setPage(1);}}>{s==='all'?t('all'):s==='active'?t('active'):t('closed')}</Button>)}</div>
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain">{q.isPending?<QueryLoading/>:q.isError?<ChatError error={q.error} retry={()=>q.refetch()}/>:q.data.conversations.length?q.data.conversations.map(c=><ConversationRow key={c.id} c={c} role={role} selected={c.id===selected}/>):<div className="py-10 text-center"><MessageSquare aria-hidden="true" className={cn('mx-auto mb-3 size-8',tokens.textMuted)}/><p className="font-medium">{t('emptyInbox')}</p><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{t('emptyInboxHelp')}</p></div>}</div>
    {q.data?.pagination.pages>1&&<div className={cn('mt-3 flex items-center justify-between gap-1 border-t pt-3',tokens.border)}><Button size="sm" variant="secondary" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>{t('previous')}</Button><span className="text-xs tabular-nums">{page} / {q.data.pagination.pages}</span><Button size="sm" variant="secondary" disabled={page>=q.data.pagination.pages} onClick={()=>setPage(p=>p+1)}>{t('next')}</Button></div>}
    {q.isSuccess&&!q.data.conversations.length&&page>1&&<Button size="sm" variant="secondary" onClick={()=>setPage(1)}>{t('firstPage')}</Button>}
  </aside>;
}
/** Explicit acknowledgement: deliver fetched messages; read only messages intersecting the visible, focused thread. */
function useReceipts(cid,messages,viewport,attempt,onFailure){
  const qc=useQueryClient();const seen=useRef(new Set());const delivered=useRef(new Set());
  useEffect(()=>{
    const element=viewport.current;if(!element||!messages.length)return;
    const controller=new AbortController();let busy=false,timer=null,failed=false,stopped=false;
    const received=messages.filter(m=>!m.mine&&m.senderRole!=='system');
    async function flush(){
      if(stopped||busy||failed)return;busy=true;
      try{
        const rect=element.getBoundingClientRect();
        const visible=document.visibilityState==='visible'&&document.hasFocus();
        const readIds=visible?received.filter(m=>!m.readAt&&!seen.current.has(m.id)&&(()=>{const node=document.getElementById(`chat-message-${m.id}`);if(!node)return false;const r=node.getBoundingClientRect();return r.bottom>Math.max(rect.top,0)&&r.top<Math.min(rect.bottom,window.innerHeight)&&r.height>0;})()).map(m=>m.id):[];
        const readSet=new Set(readIds);
        const deliveryIds=received.filter(m=>!m.deliveredAt&&!delivered.current.has(m.id)&&!readSet.has(m.id)).map(m=>m.id);
        for(const ids of batches(readIds)){await chatApi.receipt(cid,ids,true,controller.signal);ids.forEach(id=>{seen.current.add(id);delivered.current.add(id);});}
        for(const ids of batches(deliveryIds)){await chatApi.receipt(cid,ids,false,controller.signal);ids.forEach(id=>delivered.current.add(id));}
        if(readIds.length||deliveryIds.length)void refreshChat(qc);
      }catch(error){if(!controller.signal.aborted){failed=true;onFailure(error);}}
      finally{busy=false;}
    }
    const schedule=()=>{clearTimeout(timer);timer=setTimeout(()=>void flush(),120);};
    const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(schedule,{root:element}):null;
    received.forEach(m=>{const node=document.getElementById(`chat-message-${m.id}`);if(node)observer?.observe(node);});
    element.addEventListener('scroll',schedule,{passive:true});document.addEventListener('visibilitychange',schedule);window.addEventListener('focus',schedule);schedule();
    return()=>{stopped=true;controller.abort();clearTimeout(timer);observer?.disconnect();element.removeEventListener('scroll',schedule);document.removeEventListener('visibilitychange',schedule);window.removeEventListener('focus',schedule);};
  },[cid,messages,viewport,qc,attempt,onFailure]);
}
function MessageBubble({message:m}){
  const t=useTranslations('common.chat');const status=receiptState(m);const Status=status==='sent'?Check:CheckCheck;
  if(m.senderRole==='system')return <p className={cn('mx-auto max-w-[90%] rounded-full px-3 py-1.5 text-center text-xs',tokens.surfaceAlt,tokens.textMuted)}>{m.body===systemBody?t('systemMessage'):m.body}</p>;
  return <article id={`chat-message-${m.id}`} className={cn('w-fit max-w-[88%] sm:max-w-[76%]',m.mine?'ms-auto':'me-auto')}><div dir="auto" className={cn('whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6',m.mine?cn('rounded-ee-sm',tokens.fillBrand,tokens.textOnBrand):cn('rounded-es-sm',tokens.surfaceAlt,tokens.text))}>{m.body}</div><div className={cn('mt-1 flex flex-wrap items-center gap-1.5 text-[11px]',tokens.textMuted,m.mine?'justify-end':'justify-start')}><Appointment at={m.createdAt}/>{m.mine&&<span className={cn('inline-flex items-center gap-1',status==='read'&&tokens.textBrand)}><Status aria-hidden="true" className="size-4"/>{status==='read'?t('read'):status==='delivered'?t('delivered'):t('sent')}</span>}</div></article>;
}
function Thread({cid,role}){
  const t=useTranslations('common.chat');const qc=useQueryClient();const connection=useChatConnection();
  const [draft,setDraft]=useState('');const [keyError,setKeyError]=useState(false);const [receiptError,setReceiptError]=useState(null);const [receiptAttempt,setReceiptAttempt]=useState(0);const pendingKey=useRef(null);const locked=useRef(false);const viewport=useRef(null);const previous=useRef({last:null,height:0,top:0});const restore=useRef(null);const nearBottom=useRef(true);
  const c=useQuery({queryKey:chatKeys.conversation(cid),queryFn:({signal})=>chatApi.conversation(cid,signal)});
  const q=useInfiniteQuery({queryKey:chatKeys.messages(cid),queryFn:({pageParam,signal})=>chatApi.messages(cid,pageParam,signal),initialPageParam:null,getNextPageParam:p=>p.nextBefore||undefined,enabled:c.isSuccess});
  const messages=useMemo(()=>orderedMessages(q.data?.pages),[q.data]);
  useReceipts(cid,messages,viewport,receiptAttempt,setReceiptError);
  const last=messages.at(-1)?.id;
  useEffect(()=>{const el=viewport.current;if(!el)return;if(restore.current){el.scrollTop=restore.current.top+(el.scrollHeight-restore.current.height);restore.current=null;}else if(!previous.current.last||(last!==previous.current.last&&nearBottom.current)){el.scrollTop=el.scrollHeight;}previous.current={last,height:el.scrollHeight,top:el.scrollTop};},[last,messages.length]);
  const send=useMutation({mutationFn:({body,key})=>chatApi.send(cid,body,key),onSuccess:()=>{setDraft('');pendingKey.current=null;nearBottom.current=true;void refreshChat(qc);},onError:()=>{void qc.invalidateQueries({queryKey:chatKeys.conversation(cid)});},onSettled:()=>{locked.current=false;},retry:0});
  function submit(event){event.preventDefault();const text=draft.trim();if(!text||text.length>2000||locked.current||!c.data?.canSend||c.isError)return;locked.current=true;if(!pendingKey.current||pendingKey.current.body!==text){try{pendingKey.current={body:text,key:messageKey()};setKeyError(false);}catch{locked.current=false;setKeyError(true);return;}}send.mutate(pendingKey.current);}
  const name=c.data?.other?.name||t('participant');const bookingHref=c.data?role==='patient'?`/patient/bookings/${c.data.bookingId}`:`/provider/visits/${c.data.bookingId}`:null;
  return <section className={cn(panel,'flex min-h-[520px] min-w-0 flex-col md:min-h-0 overflow-hidden')}>
    <header className={cn('flex flex-wrap items-center gap-3 border-b p-3 sm:p-4',tokens.border)}><Link className={cn(buttonVariants({variant:'ghost',size:'icon'}),'md:hidden')} href={`/${role}/messages`} aria-label={t('back')}><ArrowLeft aria-hidden="true" className="size-5 rtl:rotate-180"/></Link><ProviderAvatar name={name} photoUrl={c.data?.other?.photoUrl} size={46}/><div className="min-w-0 flex-1"><h2 className="truncate text-base font-semibold">{name}</h2><p className={cn('truncate text-sm',tokens.textSecondary)}><ServiceLabel service={c.data?.service} fallback={t('booking')}/></p>{c.data?.booking?.scheduledAt&&<p className={cn('text-xs',tokens.textMuted)}><Appointment at={c.data.booking.scheduledAt}/></p>}</div>{c.data?.booking?.status&&<BookingStatus status={c.data.booking.status}/>} {bookingHref&&<Link href={bookingHref} className={buttonVariants({size:'sm',variant:'secondary'})}>{t('openBooking')}</Link>}</header>
    {connection!=='connected'&&<div role="status" className={cn('flex items-center gap-2 px-4 py-2 text-xs',tokens.fillWarningSoft,tokens.textSecondary)}><WifiOff aria-hidden="true" className="size-4"/>{connection==='connecting'?t('connecting'):t('reconnecting')}</div>}
    {c.isPending?<QueryLoading/>:c.isError?<div className="p-4"><ChatError error={c.error} retry={()=>c.refetch()}/></div>:<>
      <div ref={viewport} onScroll={event=>{const el=event.currentTarget;nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<100;}} role="log" aria-label={t('history')} aria-live="polite" className="min-h-[260px] max-h-[55dvh] flex-1 space-y-4 overflow-y-auto md:min-h-0 md:max-h-none overscroll-contain px-3 py-4 sm:px-5">
        {q.isPending?<QueryLoading/>:q.isError&&(!q.data||isSessionFailure(q.error)||q.error?.status===404)?<ChatError error={q.error} retry={()=>q.refetch()}/>:<>{q.hasNextPage&&<div className="text-center"><Button size="sm" variant="secondary" loading={q.isFetchingNextPage} onClick={()=>{const el=viewport.current;if(el)restore.current={top:el.scrollTop,height:el.scrollHeight};void q.fetchNextPage();}}>{t('older')}</Button></div>}{q.isError&&<ChatError error={q.error} retry={()=>q.refetch()}/>} {messages.length?messages.map(m=><MessageBubble key={m.id} message={m}/>):<div className="py-10 text-center"><MessageSquare aria-hidden="true" className={cn('mx-auto mb-3 size-8',tokens.textMuted)}/><p>{t('noMessages')}</p></div>}</>}
      </div>
      <footer className={cn('space-y-2 border-t p-3 sm:p-4',tokens.border)}>{receiptError&&<ChatError error={receiptError} retry={()=>{setReceiptError(null);setReceiptAttempt(n=>n+1);}}/>}{send.isError&&<ChatError error={send.error}/>} {keyError&&<Alert tone="error">{t('secureContextError')}</Alert>} {c.data.canSend?<form className="flex items-end gap-2" onSubmit={submit}><div className="min-w-0 flex-1"><label className="sr-only" htmlFor="chat-compose">{t('compose')}</label><Textarea id="chat-compose" dir="auto" rows={2} className="min-h-16 resize-none" placeholder={t('compose')} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} disabled={send.isPending} required/><p className={cn('text-end text-xs tabular-nums',tokens.textMuted)}>{draft.length}/2000</p></div><Button type="submit" size="md" className="mb-5" disabled={!draft.trim()} loading={send.isPending}><Send aria-hidden="true" className="size-4 rtl:rotate-180"/>{t('send')}</Button></form>:<div className={cn('flex items-start gap-2 rounded-xl p-3 text-sm',tokens.surfaceAlt)}><LockKeyhole aria-hidden="true" className="size-5 shrink-0"/><p>{t('readOnly')}</p></div>}</footer>
    </>}
  </section>;
}
export function ChatWorkspace({role,conversationId=null}){
  const t=useTranslations('common.chat');return <div className="mx-auto max-w-[1400px] space-y-4"><header><h1 className="text-2xl font-semibold sm:text-3xl">{t('title')}</h1><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{t('subtitle')}</p></header><div className="grid gap-4 md:grid-cols-[minmax(240px,0.9fr)_minmax(0,1.6fr)] md:h-[min(760px,calc(100dvh_-_150px))] md:min-h-[540px]"><Inbox role={role} selected={conversationId}/>{conversationId?<Thread key={conversationId} cid={conversationId} role={role}/>:<section className={cn(panel,'hidden min-h-[480px] items-center justify-center p-8 text-center md:flex')}><div><MessageSquare aria-hidden="true" className={cn('mx-auto mb-3 size-10',tokens.textBrand)}/><h2 className="font-semibold">{t('selectConversation')}</h2><p className={cn('mt-1 text-sm',tokens.textMuted)}>{t('subtitle')}</p></div></section>}</div></div>;
}
export function ChatByBooking({role,bookingId}){
  const t=useTranslations('common.chat');const q=useQuery({queryKey:chatKeys.booking(bookingId),queryFn:({signal})=>chatApi.byBooking(bookingId,signal)});
  if(q.isPending)return <QueryLoading/>;if(q.isError)return <div className="space-y-3"><Link href={`/${role}/messages`} className={buttonVariants({variant:'secondary',size:'sm'})}>{t('back')}</Link><ChatError error={q.error} retry={()=>q.refetch()}/></div>;
  return <ChatWorkspace role={role} conversationId={q.data.id}/>;
}
