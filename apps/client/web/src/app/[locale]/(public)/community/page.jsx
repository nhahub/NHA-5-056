import {notFound} from 'next/navigation';
import {setRequestLocale} from 'next-intl/server';
import {SiteFooter} from '@/features/site/components/SiteFooter';
import {CommunityFeed} from '@/features/community/Community';
import {enabled,getCommunity} from '@/features/community/server';
import {copy} from '@/features/community/copy';
import {getPathname} from '@/i18n/navigation';
export async function generateMetadata({params,searchParams}){const {locale}=await params;const q=await searchParams;const t=copy(locale);return {title:t.community,description:t.intro,alternates:{canonical:getPathname({href:'/community',locale})},robots:{index:enabled&&!Object.keys(q).length,follow:true}};}
export default async function Page({params,searchParams}){if(!enabled)notFound();const {locale}=await params;setRequestLocale(locale);const q=await searchParams;const provider=typeof q.provider==='string'&&/^[a-f\d]{24}$/i.test(q.provider)?q.provider:undefined;let initial;try{initial=await getCommunity('/posts',{limit:12,providerId:provider});}catch{}return <><CommunityFeed key={provider||'all'} initial={initial} initialProvider={provider}/><SiteFooter locale={locale}/></>;}
