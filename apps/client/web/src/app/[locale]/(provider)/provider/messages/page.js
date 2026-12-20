import { setRequestLocale } from 'next-intl/server';
import { ChatWorkspace } from '@/features/chat/components/ChatWorkspace';
export default async function MessagesPage({params}) {const {locale}=await params;setRequestLocale(locale);return <ChatWorkspace role="provider"/>;}
