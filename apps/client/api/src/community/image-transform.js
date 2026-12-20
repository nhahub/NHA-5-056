const crypto=require('node:crypto');
const {id}=require('./policy');
function imageKeys(uploadId,existing){
 id(uploadId);
 const key=existing||`posts/${crypto.randomUUID()}.webp`;
 if(!/^posts\/[a-f0-9-]{36}\.webp$/i.test(key))throw Error('Invalid object key');
 return {key,thumbKey:key.replace(/\.webp$/,'-320.webp'),feedKey:key.replace(/\.webp$/,'-768.webp')};
}
async function* optimizeImage(input,sharp=require('sharp')){
 const source=sharp(input,{limitInputPixels:24000000,failOn:'error',animated:false});
 const meta=await source.metadata();
 if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1||!meta.width||!meta.height)throw Error('Unsupported image');
 for(const size of [1600,768,320]){
  const {data,info}=await source.clone().rotate().resize({width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer({resolveWithObject:true});
  if(data.length>1500000)throw Error('Optimized image exceeds limit');
  yield {size,data,info};
 }
}
module.exports={imageKeys,optimizeImage};
