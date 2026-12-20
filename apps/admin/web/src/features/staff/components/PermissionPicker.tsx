import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useAdminLocale } from '@/features/services/i18n';
import type { StaffPermission, StaffPermissions } from '../types';
import { PERMISSION_LABELS } from '../hooks/useStaff';
const groups: {en:string;ar:string;items:StaffPermission[]}[] = [
 {en:'Staff delegation · Owner only',ar:'تفويض إدارة الموظفين · المالك فقط',items:['staff_create_admin']},
 {en:'Applications & assessments',ar:'الطلبات والتقييمات',items:['provider_applications','service_applications','practical_exams','interviews']},
 {en:'Community',ar:'المجتمع',items:['community_view','community_reports','community_delete_posts','community_delete_comments','community_categories','community_lock','community_seo','community_audit']},
 {en:'Booking interventions',ar:'إجراءات استثنائية للحجوزات',items:['booking_verification_override','booking_completion_review']},
 {en:'Operations & finance',ar:'العمليات والمالية',items:['patients','bookings','reports','balance','commission','feedback','medical']},
 {en:'Legacy broad access',ar:'صلاحيات واسعة سابقة',items:['providers','services','community']}
];
const arabic: Partial<Record<StaffPermission,string>> = {
 provider_applications:'طلبات اعتماد مقدمي الخدمات',
 service_applications:'طلبات اعتماد الخدمات',
 practical_exams:'التقييمات العملية',
 interviews:'المقابلات',
 community_view:'عرض المجتمع',
 community_reports:'مراجعة بلاغات المجتمع',
 community_delete_posts:'حذف منشورات المجتمع',
 community_delete_comments:'حذف تعليقات المجتمع',
 community_categories:'إدارة تصنيفات المجتمع',
 community_lock:'قفل تعليقات المجتمع',
 community_seo:'إدارة فهرسة المجتمع',
 community_audit:'عرض سجل إدارة المجتمع',
 staff_create_admin:'إنشاء حسابات الأدمن',
 booking_verification_override:'تجاوز التحقق من بدء الزيارة',
 booking_completion_review:'مراجعة نزاعات إكمال الزيارة',
 medical:'المعلومات الطبية',
 providers:'مقدمو الخدمات (صلاحية واسعة)',services:'الخدمات (صلاحية واسعة)',community:'المجتمع (صلاحية واسعة)',patients:'المرضى',bookings:'الحجوزات',reports:'التقارير',balance:'الأرصدة',commission:'العمولات',feedback:'التقييمات والشكاوى'};
export function PermissionPicker({value,grantable,onChange}:{value:StaffPermissions;grantable:StaffPermission[];onChange:(value:StaffPermissions)=>void}) {
 const {t}=useAdminLocale();
 return <div className="space-y-3"><p className="text-xs leading-relaxed text-muted-foreground">{t('Use specific grants for least-privilege access. Legacy broad grants still include their existing workflows.','استخدم الصلاحيات المحددة لتقليل الوصول. الصلاحيات الواسعة السابقة تحتفظ بوظائفها الحالية.')}</p>{groups.map(group=>{const items=group.items.filter(p=>grantable.includes(p)||value.includes(p));if(!items.length)return null;return <fieldset key={group.en} className="rounded-xl border p-3 space-y-2"><legend className="px-2 text-xs font-semibold text-primary">{t(group.en,group.ar)}</legend><div className="grid gap-2 sm:grid-cols-2">{items.map(p=><Label key={p} className="flex min-h-10 items-start gap-2 rounded-lg p-2 hover:bg-muted/50"><Checkbox checked={value.includes(p)} disabled={!grantable.includes(p)} onCheckedChange={checked=>onChange(checked===true?[...new Set([...value,p])]:value.filter(x=>x!==p))}/><span className="leading-snug">{t(PERMISSION_LABELS[p],arabic[p]||PERMISSION_LABELS[p])}{p==='staff_create_admin'&&<span className="mt-1 block text-xs text-muted-foreground">{t('Allows this Super Admin to create Admin accounts only. Cannot be delegated.','يسمح لهذا السوبر أدمن بإنشاء حسابات أدمن فقط. لا يمكنه تفويض هذه الصلاحية.')}</span>}</span></Label>)}</div></fieldset>})}</div>;
}
