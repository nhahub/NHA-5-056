import {setRequestLocale} from 'next-intl/server';
import {ReportDetail} from '@/features/feedback/Feedback';
export default async function Page({params}){const {locale,id}=await params;setRequestLocale(locale);return <ReportDetail role="provider" id={id}/>;}
