import {setRequestLocale} from 'next-intl/server';
import {ReceivedReviews} from '@/features/feedback/Feedback';
export default async function Page({params}){const {locale}=await params;setRequestLocale(locale);return <ReceivedReviews />;}
