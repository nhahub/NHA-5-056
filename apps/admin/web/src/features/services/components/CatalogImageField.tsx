import {useId,useState} from 'react';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Button} from '@/components/ui/button';
import {useAdminLocale} from '../i18n';
import {useUploadCatalogMediaMutation} from '../api/endpoints';
import {queryErrorMessage} from '@/lib/queryError';

export function CatalogImageField({value,onChange,disabled,onBusy}:{value:string;onChange:(url:string)=>void;disabled?:boolean;onBusy:(busy:boolean)=>void}) {
  const {t}=useAdminLocale();
  const id=useId();const [upload]=useUploadCatalogMediaMutation();const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [failed,setFailed]=useState('');
  let preview='';try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)preview=u.href;}catch{/* not a usable URL */}
  async function select(file?:File){
    if(!file||busy||disabled)return;setError('');
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>5*1024*1024){setError(t('Choose JPEG, PNG or WebP, up to 5 MB.','اختر صورة JPEG أو PNG أو WebP بحد أقصى 5 ميجابايت.'));return;}
    setBusy(true);onBusy(true);
    try{const result=await upload(file).unwrap();onChange(result.data.imageUrl);setFailed('');}
    catch(e){setError(queryErrorMessage(e,t('Image upload failed.','تعذر رفع الصورة.')));}
    finally{setBusy(false);onBusy(false);}
  }
  return <div className="space-y-2 rounded-xl border p-3">
    <Label htmlFor={id}>{t('Catalog image (optional)','صورة الكتالوج (اختياري)')}</Label>
    <p className="text-xs text-muted-foreground">{t('Image becomes public on upload, before saving the catalog item. Never upload IDs, patient photos or private documents. JPEG, PNG, WebP · 5 MB.','الصورة تصبح عامة فور رفعها وقبل حفظ العنصر. لا ترفع بطاقة أو صور مرضى أو مستندات خاصة. الحد 5 ميجابايت.')}</p>
    {preview&&failed!==preview&&<img src={preview} onError={()=>setFailed(preview)} alt="" referrerPolicy="no-referrer" className="h-24 w-full rounded-lg border object-contain"/>}
    <Input id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled||busy} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void select(file);}}/>
    <Label htmlFor={`${id}-url`}>{t('Or use an HTTPS image URL','أو استخدم رابط صورة HTTPS')}</Label>
    <Input id={`${id}-url`} type="url" maxLength={500} value={value} disabled={disabled||busy} onChange={e=>{onChange(e.target.value);setFailed('');}} placeholder="https://…"/>
    {value&&<Button type="button" variant="outline" size="sm" disabled={disabled||busy} onClick={()=>onChange('')}>{t('Remove image','إزالة الصورة')}</Button>}
    {busy&&<p role="status" className="text-sm">{t('Optimizing and uploading…','جارٍ تحسين الصورة ورفعها…')}</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
