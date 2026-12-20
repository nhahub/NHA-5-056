import {Avatar,AvatarFallback,AvatarImage} from '@/components/ui/avatar';
import {getInitials} from '@/lib/format';
export function IdentityAvatar({name,photoUrl,className='h-9 w-9'}:{name?:string|null;photoUrl?:string|null;className?:string}){
  let src:string|undefined;
  try{if(photoUrl){const url=new URL(photoUrl);if((url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))&&!url.username&&!url.password)src=url.href;}}catch{/* invalid or unavailable image */}
  return <Avatar aria-hidden="true" className={`shrink-0 ${className}`}>
    {src&&<AvatarImage key={src} src={src} alt="" referrerPolicy="no-referrer"/>}<AvatarFallback>{getInitials(name||'')}</AvatarFallback>
  </Avatar>;
}
