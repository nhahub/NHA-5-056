import '@/features/landing/styles/landing.css';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactPage } from '@/features/landing/components/MarketingPages';
export async function generateMetadata({ params }) { const {locale}=await params; return {title:locale==='ar'?'تواصل معنا':'Contact us'}; }
export default async function Page({params}) { const {locale}=await params; setRequestLocale(locale); const t=await getTranslations({locale,namespace:'public'}); const faq=[1,2,3,4].map(i=>({q:t(`faq.q${i}.q`),a:t(`faq.q${i}.a`)})); return <ContactPage locale={locale} faq={faq}/>; }
