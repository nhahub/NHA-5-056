'use client';
import {useState} from 'react';
import {photoSrc} from '@/features/provider/lib/photo';
function Photo({src,size,name}){const [failed,setFailed]=useState(false);return failed?<span className="font-bold">{name?.slice(0,1)||'T'}</span>:<img src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>;}
export function Avatar({author,size=44}){const src=photoSrc(author?.photo);return <span className="cm-avatar" style={{width:size,height:size}}>{src?<Photo key={src} src={src} size={size} name={author?.name}/>:<span className="font-bold">{author?.name?.slice(0,1)||'T'}</span>}</span>;}
