import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { isObjectId } from '@/features/provider/lib/route-params';
import { ChatByBooking } from '@/features/chat/components/ChatWorkspace';
export default async function BookingConversationPage({params}) {const {locale,bookingId}=await params;if(!isObjectId(bookingId))notFound();setRequestLocale(locale);return <ChatByBooking role="provider" bookingId={bookingId}/>;}
