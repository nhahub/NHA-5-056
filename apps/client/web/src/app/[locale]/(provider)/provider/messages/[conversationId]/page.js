import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { isObjectId } from '@/features/provider/lib/route-params';
import { ChatWorkspace } from '@/features/chat/components/ChatWorkspace';
export default async function ConversationPage({params}) {const {locale,conversationId}=await params;if(!isObjectId(conversationId))notFound();setRequestLocale(locale);return <ChatWorkspace role="provider" conversationId={conversationId}/>;}
