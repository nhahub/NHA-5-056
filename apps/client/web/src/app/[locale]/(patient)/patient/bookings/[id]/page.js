import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { PatientBookingDetail } from '@/features/booking/components/PatientBookingDetail';
export default async function Page({params}) { const {locale,id}=await params;if(!/^[a-f0-9]{24}$/i.test(id))notFound();setRequestLocale(locale);return <PatientBookingDetail id={id}/>; }
