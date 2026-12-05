export function orderedMessages(pages=[]) {
  // API pages are internally chronological but the newest page arrives first.
  const messages=new Map();
  for(const page of [...pages].reverse()) for(const message of page.messages) messages.set(String(message.id),message);
  return [...messages.values()];
}
export const unreadKey=role=>role==='patient'?['patient','unread-messages']:['chat','unread'];
export const chatKeys={inbox:(scope,page,search)=>['chat','inbox',scope,page,search],conversation:id=>['chat','conversation',id],booking:id=>['chat','booking',id],messages:id=>['chat','messages',id]};
export const isSessionFailure=error=>[401,403].includes(error?.status)||['SESSION_EXPIRED','SESSION_ENDED','SESSION_CHANGED','UNAUTHORIZED'].includes(error?.code);
export const receiptState=message=>message.readAt?'read':message.deliveredAt?'delivered':'sent';
export const batches=(ids,size=100)=>Array.from({length:Math.ceil(ids.length/size)},(_,i)=>ids.slice(i*size,(i+1)*size));

export function messageKey(crypto=globalThis.crypto){
  if(crypto?.randomUUID)return crypto.randomUUID();
  if(!crypto?.getRandomValues)throw Error('Secure random source unavailable');
  const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
export const systemBody='تم تأكيد الحجز. تقدروا تتواصلوا هنا.';
