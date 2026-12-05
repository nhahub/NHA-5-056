import { setRequestLocale } from 'next-intl/server';
import { BookingNotifications } from '@/features/booking/components/BookingNotifications';
export default async function Page({params}) { const {locale}=await params;setRequestLocale(locale);return <BookingNotifications role="provider"/>; }
