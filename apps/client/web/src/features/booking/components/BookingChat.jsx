'use client';
import {MessageSquare} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {useQuery} from '@tanstack/react-query';
import {Link} from '@/i18n/navigation';
import {buttonVariants,Button} from '@/components/ui/Button';
import {Alert} from '@/components/ui/Alert';
import {chatApi} from '@/features/chat/api/chat-api';
import {chatKeys} from '@/features/chat/lib/chat-state.mjs';
import {cardClass} from './BookingParts';
export function BookingChat({bookingId,role='patient'}) {
  const t=useTranslations('common.chat');
  const q=useQuery({queryKey:chatKeys.booking(bookingId),queryFn:({signal})=>chatApi.byBooking(bookingId,signal),retry:false});
  return <section className={cardClass}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><MessageSquare aria-hidden="true" className="size-5"/>{t('bookingConversation')}</h2>{q.isSuccess&&<Link href={`/${role}/messages/${q.data.id}`} className={buttonVariants({variant:'secondary',size:'sm'})}>{q.data.canSend?t('openChat'):t('viewHistory')}</Link>}</div>{q.isPending&&<p role="status" className="mt-2 text-sm">{t('loading')}</p>}{q.isSuccess&&<p className="mt-2 text-sm text-content-muted">{q.data.canSend?t('active'):t('readOnly')}</p>}{q.isError&&(q.error?.code==='CHAT_UNAVAILABLE'?<p className="mt-2 text-sm text-content-muted">{t('unavailable')}</p>:<Alert tone="error" className="mt-2" action={<Button size="sm" variant="secondary" onClick={()=>q.refetch()}>{t('retry')}</Button>}>{t('error')}</Alert>)}</section>;
}
