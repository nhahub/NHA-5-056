'use client';
import { useState } from 'react';
import Image from 'next/image';
import { Stethoscope } from 'lucide-react';
import { photoSrc,canOptimizePhoto } from '@/features/provider/lib/photo';
export function ServiceImage({url,className='',priority=false}){
 const src=photoSrc(url); const [failed,setFailed]=useState(null);
 return <div className={`relative overflow-hidden bg-primary-soft text-primary ${className}`}>
 {src&&failed!==src?<Image src={src} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px" unoptimized={!canOptimizePhoto(src)} preload={priority} onError={()=>setFailed(src)} className="object-cover"/>:<div className="absolute inset-0 grid place-items-center" aria-hidden="true"><Stethoscope className="size-12" strokeWidth={1.5}/></div>}
 </div>;
}
