import { setRequestLocale } from 'next-intl/server';
import { PatientBookings } from '@/features/booking/components/PatientBookings';
export default async function Page({params}) { const {locale}=await params;setRequestLocale(locale);return <PatientBookings/>; }
