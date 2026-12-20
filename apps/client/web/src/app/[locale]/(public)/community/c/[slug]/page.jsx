import {notFound} from 'next/navigation';
import {cache} from 'react';
import {setRequestLocale} from 'next-intl/server';
import {SiteFooter} from '@/features/site/components/SiteFooter';
import {CommunityFeed} from '@/features/community/Community';
import {enabled,getCommunity} from '@/features/community/server';
import {getPathname} from '@/i18n/navigation';
const category=cache(async slug=>{if(!enabled||! /^[a-z0-9-]{1,50}$/.test(slug))notFound();const rows=await getCommunity('/categories');const result=rows.find(x=>x.slug===slug);if(!result)notFound();return result;});
export async function generateMetadata({params}){const {locale,slug}=await params,c=await category(slug);return {title:locale==='ar'?c.nameAr:c.nameEn,alternates:{canonical:getPathname({href:`/community/c/${slug}`,locale})},robots:{index:true,follow:true}};}
export default async function Page({params}){const {locale,slug}=await params;setRequestLocale(locale);await category(slug);const initial=await getCommunity('/posts',{category:slug,limit:12});return <><CommunityFeed key={slug} initial={initial} initialCategory={slug}/><SiteFooter locale={locale}/></>;}
