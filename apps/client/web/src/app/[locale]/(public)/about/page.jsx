import '@/features/landing/styles/landing.css';
import { setRequestLocale } from 'next-intl/server';
import { AboutPage } from '@/features/landing/components/MarketingPages';
export async function generateMetadata({ params }) { const {locale}=await params; return {title:locale==='ar'?'من نحن':'About us'}; }
export default async function Page({params}) { const {locale}=await params; setRequestLocale(locale); return <AboutPage locale={locale}/>; }
