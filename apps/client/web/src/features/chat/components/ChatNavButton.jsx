'use client';
import {MessageSquare} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import {tokens} from '@/components/ui/tokens';
import {cn} from '@/lib/utils/cn';
import {useChatUnread} from '../hooks/useChat';
export function ChatNavButton({role}){
  const t=useTranslations('common.chat');const q=useChatUnread(role);
  return <Link href={`/${role}/messages`} aria-label={q.data?t('unreadCount',{count:q.data}):t('title')} className={cn('relative inline-flex size-10 shrink-0 items-center justify-center rounded-full',tokens.surfaceAlt,tokens.focusRing)}><MessageSquare aria-hidden="true" className="size-5"/>{q.data>0&&<span aria-hidden="true" className={cn('absolute -top-1 -end-1 min-w-5 rounded-full px-1 text-center text-xs leading-5',tokens.countBadge)}>{q.data>99?'99+':q.data}</span>}</Link>;
}
