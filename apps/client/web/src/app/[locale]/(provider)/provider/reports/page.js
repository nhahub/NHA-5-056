import {setRequestLocale} from 'next-intl/server';
import {ReportsList} from '@/features/feedback/Feedback';
export default async function Page({params}){const {locale}=await params;setRequestLocale(locale);return <ReportsList role="provider"/>;}
