import {notFound} from 'next/navigation';
import {cache} from 'react';
import {setRequestLocale} from 'next-intl/server';
import {SiteFooter} from '@/features/site/components/SiteFooter';
import {CommunityPost} from '@/features/community/Community';
import {enabled,getCommunity} from '@/features/community/server';
import {SITE_URL} from '@/lib/site';
import {getPathname} from '@/i18n/navigation';
const read=cache(async id=>{if(!enabled||! /^[a-f\d]{24}$/i.test(id))notFound();try{return await getCommunity(`/posts/${id}`);}catch(e){if(e.status===404)notFound();throw e;}});
export async function generateMetadata({params}){const {id}=await params;const p=await read(id);const canonical=getPathname({href:`/community/post/${id}`,locale:p.language});return {title:p.title,description:p.excerpt,alternates:{canonical},robots:{index:!!p.indexable,follow:true},openGraph:{type:'article',title:p.title,description:p.excerpt,url:canonical,images:p.images.map(i=>({url:i.url,width:i.width,height:i.height,alt:p.title}))}};}
export default async function Page({params}){const {locale,id}=await params;setRequestLocale(locale);const p=await read(id);const canonical=SITE_URL+getPathname({href:`/community/post/${id}`,locale:p.language});const structured={'@context':'https://schema.org','@type':'DiscussionForumPosting',headline:p.title,text:p.content,datePublished:p.createdAt,dateModified:p.updatedAt,url:canonical,author:{'@type':'Person',name:p.author.name},interactionStatistic:{'@type':'InteractionCounter',interactionType:{'@type':'LikeAction'},userInteractionCount:p.likeCount}};return <>{p.indexable&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,'\\u003c')}}/>}<CommunityPost initial={p} id={id}/><SiteFooter locale={locale}/></>;}
