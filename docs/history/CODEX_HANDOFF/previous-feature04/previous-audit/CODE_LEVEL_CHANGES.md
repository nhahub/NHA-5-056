# Exact source changes (excluding translation JSON, listed separately)
Read-only comparison. Original source and delivery archive remain untouched.

## package.json
```diff
--- original/package.json
+++ delivered/package.json
@@ -7,5 +7,7 @@
     "build": "next build",
     "start": "next start",
-    "lint": "eslint"
+    "lint": "eslint",
+    "test:localization": "node scripts/check-localization.cjs && node --test tests/localization.test.mjs",
+    "test:theme": "node --test tests/theme-runtime.test.mjs"
   },
   "dependencies": {
@@ -34,5 +36,6 @@
     "eslint": "^9",
     "eslint-config-next": "16.4.6",
-    "tailwindcss": "4.3.3"
+    "tailwindcss": "4.3.3",
+    "typescript": "6.0.3"
   }
 }
```


## scripts/check-localization.cjs
```diff
--- original/scripts/check-localization.cjs
+++ delivered/scripts/check-localization.cjs
@@ -0,0 +1,76 @@
+// Static source audit: literal and finite conditional translation calls, plus dynamic call inventory.
+const fs = require('node:fs');
+const path = require('node:path');
+const ts = require('typescript');
+const root = path.resolve(__dirname, '..');
+const locales = ['ar', 'en'];
+const namespaces = ['common', 'auth', 'patient', 'provider', 'public'];
+const messages = Object.fromEntries(locales.map(locale => [locale, Object.fromEntries(namespaces.map(ns => [ns, JSON.parse(fs.readFileSync(path.join(root, 'src/messages', locale, `${ns}.json`), 'utf8'))]))]));
+const errors = new Set(), dynamic = new Set();
+function leaves(obj, prefix = '') {
+  return Object.entries(obj).flatMap(([k, v]) => typeof v === 'object' && v !== null && !Array.isArray(v) ? leaves(v, `${prefix}${k}.`) : [`${prefix}${k}`]);
+}
+function get(obj, key) { return key ? key.split('.').reduce((v, k) => v?.[k], obj) : obj; }
+for (const locale of locales) {
+  for (const key of leaves(messages[locale])) {
+    if (typeof get(messages[locale], key) !== 'string' || !get(messages[locale], key).trim()) errors.add(`${locale}: invalid message ${key}`);
+    for (const other of locales) if (typeof get(messages[other], key) !== 'string') errors.add(`${other}: parity missing ${key}`);
+  }
+}
+const files = ts.sys.readDirectory(path.join(root, 'src'), ['.js', '.jsx', '.ts', '.tsx']);
+const program = ts.createProgram(files, { allowJs: true, jsx: ts.JsxEmit.Preserve, noResolve: true, noLib: true });
+const checker = program.getTypeChecker();
+function unwrap(n) { while(n && (ts.isAwaitExpression(n) || ts.isParenthesizedExpression(n))) n = n.expression; return n; }
+function strings(n) {
+  n = unwrap(n);
+  if (!n) return null;
+  if (ts.isStringLiteralLike(n)) return [n.text];
+  if (ts.isConditionalExpression(n)) { const a = strings(n.whenTrue), b = strings(n.whenFalse); return a && b ? [...a, ...b] : null; }
+  if (ts.isTemplateExpression(n)) {
+    let out = [n.head.text];
+    for (const s of n.templateSpans) { const values = strings(s.expression); if (!values) return null; out = out.flatMap(p => values.map(v => p + v + s.literal.text)); }
+    return out;
+  }
+  return null;
+}
+function translator(decl) {
+  if (!decl || !ts.isVariableDeclaration(decl)) return null;
+  const init = unwrap(decl.initializer);
+  if (!init || !ts.isCallExpression(init) || !ts.isIdentifier(init.expression)) return null;
+  if (init.expression.text === 'useBookingText') return ['common.booking'];
+  if (!['useTranslations', 'getTranslations'].includes(init.expression.text)) return null;
+  const arg = init.arguments[0];
+  if (!arg) return [''];
+  if (ts.isObjectLiteralExpression(arg)) return strings(arg.properties.find(p => p.name?.getText() === 'namespace')?.initializer) || [''];
+  return strings(arg);
+}
+let checked = 0;
+for (const sf of program.getSourceFiles()) {
+  for (const diagnostic of sf.parseDiagnostics || []) errors.add(`${path.relative(root, sf.fileName)}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
+  const loc = n => `${path.relative(root, sf.fileName)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
+  function visit(n) {
+    if (ts.isVariableDeclaration(n)) {
+      const spaces = translator(n);
+      if (spaces) for (const ns of spaces) for (const locale of locales) if (typeof get(messages[locale], ns) !== 'object') errors.add(`${loc(n)} ${locale}: missing namespace ${ns}`);
+    }
+    if (ts.isCallExpression(n)) {
+      const callee = n.expression;
+      const id = ts.isIdentifier(callee) ? callee : ts.isPropertyAccessExpression(callee) && ['rich','markup','raw'].includes(callee.name.text) ? callee.expression : null;
+      const spaces = id && ts.isIdentifier(id) && translator(checker.getSymbolAtLocation(id)?.valueDeclaration);
+      if (spaces) {
+        const keys = strings(n.arguments[0]);
+        if (!keys) dynamic.add(`${loc(n)} ${spaces.join('|')}: ${n.arguments[0]?.getText()}`);
+        else for (const ns of spaces) for (const key of keys) {
+          const full = ns ? `${ns}.${key}` : key; checked++;
+          for (const locale of locales) if (typeof get(messages[locale], full) !== 'string') errors.add(`${loc(n)} ${locale}: missing ${full}`);
+        }
+      }
+    }
+    ts.forEachChild(n, visit);
+  }
+  visit(sf);
+}
+console.log(`Checked ${checked} literal/conditional call keys in ${files.length} source files. Dynamic call sites: ${dynamic.size}.`);
+console.log([...dynamic].sort().join('\n'));
+if (errors.size) { console.error([...errors].sort().join('\n')); process.exitCode = 1; }
+else console.log('PASS: message parity, namespace existence and static call keys. Dynamic call sites require separate review.');
```


## src/app/[locale]/(patient)/patient/layout.js
```diff
--- original/src/app/[locale]/(patient)/patient/layout.js
+++ delivered/src/app/[locale]/(patient)/patient/layout.js
@@ -1,3 +1,5 @@
-import { setRequestLocale } from 'next-intl/server';
+import { getMessages, setRequestLocale } from 'next-intl/server';
+import { pickMessages } from '@/i18n/pick-messages';
+import { routing } from '@/i18n/routing';
 import { AUTH_ROUTES, HOME_ROUTES, ROLES } from '@/features/auth/constants';
 import { getServerSession } from '@/features/auth/services/auth-server';
@@ -6,15 +8,4 @@
 import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
 import { redirect } from '@/i18n/navigation';
-import arCommon from '@/messages/ar/common.json';
-import arPatient from '@/messages/ar/patient.json';
-import enCommon from '@/messages/en/common.json';
-import enPatient from '@/messages/en/patient.json';
-
-// Both languages go to the page, so the language switch is instant and in place (like the admin).
-const BUNDLES = {
-  ar: { common: arCommon, patient: arPatient },
-  en: { common: enCommon, patient: enPatient },
-};
-
 // Private workspace: never indexed.
 export const metadata = {
@@ -44,9 +35,15 @@
   }
 
+  // Load both workspace bundles through the same next-intl request configuration as all other routes.
+  const bundles = Object.fromEntries(await Promise.all(routing.locales.map(async (language) => [
+    language,
+    pickMessages(await getMessages({ locale: language }), ['common', 'patient']),
+  ])));
+
   return (
     <PatientShell
       user={{ id: user.id, fullName: user.fullName, email: user.email }}
       initialLocale={locale}
-      bundles={BUNDLES}
+      bundles={bundles}
     >
       {children}
```


## src/app/[locale]/layout.js
```diff
--- original/src/app/[locale]/layout.js
+++ delivered/src/app/[locale]/layout.js
@@ -10,4 +10,5 @@
 import { cn } from '@/lib/utils/cn';
 import AppProviders from '@/providers/AppProviders';
+import { ThemeBootstrap } from '@/providers/theme/ThemeBootstrap';
 
 export const viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#FBFBFC' }, { media: '(prefers-color-scheme: dark)', color: '#031416' }] };
@@ -47,4 +48,5 @@
     <html lang={locale} dir={dir} className={plexArabic.variable} suppressHydrationWarning>
       <body className={cn(plexArabic.className, tokens.page, tokens.text, 'antialiased')}>
+        <ThemeBootstrap />
         <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ['common'])}>
           <AppProviders dir={dir}>{children}</AppProviders>
```


## src/components/layout/ThemeToggle.jsx
```diff
--- original/src/components/layout/ThemeToggle.jsx
+++ delivered/src/components/layout/ThemeToggle.jsx
@@ -2,5 +2,5 @@
 
 import { Moon, Sun } from 'lucide-react';
-import { useTheme } from 'next-themes';
+import { useTheme } from '@/providers/theme/ThemeProvider';
 import { useTranslations } from 'next-intl';
 import { Button } from '@/components/ui/Button';
```


## src/features/auth/components/GoogleButton.jsx
```diff
--- original/src/features/auth/components/GoogleButton.jsx
+++ delivered/src/features/auth/components/GoogleButton.jsx
@@ -4,5 +4,5 @@
 import { GoogleLogin } from '@react-oauth/google';
 import { useLocale, useTranslations } from 'next-intl';
-import { useTheme } from 'next-themes';
+import { useTheme } from '@/providers/theme/ThemeProvider';
 import { Button } from '@/components/ui/Button';
 import { tokens } from '@/components/ui/tokens';
```


## src/features/booking/components/BookingChat.jsx
```diff
--- original/src/features/booking/components/BookingChat.jsx
+++ delivered/src/features/booking/components/BookingChat.jsx
@@ -15,8 +15,8 @@
   useEffect(()=>{ if(expanded && cid && last) bookingApi.read(cid).then(()=>qc.invalidateQueries({queryKey:['patient','unread-messages']})).catch(()=>{}); },[expanded,cid,last,qc]);
   const send=useMutation({mutationFn:text=>bookingApi.send(cid,text),onSuccess:()=>{setBody('');qc.invalidateQueries({queryKey:['booking','messages',cid]});}});
-  return <section className={cardClass}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{t('Booking conversation','محادثة الحجز')}</h2><Button size="sm" variant="secondary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?t('Hide','إخفاء'):t('Open chat','فتح المحادثة')}</Button></div>
+  return <section className={cardClass}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{t('bookingConversation')}</h2><Button size="sm" variant="secondary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?t('hide'):t('openChat')}</Button></div>
     {expanded && <div className="mt-4 space-y-3"><BookingQueryState query={conversation}><BookingQueryState query={messages}>
-      <div role="log" aria-live="polite" className="max-h-96 space-y-3 overflow-y-auto">{messages.data?.length ? messages.data.map(m=><div key={m.id} className={`max-w-[90%] rounded-xl p-3 ${m.mine?'ms-auto bg-primary-soft':'bg-surface-secondary'}`}><p className="text-xs font-semibold">{m.senderRole==='system'?t('System','النظام'):m.mine?t('You','أنت'):conversation.data?.other?.name || t('Other participant','الطرف الآخر')}</p><p className="whitespace-pre-wrap break-words text-sm">{m.body}</p><p className="mt-1 text-xs text-content-muted"><Appointment at={m.createdAt}/></p></div>) : <p>{t('No messages yet.','لا توجد رسائل بعد.')}</p>}</div>
-      {conversation.data?.canSend ? <form className="space-y-2" onSubmit={e=>{e.preventDefault();if(body.trim())send.mutate(body.trim());}}><Textarea aria-label={t('Message','رسالة')} value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} required/><Button loading={send.isPending} disabled={!body.trim()} type="submit">{t('Send','إرسال')}</Button>{send.isError && <Alert tone="error">{send.error.message}</Alert>}</form>:<Alert tone="info">{t('This conversation is read-only.','هذه المحادثة للقراءة فقط.')}</Alert>}
+      <div role="log" aria-live="polite" className="max-h-96 space-y-3 overflow-y-auto">{messages.data?.length ? messages.data.map(m=><div key={m.id} className={`max-w-[90%] rounded-xl p-3 ${m.mine?'ms-auto bg-primary-soft':'bg-surface-secondary'}`}><p className="text-xs font-semibold">{m.senderRole==='system'?t('system'):m.mine?t('you'):conversation.data?.other?.name || t('otherParticipant')}</p><p className="whitespace-pre-wrap break-words text-sm">{m.body}</p><p className="mt-1 text-xs text-content-muted"><Appointment at={m.createdAt}/></p></div>) : <p>{t('noMessagesYet')}</p>}</div>
+      {conversation.data?.canSend ? <form className="space-y-2" onSubmit={e=>{e.preventDefault();if(body.trim())send.mutate(body.trim());}}><Textarea aria-label={t('message')} value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} required/><Button loading={send.isPending} disabled={!body.trim()} type="submit">{t('send')}</Button>{send.isError && <Alert tone="error">{send.error.message}</Alert>}</form>:<Alert tone="info">{t('thisConversationIsReadOnly')}</Alert>}
     </BookingQueryState></BookingQueryState></div>}
   </section>;
```


## src/features/booking/components/BookingNotifications.jsx
```diff
--- original/src/features/booking/components/BookingNotifications.jsx
+++ delivered/src/features/booking/components/BookingNotifications.jsx
@@ -12,4 +12,4 @@
   const q=useQuery({queryKey:['booking','notifications',role,page],queryFn:()=>apiRequest(`/notifications?page=${page}&limit=20`),refetchInterval:20000});
   const mark=useMutation({mutationFn:id=>apiRequest(`/notifications/${encodeURIComponent(id)}/read`,{method:'PATCH'}),onSuccess:()=>{qc.invalidateQueries({queryKey:['booking','notifications']});qc.invalidateQueries({queryKey:['patient','notifications']});}});
-  return <div className="mx-auto max-w-[920px] space-y-4 px-4 py-6 sm:px-6"><h1 className="text-2xl font-semibold">{t('Notifications','الإشعارات')}</h1><BookingQueryState query={q} empty={!q.data?.data?.length}><ul className="space-y-3">{q.data?.data?.map(n=><li key={n._id} className={cardClass}><div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold">{locale==='ar'?n.title:n.titleEn||n.title}</h2>{!n.isRead && <span className="text-xs text-primary">{t('Unread','غير مقروء')}</span>}</div><p className="mt-2 text-sm whitespace-pre-wrap break-words">{locale==='ar'?n.body:n.bodyEn||n.body}</p><p className="mt-1 text-xs"><Appointment at={n.createdAt}/></p><div className="mt-3 flex flex-wrap gap-2">{!n.isRead&&<Button size="sm" variant="secondary" loading={mark.isPending&&mark.variables===n._id} onClick={()=>mark.mutate(n._id)}>{t('Mark as read','تحديد كمقروء')}</Button>}{n.referenceType==='booking'&&n.referenceId&&<Link className={buttonVariants({size:'sm',variant:'secondary'})} href={role==='provider'?`/provider/visits/${n.referenceId}`:`/patient/bookings/${n.referenceId}`}>{t('Open booking','فتح الحجز')}</Link>}{n.referenceType==='request'&&<Link className={buttonVariants({size:'sm',variant:'secondary'})} href={role==='provider'?'/provider/requests':'/patient/requests'}>{t('Open requests','فتح الطلبات')}</Link>}</div></li>)}</ul></BookingQueryState>{mark.isError&&<Alert tone="error">{mark.error.message}</Alert>}<Pager page={page} setPage={setPage} pagination={q.data?.pagination}/></div>;
+  return <div className="mx-auto max-w-[920px] space-y-4 px-4 py-6 sm:px-6"><h1 className="text-2xl font-semibold">{t('notifications')}</h1><BookingQueryState query={q} empty={!q.data?.data?.length}><ul className="space-y-3">{q.data?.data?.map(n=><li key={n._id} className={cardClass}><div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold">{locale==='ar'?n.title:n.titleEn||n.title}</h2>{!n.isRead && <span className="text-xs text-primary">{t('unread')}</span>}</div><p className="mt-2 text-sm whitespace-pre-wrap break-words">{locale==='ar'?n.body:n.bodyEn||n.body}</p><p className="mt-1 text-xs"><Appointment at={n.createdAt}/></p><div className="mt-3 flex flex-wrap gap-2">{!n.isRead&&<Button size="sm" variant="secondary" loading={mark.isPending&&mark.variables===n._id} onClick={()=>mark.mutate(n._id)}>{t('markAsRead')}</Button>}{n.referenceType==='booking'&&n.referenceId&&<Link className={buttonVariants({size:'sm',variant:'secondary'})} href={role==='provider'?`/provider/visits/${n.referenceId}`:`/patient/bookings/${n.referenceId}`}>{t('openBooking')}</Link>}{n.referenceType==='request'&&<Link className={buttonVariants({size:'sm',variant:'secondary'})} href={role==='provider'?'/provider/requests':'/patient/requests'}>{t('openRequests')}</Link>}</div></li>)}</ul></BookingQueryState>{mark.isError&&<Alert tone="error">{mark.error.message}</Alert>}<Pager page={page} setPage={setPage} pagination={q.data?.pagination}/></div>;
 }
```


## src/features/booking/components/BookingParts.jsx
```diff
--- original/src/features/booking/components/BookingParts.jsx
+++ delivered/src/features/booking/components/BookingParts.jsx
@@ -1,4 +1,4 @@
 'use client';
-import { useLocale } from 'next-intl';
+import { useLocale, useTranslations } from 'next-intl';
 import { Button } from '@/components/ui/Button';
 import { Alert } from '@/components/ui/Alert';
@@ -8,19 +8,19 @@
 import { ListSkeleton } from '@/features/provider/components/common/Skeletons';
 import { pickLocalized } from '@/features/provider/lib/catalog';
-export function useBookingText() { const ar = useLocale() === 'ar'; return (en, arabic) => ar ? arabic : en; }
+export function useBookingText() { return useTranslations('common.booking'); }
 export const cardClass = cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border);
 export function BookingQueryState({ query, children, empty = false }) {
   const t = useBookingText();
   if (query.isPending) return <ListSkeleton rows={2} />;
-  if (query.isError) return <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={() => query.refetch()}>{t('Retry', 'إعادة المحاولة')}</Button>}>{query.error?.message || t('Could not load data.', 'تعذر تحميل البيانات.')}</Alert>;
-  if (empty) return <p className={cn(cardClass, tokens.textSecondary)}>{t('Nothing to show yet.', 'لا توجد بيانات حتى الآن.')}</p>;
+  if (query.isError) return <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={() => query.refetch()}>{t('retry')}</Button>}>{query.error?.message || t('couldNotLoadData')}</Alert>;
+  if (empty) return <p className={cn(cardClass, tokens.textSecondary)}>{t('nothingToShowYet')}</p>;
   return children;
 }
 export function BookingStatus({ status }) {
   const t = useBookingText();
-  const labels = { open: ['Open', 'مفتوح'], assigned: ['Assigned', 'تم الاختيار'], sent: ['Pending selection', 'بانتظار الاختيار'], accepted: ['Accepted', 'مقبول'], closed: ['Not selected / closed', 'لم يتم الاختيار / مغلق'], rejected: ['Rejected', 'مرفوض'], withdrawn: ['Withdrawn', 'مسحوب'], locked: ['Locked', 'مغلق'], confirmed: ['Confirmed', 'مؤكد'], upcoming: ['Upcoming', 'قادم'], pending_provider: ['Pending provider', 'بانتظار مقدم الخدمة'], provider_on_the_way: ['On the way', 'في الطريق'], arrived: ['Arrived', 'وصل'], in_progress: ['In progress', 'قيد التنفيذ'], completed: ['Completed', 'مكتمل'], cancelled: ['Cancelled', 'ملغي'], provider_rejected: ['Provider rejected', 'رفض مقدم الخدمة'], expired: ['Expired', 'منتهي'] };
-  return <StatusBadge tone={['accepted','confirmed','assigned','completed'].includes(status) ? 'success' : ['open','sent','in_progress'].includes(status) ? 'brand' : 'neutral'}>{labels[status] ? t(...labels[status]) : status || '—'}</StatusBadge>;
+  
+  return <StatusBadge tone={['accepted','confirmed','assigned','completed'].includes(status) ? 'success' : ['open','sent','in_progress'].includes(status) ? 'brand' : 'neutral'}>{status ? t(`status.${status}`) : '—'}</StatusBadge>;
 }
 export function ServiceLabel({ service, fallback }) { const locale = useLocale(); return pickLocalized(service?.nameAr, service?.nameEn, locale) || service?.title || fallback || '—'; }
 export function Appointment({ at }) { const locale = useLocale(); const date = at && new Date(at); return date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(date) : '—'; }
-export function Pager({ page, setPage, pagination }) { const t = useBookingText(); return <div className="flex items-center justify-between gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Previous','السابق')}</Button><span>{page} / {Math.max(1,pagination?.pages || 1)}</span><Button size="sm" variant="secondary" disabled={page >= (pagination?.pages || 1)} onClick={() => setPage(page + 1)}>{t('Next','التالي')}</Button></div>; }
+export function Pager({ page, setPage, pagination }) { const t = useBookingText(); return <div className="flex items-center justify-between gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('previous')}</Button><span>{page} / {Math.max(1,pagination?.pages || 1)}</span><Button size="sm" variant="secondary" disabled={page >= (pagination?.pages || 1)} onClick={() => setPage(page + 1)}>{t('next')}</Button></div>; }
```


## src/features/booking/components/PatientBookingDetail.jsx
```diff
--- original/src/features/booking/components/PatientBookingDetail.jsx
+++ delivered/src/features/booking/components/PatientBookingDetail.jsx
@@ -22,6 +22,6 @@
   return (
     <main className="mx-auto max-w-[880px] space-y-5 px-4 py-8 sm:px-6">
-      <Link href="/patient/bookings" className={buttonVariants({variant:'ghost',size:'sm'})}><ChevronLeft aria-hidden="true" size={17} className="rtl:rotate-180" strokeWidth={1.75}/>{t('My bookings','حجوزاتي')}</Link>
-      <header><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('Booking details','تفاصيل الحجز')}</h1><p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('Appointment information and visit progress.','معلومات الموعد وحالة الزيارة.')}</p></header>
+      <Link href="/patient/bookings" className={buttonVariants({variant:'ghost',size:'sm'})}><ChevronLeft aria-hidden="true" size={17} className="rtl:rotate-180" strokeWidth={1.75}/>{t('myBookings')}</Link>
+      <header><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('bookingDetails')}</h1><p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('appointmentInformationAndVisitProgress')}</p></header>
       <BookingQueryState query={query}>
         {b && <>
@@ -29,14 +29,14 @@
             <div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-xl font-semibold"><ServiceLabel service={b.catalogId || b.serviceId}/></h2><BookingStatus status={b.status}/></div>
             <div className={cn('flex flex-wrap items-center justify-between gap-3 border-y py-4', tokens.border)}>
-              <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={b.providerId?.fullName} photoUrl={b.providerId?.photoUrl} size={60}/><div className="min-w-0"><p className={cn('text-xs', tokens.textMuted)}>{t('Assigned healthcare provider','مقدم الرعاية المعين')}</p><p className="break-words text-base font-semibold">{b.providerId?.fullName || '—'}</p>{typeof b.providerId?.yearsOfExperience === 'number' && <p className={cn('text-sm',tokens.textSecondary)}>{b.providerId.yearsOfExperience} {t('years of experience','سنوات خبرة')}</p>}</div></div>
-              {b.providerId?._id && <Link className={buttonVariants({variant:'secondary',size:'sm'})} href={`/providers/${b.providerId._id}`}>{t('View profile','عرض الملف الشخصي')}</Link>}
+              <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={b.providerId?.fullName} photoUrl={b.providerId?.photoUrl} size={60}/><div className="min-w-0"><p className={cn('text-xs', tokens.textMuted)}>{t('assignedHealthcareProvider')}</p><p className="break-words text-base font-semibold">{b.providerId?.fullName || '—'}</p>{typeof b.providerId?.yearsOfExperience === 'number' && <p className={cn('text-sm',tokens.textSecondary)}>{b.providerId.yearsOfExperience} {t('yearsOfExperience')}</p>}</div></div>
+              {b.providerId?._id && <Link className={buttonVariants({variant:'secondary',size:'sm'})} href={`/providers/${b.providerId._id}`}>{t('viewProfile')}</Link>}
             </div>
             <dl className="grid gap-3 sm:grid-cols-2">
-              <Detail icon={CalendarDays} label={t('Appointment · Cairo time','الموعد · توقيت القاهرة')}><Appointment at={b.scheduledAt}/></Detail>
-              <Detail icon={Clock3} label={t('Expected duration','المدة المتوقعة')}>{b.durationMinutes} {t('minutes','دقيقة')}</Detail>
-              <Detail icon={Wallet} label={t('Agreed price','السعر المتفق عليه')}><span dir="ltr">{b.priceSnapshot} {b.currencySnapshot || 'EGP'}</span></Detail>
-              <Detail icon={MapPin} label={t('Visit address','عنوان الزيارة')}>{[b.address?.street,b.address?.buildingNumber,b.address?.apartmentNumber,b.address?.city,b.address?.governorate].filter(Boolean).join(', ') || '—'}</Detail>
+              <Detail icon={CalendarDays} label={t('appointmentCairoTime')}><Appointment at={b.scheduledAt}/></Detail>
+              <Detail icon={Clock3} label={t('expectedDuration')}>{b.durationMinutes} {t('minutes')}</Detail>
+              <Detail icon={Wallet} label={t('agreedPrice')}><span dir="ltr">{b.priceSnapshot} {b.currencySnapshot || 'EGP'}</span></Detail>
+              <Detail icon={MapPin} label={t('visitAddress')}>{[b.address?.street,b.address?.buildingNumber,b.address?.apartmentNumber,b.address?.city,b.address?.governorate].filter(Boolean).join(', ') || '—'}</Detail>
             </dl>
-            {b.cancellationReason && <p className={cn('rounded-xl p-3 text-sm', tokens.surfaceAlt)}>{t('Cancellation reason','سبب الإلغاء')}: {b.cancellationReason}</p>}
+            {b.cancellationReason && <p className={cn('rounded-xl p-3 text-sm', tokens.surfaceAlt)}>{t('cancellationReason')}: {b.cancellationReason}</p>}
           </section>
           {['confirmed','upcoming','provider_on_the_way','arrived','in_progress','completed','cancelled'].includes(b.status) && <BookingChat bookingId={id}/>}
```


## src/features/booking/components/PatientBookings.jsx
```diff
--- original/src/features/booking/components/PatientBookings.jsx
+++ delivered/src/features/booking/components/PatientBookings.jsx
@@ -21,5 +21,5 @@
     refetchInterval: 20000,
   });
-  const tabs = [{ id: 'active', label: t('Active & upcoming', 'الحالية والقادمة') }, { id: 'history', label: t('History', 'السجل') }, { id: 'all', label: t('All bookings', 'كل الحجوزات') }];
+  const tabs = [{ id: 'active', label: t('activeUpcoming') }, { id: 'history', label: t('history') }, { id: 'all', label: t('allBookings') }];
   return (
     <main className="mx-auto max-w-[1040px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
@@ -27,9 +27,9 @@
         <div className="flex min-w-0 items-start gap-4">
           <span className={cn('hidden size-12 shrink-0 items-center justify-center rounded-xl sm:flex', tokens.fillBrandSoft, tokens.textBrand)}><CalendarDays aria-hidden="true" size={23} strokeWidth={1.75}/></span>
-          <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('My bookings', 'حجوزاتي')}</h1><p className={cn('mt-2 max-w-lg text-sm leading-6', tokens.textSecondary)}>{t('Manage your home healthcare appointments, follow visit progress and review your booking history.', 'تابع مواعيد الرعاية الصحية المنزلية وحالة الزيارات وسجل الحجوزات.')}</p></div>
+          <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('myBookings')}</h1><p className={cn('mt-2 max-w-lg text-sm leading-6', tokens.textSecondary)}>{t('manageYourHomeHealthcareAppointmentsFollowVisitProgressAndReviewYourBookingHistory')}</p></div>
         </div>
-        <Button size="sm" variant="secondary" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw aria-hidden="true" className={cn('size-4', query.isFetching && 'animate-spin')} strokeWidth={1.75}/>{t('Refresh', 'تحديث')}</Button>
+        <Button size="sm" variant="secondary" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw aria-hidden="true" className={cn('size-4', query.isFetching && 'animate-spin')} strokeWidth={1.75}/>{t('refresh')}</Button>
       </header>
-      <div className={cn('flex flex-wrap items-center gap-2 border-b pb-3', tokens.border)} aria-label={t('Filter bookings', 'تصفية الحجوزات')}>
+      <div className={cn('flex flex-wrap items-center gap-2 border-b pb-3', tokens.border)} aria-label={t('filterBookings')}>
         {tabs.map(tab => <Button key={tab.id} variant={scope === tab.id ? 'primary' : 'ghost'} size="sm" aria-pressed={scope === tab.id} onClick={() => { setScope(tab.id); setPage(1); }}>{tab.label}</Button>)}
       </div>
@@ -39,7 +39,7 @@
             <li key={b._id} className={cn(cardClass, 'flex min-w-0 flex-col gap-4')}>
               <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="min-w-0 break-words text-lg font-semibold"><ServiceLabel service={b.catalogId || b.serviceId}/></h2><BookingStatus status={b.status}/></div>
-              <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={b.providerId?.fullName} photoUrl={b.providerId?.photoUrl} size={46}/><div className="min-w-0"><p className={cn('text-xs', tokens.textMuted)}>{t('Healthcare provider', 'مقدم الرعاية الصحية')}</p><p className="break-words text-sm font-medium">{b.providerId?.fullName || '—'}</p></div></div>
-              <div className={cn('flex flex-wrap items-start justify-between gap-3 rounded-xl p-3 text-sm', tokens.surfaceAlt)}><div className="flex min-w-0 gap-2"><Clock3 aria-hidden="true" size={18} strokeWidth={1.75}/><div><p className={cn('text-xs', tokens.textMuted)}>{t('Appointment · Cairo time','الموعد · توقيت القاهرة')}</p><p className="mt-1 font-medium"><Appointment at={b.scheduledAt}/></p></div></div><div><p className={cn('text-xs', tokens.textMuted)}>{t('Agreed price','السعر المتفق عليه')}</p><p className="mt-1 font-semibold" dir="ltr">{b.priceSnapshot} {b.currencySnapshot || 'EGP'}</p></div></div>
-              <Link href={`/patient/bookings/${b._id}`} className={cn(buttonVariants({ variant: 'secondary', size: 'md' }), 'mt-auto justify-between')}><span>{t('Booking details','تفاصيل الحجز')}</span><ChevronRight aria-hidden="true" size={17} className="rtl:rotate-180" strokeWidth={1.75}/></Link>
+              <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={b.providerId?.fullName} photoUrl={b.providerId?.photoUrl} size={46}/><div className="min-w-0"><p className={cn('text-xs', tokens.textMuted)}>{t('healthcareProvider')}</p><p className="break-words text-sm font-medium">{b.providerId?.fullName || '—'}</p></div></div>
+              <div className={cn('flex flex-wrap items-start justify-between gap-3 rounded-xl p-3 text-sm', tokens.surfaceAlt)}><div className="flex min-w-0 gap-2"><Clock3 aria-hidden="true" size={18} strokeWidth={1.75}/><div><p className={cn('text-xs', tokens.textMuted)}>{t('appointmentCairoTime')}</p><p className="mt-1 font-medium"><Appointment at={b.scheduledAt}/></p></div></div><div><p className={cn('text-xs', tokens.textMuted)}>{t('agreedPrice')}</p><p className="mt-1 font-semibold" dir="ltr">{b.priceSnapshot} {b.currencySnapshot || 'EGP'}</p></div></div>
+              <Link href={`/patient/bookings/${b._id}`} className={cn(buttonVariants({ variant: 'secondary', size: 'md' }), 'mt-auto justify-between')}><span>{t('bookingDetails')}</span><ChevronRight aria-hidden="true" size={17} className="rtl:rotate-180" strokeWidth={1.75}/></Link>
             </li>
           ))}
```


## src/features/booking/components/PatientOffers.jsx
```diff
--- original/src/features/booking/components/PatientOffers.jsx
+++ delivered/src/features/booking/components/PatientOffers.jsx
@@ -20,17 +20,17 @@
   const open = query.data?.request?.status === 'open' && request.status === 'open' && !confirmed && (!request.expiresAt || new Date(request.expiresAt) > new Date());
   return <div className="space-y-3">
-    <Button size="sm" variant="secondary" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? t('Hide offers','إخفاء العروض') : t('Review provider offers','مراجعة عروض مقدمي الخدمة')} ({request.offersCount || 0})</Button>
-    {confirmed && <Alert tone="success">{t('Booking confirmed.','تم تأكيد الحجز.')} <Link className="underline" href={`/patient/bookings/${confirmed}`}>{t('View booking','عرض الحجز')}</Link></Alert>}
+    <Button size="sm" variant="secondary" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? t('hideOffers') : t('reviewProviderOffers')} ({request.offersCount || 0})</Button>
+    {confirmed && <Alert tone="success">{t('bookingConfirmed')} <Link className="underline" href={`/patient/bookings/${confirmed}`}>{t('viewBooking')}</Link></Alert>}
     {expanded && <BookingQueryState query={query} empty={!query.data?.offers?.length}>
       <div className="grid gap-3 sm:grid-cols-2">{query.data?.offers?.map(offer => <article className={cardClass} key={offer.id}>
-        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><ProviderAvatar name={offer.provider?.fullName} photoUrl={offer.provider?.photoUrl} size={48}/><h3 className="font-semibold">{offer.provider?.fullName || t('Provider','مقدم الخدمة')}</h3></div><BookingStatus status={offer.status} /></div>
-        <p className="mt-2 text-sm">{offer.provider?.yearsOfExperience ?? '—'} {t('years of experience','سنوات خبرة')} · {t('Rating','التقييم')}: {offer.provider?.ratingAvg ?? '—'} ({offer.provider?.ratingCount ?? 0})</p>
+        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><ProviderAvatar name={offer.provider?.fullName} photoUrl={offer.provider?.photoUrl} size={48}/><h3 className="font-semibold">{offer.provider?.fullName || t('provider')}</h3></div><BookingStatus status={offer.status} /></div>
+        <p className="mt-2 text-sm">{offer.provider?.yearsOfExperience ?? '—'} {t('yearsOfExperience')} · {t('rating')}: {offer.provider?.ratingAvg ?? '—'} ({offer.provider?.ratingCount ?? 0})</p>
         {offer.provider?.education?.length > 0 && <ul className="mt-2 space-y-1 text-sm text-content-muted">{offer.provider.education.map((edu,index) => <li key={index}>{[edu.degree,edu.institution,edu.graduationYear].filter(Boolean).join(' · ')}</li>)}</ul>}
-        {offer.provider?.id && <Link href={`/providers/${offer.provider.id}`} className="mt-2 inline-block text-sm font-semibold underline underline-offset-2">{t('View provider profile','عرض ملف مقدم الخدمة')}</Link>}
-        <p className="mt-2 font-semibold">{offer.price} EGP · {offer.durationMinutes} {t('min','دقيقة')}</p><p className="text-sm"><Appointment at={offer.availableAt} /> ({t('Cairo time','توقيت القاهرة')})</p>{offer.message && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{offer.message}</p>}
-        {open && offer.status === 'sent' && new Date(offer.availableAt) > new Date() && <Button size="md" className="mt-3 w-full" disabled={mutation.isPending} onClick={() => { mutation.reset(); setChoice(offer); }}>{t('Select provider','اختيار مقدم الخدمة')}</Button>}
+        {offer.provider?.id && <Link href={`/providers/${offer.provider.id}`} className="mt-2 inline-block text-sm font-semibold underline underline-offset-2">{t('viewProviderProfile')}</Link>}
+        <p className="mt-2 font-semibold">{offer.price} EGP · {offer.durationMinutes} {t('min')}</p><p className="text-sm"><Appointment at={offer.availableAt} /> ({t('cairoTime')})</p>{offer.message && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{offer.message}</p>}
+        {open && offer.status === 'sent' && new Date(offer.availableAt) > new Date() && <Button size="md" className="mt-3 w-full" disabled={mutation.isPending} onClick={() => { mutation.reset(); setChoice(offer); }}>{t('selectProvider')}</Button>}
       </article>)}</div>
     </BookingQueryState>}
-    <Sheet open={Boolean(choice)} onOpenChange={v => { if (!v && !mutation.isPending) setChoice(null); }} title={t('Confirm your booking','تأكيد الحجز')} description={t('Only this provider will be selected. Other pending offers will close.','سيتم اختيار مقدم الخدمة هذا فقط وإغلاق العروض الأخرى.')} closeLabel={t('Close','إغلاق')} footer={<Button loading={mutation.isPending} disabled={!open || !choice} onClick={() => mutation.mutate(choice.id)}>{t('Confirm booking','تأكيد الحجز')}</Button>}>
+    <Sheet open={Boolean(choice)} onOpenChange={v => { if (!v && !mutation.isPending) setChoice(null); }} title={t('confirmYourBooking')} description={t('onlyThisProviderWillBeSelectedOtherPendingOffersWillClose')} closeLabel={t('close')} footer={<Button loading={mutation.isPending} disabled={!open || !choice} onClick={() => mutation.mutate(choice.id)}>{t('confirmBooking')}</Button>}>
       {choice && <div className="space-y-2"><p className="font-semibold">{choice.provider?.fullName}</p><p>{choice.price} EGP · <Appointment at={choice.availableAt} /></p>{mutation.isError && <Alert tone="error">{mutation.error.message}</Alert>}</div>}
     </Sheet>
```


## src/features/booking/components/ProviderMarketplace.jsx
```diff
--- original/src/features/booking/components/ProviderMarketplace.jsx
+++ delivered/src/features/booking/components/ProviderMarketplace.jsx
@@ -16,10 +16,10 @@
   const submit = event => { event.preventDefault(); const f = new FormData(event.currentTarget); mutation.mutate({ price: Number(f.get('price')), availableDate:f.get('date'), availableTime:f.get('time'), durationMinutes:Number(f.get('duration')), message:f.get('message') }); };
   return <form className="space-y-3" onSubmit={submit}>
-    <label className="block text-sm">{t('Price (EGP)','السعر (ج.م)')}<Input name="price" type="number" min={Math.max(0.01, request.minPriceSnapshot || 0)} step="0.01" defaultValue={request.minPriceSnapshot || ''} required /></label>
-    <div className="grid grid-cols-2 gap-2"><label className="block text-sm">{t('Date','التاريخ')}<Input name="date" type="date" required /></label><label className="block text-sm">{t('Time (Cairo)','الوقت (القاهرة)')}<Input name="time" type="time" required /></label></div>
-    <label className="block text-sm">{t('Duration (minutes)','المدة (دقائق)')}<Input name="duration" type="number" min={15} step={1} required /></label>
-    <label className="block text-sm">{t('Message (optional)','رسالة (اختياري)')}<Textarea name="message" maxLength={2000} /></label>
+    <label className="block text-sm">{t('priceEgp')}<Input name="price" type="number" min={Math.max(0.01, request.minPriceSnapshot || 0)} step="0.01" defaultValue={request.minPriceSnapshot || ''} required /></label>
+    <div className="grid grid-cols-2 gap-2"><label className="block text-sm">{t('date')}<Input name="date" type="date" required /></label><label className="block text-sm">{t('timeCairo')}<Input name="time" type="time" required /></label></div>
+    <label className="block text-sm">{t('durationMinutes')}<Input name="duration" type="number" min={15} step={1} required /></label>
+    <label className="block text-sm">{t('messageOptional')}<Textarea name="message" maxLength={2000} /></label>
     {mutation.isError && <Alert tone="error">{mutation.error.message}</Alert>}
-    <Button type="submit" loading={mutation.isPending}>{t('Send offer','إرسال العرض')}</Button>
+    <Button type="submit" loading={mutation.isPending}>{t('sendOffer')}</Button>
   </form>;
 }
@@ -30,15 +30,15 @@
   const applications = useQuery({ queryKey:['booking','applications',page], queryFn: () => bookingApi.applications({page}), enabled:tab === 'applications', refetchInterval:20000 });
   const q = tab === 'feed' ? feed : applications; const items = tab === 'feed' ? q.data?.requests : q.data?.applications;
-  return <section className="space-y-4"><header><h1 className="text-2xl font-semibold">{t('Patient requests','طلبات المرضى')}</h1><p className="text-sm">{t('Apply to matching requests and follow your submitted offers.','قدّم عروضًا على الطلبات المناسبة وتابع حالة عروضك.')}</p></header>
-    <Link href="/provider/notifications" className={buttonVariants({variant:'secondary',size:'sm'})}>{t('Notifications','الإشعارات')}</Link>
-    <div className="flex flex-wrap gap-2">{[['feed',t('Available requests','الطلبات المتاحة')],['applications',t('My offers','عروضي')]].map(([key,label]) => <Button key={key} size="md" variant={tab===key?'primary':'secondary'} aria-pressed={tab===key} onClick={() => {setTab(key);setPage(1);}}>{label}</Button>)}</div>
-    {tab === 'feed' && (profile.isPending || profile.isError || !approved) ? <BookingQueryState query={profile}><Alert tone="info">{t('Provider approval is required to apply.','يجب اعتماد مقدم الخدمة لتقديم العروض.')}</Alert></BookingQueryState> : <BookingQueryState query={q} empty={!items?.length}>
+  return <section className="space-y-4"><header><h1 className="text-2xl font-semibold">{t('patientRequests')}</h1><p className="text-sm">{t('applyToMatchingRequestsAndFollowYourSubmittedOffers')}</p></header>
+    <Link href="/provider/notifications" className={buttonVariants({variant:'secondary',size:'sm'})}>{t('notifications')}</Link>
+    <div className="flex flex-wrap gap-2">{[['feed',t('availableRequests')],['applications',t('myOffers')]].map(([key,label]) => <Button key={key} size="md" variant={tab===key?'primary':'secondary'} aria-pressed={tab===key} onClick={() => {setTab(key);setPage(1);}}>{label}</Button>)}</div>
+    {tab === 'feed' && (profile.isPending || profile.isError || !approved) ? <BookingQueryState query={profile}><Alert tone="info">{t('providerApprovalIsRequiredToApply')}</Alert></BookingQueryState> : <BookingQueryState query={q} empty={!items?.length}>
       <div className="grid gap-3 xl:grid-cols-2">{items?.map(item => <article className={cardClass} key={item.id}>
         <div className="flex items-start justify-between gap-2"><h2 className="font-semibold"><ServiceLabel service={item.service} /></h2>{item.status && <BookingStatus status={item.status} />}</div>
         <p className="mt-1 text-sm">{item.governorate || item.request?.governorate || '—'} · {item.city || item.request?.city || '—'}</p>
-        {tab==='feed' ? <><p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.description}</p><p className="mt-2 text-sm">{t('Preferred','الموعد المفضل')}: <Appointment at={item.preferredTime?.from} /></p><p>{t('Budget','الميزانية')}: {item.budget ?? '—'} EGP · {t('Offers','العروض')}: {item.offersCount || 0}</p><Button className="mt-3" size="md" onClick={() => setChoice(item)}>{t('Apply with offer','تقديم عرض')}</Button></> : <><p className="mt-2 font-semibold">{item.price} EGP · {item.durationMinutes} {t('min','دقيقة')}</p><p><Appointment at={item.availableAt} /></p>{item.message && <p className="break-words">{item.message}</p>}</>}
+        {tab==='feed' ? <><p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.description}</p><p className="mt-2 text-sm">{t('preferred')}: <Appointment at={item.preferredTime?.from} /></p><p>{t('budget')}: {item.budget ?? '—'} EGP · {t('offers')}: {item.offersCount || 0}</p><Button className="mt-3" size="md" onClick={() => setChoice(item)}>{t('applyWithOffer')}</Button></> : <><p className="mt-2 font-semibold">{item.price} EGP · {item.durationMinutes} {t('min')}</p><p><Appointment at={item.availableAt} /></p>{item.message && <p className="break-words">{item.message}</p>}</>}
       </article>)}</div><Pager page={page} setPage={setPage} pagination={q.data?.pagination} />
     </BookingQueryState>}
-    <Sheet open={Boolean(choice)} onOpenChange={open => {if(!open)setChoice(null);}} title={t('Send an appointment offer','تقديم عرض موعد')} description={t('The patient may select one provider. This does not confirm a booking.','يختار المريض مقدم خدمة واحدًا. تقديم العرض لا يعني تأكيد الحجز.')} closeLabel={t('Close','إغلاق')}>{choice && <OfferForm key={choice.id} request={choice} close={() => {setChoice(null);setTab('applications');setPage(1);}} />}</Sheet>
+    <Sheet open={Boolean(choice)} onOpenChange={open => {if(!open)setChoice(null);}} title={t('sendAnAppointmentOffer')} description={t('thePatientMaySelectOneProviderThisDoesNotConfirmABooking')} closeLabel={t('close')}>{choice && <OfferForm key={choice.id} request={choice} close={() => {setChoice(null);setTab('applications');setPage(1);}} />}</Sheet>
   </section>;
 }
```


## src/features/patient/components/shell/PatientAccountMenu.jsx
```diff
--- original/src/features/patient/components/shell/PatientAccountMenu.jsx
+++ delivered/src/features/patient/components/shell/PatientAccountMenu.jsx
@@ -1,5 +1,5 @@
 'use client';
 
-import { Languages, LogOut, Moon, Sun } from 'lucide-react';
+import { Languages, LogOut, Monitor, Moon, Sun } from 'lucide-react';
 import { useTranslations } from 'next-intl';
 import { DropdownMenu } from 'radix-ui';
@@ -24,5 +24,5 @@
   const user = usePatientSession();
   const logout = useLogout();
-  const { resolvedTheme, toggle: toggleTheme } = useSmoothTheme();
+  const { resolvedTheme, toggle: toggleTheme, useSystem } = useSmoothTheme();
   const { next: nextLocale, switchLocale } = useSmoothLocale();
   const mounted = useMounted();
@@ -88,4 +88,9 @@
           </DropdownMenu.Item>
 
+          <DropdownMenu.Item className={itemClass} onSelect={useSystem}>
+            <Monitor aria-hidden="true" className="size-4" strokeWidth={1.75} />
+            {tc('theme.system')}
+          </DropdownMenu.Item>
+
           <DropdownMenu.Item className={itemClass} onSelect={switchLocale}>
             <Languages aria-hidden="true" className="size-4" strokeWidth={1.75} />
```


## src/features/patient/components/shell/PatientLocaleProvider.jsx
```diff
--- original/src/features/patient/components/shell/PatientLocaleProvider.jsx
+++ delivered/src/features/patient/components/shell/PatientLocaleProvider.jsx
@@ -2,4 +2,5 @@
 
 import { NextIntlClientProvider } from 'next-intl';
+import { Direction } from 'radix-ui';
 import { createContext, useCallback, useContext, useMemo, useState } from 'react';
 import { withViewTransition } from '../../lib/viewTransition';
@@ -45,5 +46,5 @@
     <LocaleSwitchContext.Provider value={value}>
       <NextIntlClientProvider locale={locale} messages={bundles[locale]} timeZone="Africa/Cairo">
-        {children}
+        <Direction.Provider dir={locale === 'ar' ? 'rtl' : 'ltr'}>{children}</Direction.Provider>
       </NextIntlClientProvider>
     </LocaleSwitchContext.Provider>
```


## src/features/patient/components/shell/PatientShell.jsx
```diff
--- original/src/features/patient/components/shell/PatientShell.jsx
+++ delivered/src/features/patient/components/shell/PatientShell.jsx
@@ -40,47 +40,49 @@
  * Component layout. This guarantees that LocaleSwitchContext is available to every consumer in the
  * tree, including components passed via {children} from the server (e.g. DashboardHeader →
- * PatientAccountMenu, PatientQuickToggles → LanguageSwitch). When a Server Component renders a
- * Client Component and passes {children} through it, those children are pre-serialised on the server
- * and do not automatically inherit context from a provider that was also rendered by the server
- * layout. By moving PatientLocaleProvider inside this Client Component, all three subtrees —
- * PatientSidebar, MobileTopBar, and {children} — are genuine React descendants of the same
- * context provider instance.
+ * PatientAccountMenu, PatientQuickToggles → LanguageSwitch). PatientShellContent owns all translation hooks, so they run beneath the provider.
+ * The sidebar, top bar, and page content inherit the same active client locale.
  */
 export function PatientShell({ user, initialLocale, bundles, children }) {
   useSmoothWheel();
   usePauseOnScroll();
-  const t = useTranslations("patient.nav");
-
   return (
     <PatientLocaleProvider initialLocale={initialLocale} bundles={bundles}>
-      <PatientSessionProvider user={user}>
-        <div className="patient-area">
-          <ScrollFade />
-          <CalmReset />
-          <a
-            href="#main"
-            className={cn(
-              "sr-only z-50 rounded-lg px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:start-4 focus:top-4",
-              tokens.inkButton,
-            )}
-          >
-            {t("skip")}
-          </a>
-          <div className="flex min-h-dvh">
-            <PatientSidebar />
-            <div className="flex min-w-0 flex-1 flex-col">
-              <MobileTopBar />
-              <main
-                id="main"
-                tabIndex={-1}
-                className="mx-auto w-full max-w-[1920px] flex-1 px-4 pt-4 pb-6 outline-none lg:pt-4 lg:pb-4"
-              >
-                {children}
-              </main>
-            </div>
-          </div>
-        </div>
-      </PatientSessionProvider>
+      <PatientShellContent user={user}>{children}</PatientShellContent>
     </PatientLocaleProvider>
   );
 }
+
+// Hooks must execute below the provider, not in the component that returns it.
+function PatientShellContent({ user, children }) {
+  const t = useTranslations("patient.nav");
+  return (
+    <PatientSessionProvider user={user}>
+      <div className="patient-area">
+        <ScrollFade />
+        <CalmReset />
+        <a
+          href="#main"
+          className={cn(
+            "sr-only z-50 rounded-lg px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:start-4 focus:top-4",
+            tokens.inkButton,
+          )}
+        >
+          {t("skip")}
+        </a>
+        <div className="flex min-h-dvh">
+          <PatientSidebar />
+          <div className="flex min-w-0 flex-1 flex-col">
+            <MobileTopBar />
+            <main
+              id="main"
+              tabIndex={-1}
+              className="mx-auto w-full max-w-[1920px] flex-1 px-4 pt-4 pb-6 outline-none lg:pt-4 lg:pb-4"
+            >
+              {children}
+            </main>
+          </div>
+        </div>
+      </div>
+    </PatientSessionProvider>
+  );
+}
```


## src/features/patient/hooks/useSmoothSwitch.js
```diff
--- original/src/features/patient/hooks/useSmoothSwitch.js
+++ delivered/src/features/patient/hooks/useSmoothSwitch.js
@@ -1,5 +1,5 @@
 'use client';
 
-import { useTheme } from 'next-themes';
+import { useTheme } from '@/providers/theme/ThemeProvider';
 import { useCallback } from 'react';
 import { useLocaleSwitch } from '../components/shell/PatientLocaleProvider';
@@ -14,9 +14,9 @@
       // Set the attribute right away so the new picture is already in the new colors.
       document.documentElement.setAttribute('data-theme', next);
-      document.documentElement.style.colorScheme = next;
       setTheme(next);
     }, 'theme');
   }, [resolvedTheme, setTheme]);
-  return { resolvedTheme, toggle };
+  const useSystem = useCallback(() => withViewTransition(() => setTheme('system'), 'theme'), [setTheme]);
+  return { resolvedTheme, toggle, useSystem };
 }
 
```


## src/features/patient-profile/pages/PatientVerificationPage.jsx
```diff
--- original/src/features/patient-profile/pages/PatientVerificationPage.jsx
+++ delivered/src/features/patient-profile/pages/PatientVerificationPage.jsx
@@ -2,6 +2,7 @@
 
 import { useState } from 'react';
-import { useTranslations } from 'next-intl';
-import { useRouter } from 'next/navigation';
+import { useLocale, useTranslations } from 'next-intl';
+import { useRouter } from '@/i18n/navigation';
+import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
 import { CheckCircle, AlertCircle, Clock, XCircle, ArrowLeft } from 'lucide-react';
 import { Alert } from '@/components/ui/Alert';
@@ -19,4 +20,5 @@
  */
 export function PatientVerificationPage() {
+  const locale = useLocale();
   const t = useTranslations('patient.verification');
   const tProfile = useTranslations('patient.profile');
@@ -98,8 +100,8 @@
       <Button
         variant="ghost"
-        onClick={() => router.back()}
-        className="mb-4 -ml-2"
+        onClick={() => router.push(PATIENT_ROUTES.profile)}
+        className="mb-4 -ms-2"
       >
-        <ArrowLeft className="size-4 mr-2" />
+        <ArrowLeft className="size-4 me-2 rtl:rotate-180" />
         {tProfile('actions.backToProfile')}
       </Button>
@@ -164,5 +166,6 @@
             {latestSubmission && (
               <p className={cn('text-xs mt-2', tokens.textMuted)}>
-                {t('submittedOn')}: {new Date(latestSubmission.submittedAt).toLocaleDateString('en-US', {
+                {t('submittedOn')}: {new Date(latestSubmission.submittedAt).toLocaleString(locale, {
+                  timeZone: 'Africa/Cairo',
                   year: 'numeric',
                   month: 'long',
@@ -309,5 +312,6 @@
 
                     <p className={cn('text-xs', tokens.textMuted)}>
-                      {new Date(submission.submittedAt).toLocaleDateString('en-US', {
+                      {new Date(submission.submittedAt).toLocaleString(locale, {
+                        timeZone: 'Africa/Cairo',
                         year: 'numeric',
                         month: 'long',
@@ -348,5 +352,5 @@
               {t('help.whyVerify.question')}
             </summary>
-            <p className={cn('text-sm mt-2 pl-4', tokens.textSecondary)}>
+            <p className={cn('text-sm mt-2 ps-4', tokens.textSecondary)}>
               {t('help.whyVerify.answer')}
             </p>
@@ -357,5 +361,5 @@
               {t('help.howLong.question')}
             </summary>
-            <p className={cn('text-sm mt-2 pl-4', tokens.textSecondary)}>
+            <p className={cn('text-sm mt-2 ps-4', tokens.textSecondary)}>
               {t('help.howLong.answer')}
             </p>
@@ -366,5 +370,5 @@
               {t('help.whatHappens.question')}
             </summary>
-            <p className={cn('text-sm mt-2 pl-4', tokens.textSecondary)}>
+            <p className={cn('text-sm mt-2 ps-4', tokens.textSecondary)}>
               {t('help.whatHappens.answer')}
             </p>
```


## src/features/provider/components/applications/ApplicationCard.jsx
```diff
--- original/src/features/provider/components/applications/ApplicationCard.jsx
+++ delivered/src/features/provider/components/applications/ApplicationCard.jsx
@@ -72,5 +72,5 @@
           <ClipboardList aria-hidden="true" className="size-4" strokeWidth={1.75} />
           {t(`assessment.${application.assessment.type}`)}
-          {application.assessment.status ? ` · ${t(`assessmentStatus.${application.assessment.status}`, { defaultValue: application.assessment.status })}` : ''}
+          {application.assessment.status ? ` · ${t(`assessmentStatus.${application.assessment.status}`)}` : ''}
         </p>
       ) : null}
```


## src/features/provider/components/applications/ApplicationDetailView.jsx
```diff
--- original/src/features/provider/components/applications/ApplicationDetailView.jsx
+++ delivered/src/features/provider/components/applications/ApplicationDetailView.jsx
@@ -127,5 +127,5 @@
             <div className="flex flex-wrap items-center gap-2.5">
               <StatusBadge tone={applicationStatusTone(application.status)}>
-                {t(`status.${application.status}`, { defaultValue: application.status })}
+                {t(`status.${application.status}`)}
               </StatusBadge>
               <span className={cn('rounded-md border px-2 py-0.5 font-mono text-xs', tokens.border, tokens.textSecondary)}>
@@ -276,5 +276,5 @@
                       <div className="flex flex-wrap items-center gap-2">
                         <StatusBadge tone={DOC_TONE[doc.state] ?? 'neutral'}>
-                          {tc(`documentState.${doc.state}`, { defaultValue: doc.state })}
+                          {tc(`documentState.${doc.state}`)}
                         </StatusBadge>
                         {isRejected || canReplace ? (
@@ -311,5 +311,5 @@
                                 {ver.rejectionReason ? ` — ${ver.rejectionReason}` : ''}
                               </span>
-                              <span>{tc(`documentState.${ver.status}`, { defaultValue: ver.status })}</span>
+                              <span>{tc(`documentState.${ver.status}`)}</span>
                             </li>
                           ))}
@@ -345,5 +345,5 @@
                 <li key={index} className="relative">
                   <span aria-hidden="true" className={cn('absolute -start-[21px] top-1.5 size-2.5 rounded-full', tokens.dotBrand)} />
-                  <p className={cn('text-sm font-medium', tokens.text)}>{t(`status.${entry.status}`, { defaultValue: entry.status })}</p>
+                  <p className={cn('text-sm font-medium', tokens.text)}>{t(`status.${entry.status}`)}</p>
                   {entry.at ? (
                     <p className={cn('text-xs', tokens.textSecondary)}>
```


## src/features/provider/components/applications/AssessmentsExamsView.jsx
```diff
--- original/src/features/provider/components/applications/AssessmentsExamsView.jsx
+++ delivered/src/features/provider/components/applications/AssessmentsExamsView.jsx
@@ -99,5 +99,5 @@
                         </h3>
                         <p className={cn('mt-1 text-xs', tokens.textSecondary)}>
-                          {ta(`status.${app.status}`, { defaultValue: app.status })}
+                          {ta(`status.${app.status}`)}
                           {app.nextExamAt ? ` · ${formatDt(app.nextExamAt)}` : ''}
                         </p>
```


## src/features/provider/components/applications/PracticalExamPanel.jsx
```diff
--- original/src/features/provider/components/applications/PracticalExamPanel.jsx
+++ delivered/src/features/provider/components/applications/PracticalExamPanel.jsx
@@ -85,9 +85,9 @@
           </StatusBadge>
           <StatusBadge tone={STATUS_TONE[exam.status] ?? 'neutral'}>
-            {t(`status.${exam.status}`, { defaultValue: exam.status })}
+            {t(`status.${exam.status}`)}
           </StatusBadge>
           {exam.result && exam.result !== 'pending' ? (
             <StatusBadge tone={RESULT_TONE[exam.result] ?? 'neutral'}>
-              {t(`result.${exam.result}`, { defaultValue: exam.result })}
+              {t(`result.${exam.result}`)}
             </StatusBadge>
           ) : null}
@@ -118,5 +118,5 @@
               <p className={cn('flex items-center gap-1.5 text-xs font-medium', tokens.text)}>
                 <Laptop aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
-                {t('platformLabel')}: {exam.meetingPlatform || 'Online Session'}
+                {t('platformLabel')}: {exam.meetingPlatform || t('onlineSession')}
               </p>
               {exam.meetingUrl ? (
```


## src/features/provider/components/profile/ProfilePhotoCard.jsx
```diff
--- original/src/features/provider/components/profile/ProfilePhotoCard.jsx
+++ delivered/src/features/provider/components/profile/ProfilePhotoCard.jsx
@@ -2,5 +2,5 @@
 
 import { useState } from 'react';
-import { useLocale, useTranslations } from 'next-intl';
+import { useTranslations } from 'next-intl';
 import { Alert } from '@/components/ui/Alert';
 import { Button } from '@/components/ui/Button';
@@ -11,5 +11,4 @@
 
 export function ProfilePhotoCard({ profile }) {
-  const ar = useLocale() === 'ar';
   const t = useTranslations('provider');
   const upload = useUploadPhoto();
@@ -17,10 +16,10 @@
   const [progress, setProgress] = useState(null);
   if (!profile?.id) return null;
-  return <SectionCard title={ar ? 'الصورة الشخصية' : 'Profile photo'} titleId="profile-photo">
-    <p className="mb-4 text-sm text-content-muted">{ar ? 'تظهر صورتك للمرضى في ملفك وعروضك وحجوزاتك.' : 'Patients see this photo on your profile, offers and bookings.'}</p>
+  return <SectionCard title={t('profile.photo.title')} titleId="profile-photo">
+    <p className="mb-4 text-sm text-content-muted">{t('profile.photo.body')}</p>
     <PhotoPicker name={profile.fullName} photoUrl={profile.photoUrl} file={file} onFileChange={next => { setFile(next); upload.reset(); }} progress={progress} disabled={upload.isPending}/>
-    {file && <Button className="mt-4" loading={upload.isPending} onClick={() => upload.mutate({ file, onProgress: setProgress }, { onSuccess: () => setFile(null), onSettled: () => setProgress(null) })}>{ar ? 'حفظ الصورة' : 'Save photo'}</Button>}
+    {file && <Button className="mt-4" loading={upload.isPending} onClick={() => upload.mutate({ file, onProgress: setProgress }, { onSuccess: () => setFile(null), onSettled: () => setProgress(null) })}>{t('profile.photo.save')}</Button>}
     {upload.isError && <div className="mt-3"><Alert tone="error">{providerErrorMessage(upload.error,t)}</Alert></div>}
-    {upload.isSuccess && <div className="mt-3" role="status"><Alert tone="success">{ar ? 'تم تحديث الصورة.' : 'Profile photo updated.'}</Alert></div>}
+    {upload.isSuccess && <div className="mt-3" role="status"><Alert tone="success">{t('profile.photo.updated')}</Alert></div>}
   </SectionCard>;
 }
```


## src/features/provider/components/setup/forms/PhotoPicker.jsx
```diff
--- original/src/features/provider/components/setup/forms/PhotoPicker.jsx
+++ delivered/src/features/provider/components/setup/forms/PhotoPicker.jsx
@@ -3,5 +3,5 @@
 import { useEffect, useRef, useState } from 'react';
 import { Camera } from 'lucide-react';
-import { useLocale, useTranslations } from 'next-intl';
+import { useTranslations } from 'next-intl';
 import { Button } from '@/components/ui/Button';
 import { tokens } from '@/components/ui/tokens';
@@ -18,5 +18,4 @@
   const t = useTranslations('provider.profileForm.photo');
   const tp = useTranslations('provider');
-  const locale = useLocale();
   const inputRef = useRef(null);
   const [preparing, setPreparing] = useState(false);
@@ -70,5 +69,5 @@
           {hasPhoto ? t('change') : t('add')}
         </Button>
-        {file && <Button type="button" variant="ghost" size="sm" disabled={disabled || preparing} onClick={() => { onFileChange(null); setError(null); }}>{locale === 'ar' ? 'إلغاء الاختيار' : 'Cancel selection'}</Button>}
+        {file && <Button type="button" variant="ghost" size="sm" disabled={disabled || preparing} onClick={() => { onFileChange(null); setError(null); }}>{t('cancelSelection')}</Button>}
         <p className={cn('mt-1.5 text-xs leading-[18px]', error ? tokens.textError : tokens.textMuted)} role={error ? 'alert' : undefined}>
           {error ?? (file ? t('pending') : t('hint'))}
```


## src/features/provider/components/shell/AccountMenu.jsx
```diff
--- original/src/features/provider/components/shell/AccountMenu.jsx
+++ delivered/src/features/provider/components/shell/AccountMenu.jsx
@@ -1,7 +1,7 @@
 'use client';
 
-import { ChevronsUpDown, ExternalLink, Languages, LogOut, Moon, Sun } from 'lucide-react';
+import { ChevronsUpDown, ExternalLink, Languages, LogOut, Monitor, Moon, Sun } from 'lucide-react';
 import { useLocale, useTranslations } from 'next-intl';
-import { useTheme } from 'next-themes';
+import { useTheme } from '@/providers/theme/ThemeProvider';
 import { DropdownMenu } from 'radix-ui';
 import { tokens } from '@/components/ui/tokens';
@@ -108,4 +108,9 @@
           </DropdownMenu.Item>
 
+          <DropdownMenu.Item className={itemClass} onSelect={() => setTheme('system')}>
+            <Monitor aria-hidden="true" className="size-4" strokeWidth={1.75} />
+            {tc('theme.system')}
+          </DropdownMenu.Item>
+
           <DropdownMenu.Item className={itemClass} onSelect={() => router.replace(pathname, { locale: nextLocale })}>
             <Languages aria-hidden="true" className="size-4" strokeWidth={1.75} />
```


## src/features/provider/constants/routes.js
```diff
--- original/src/features/provider/constants/routes.js
+++ delivered/src/features/provider/constants/routes.js
@@ -8,4 +8,6 @@
   profile: '/provider/profile',
   documents: '/provider/documents',
+  applications: '/provider/applications',
+  assessments: '/provider/assessments',
   availability: '/provider/availability',
 });
```


## src/features/provider/lib/catalog.js
```diff
--- original/src/features/provider/lib/catalog.js
+++ delivered/src/features/provider/lib/catalog.js
@@ -36,10 +36,5 @@
 }
 
-/** i18n key inside provider.catalog.delivery.* */
-export function deliveryTypeKey(type) {
-  if (type === 'clinic' || type === 'clinic_visit') return 'clinic';
-  if (type === 'online' || type === 'teleconsultation') return 'online';
-  return 'home';
-}
+export { deliveryTypeKey } from './delivery-type.mjs';
 
 /** i18n key inside provider.catalog.assessment.* */
```


## src/features/provider/lib/delivery-type.mjs
```diff
--- original/src/features/provider/lib/delivery-type.mjs
+++ delivered/src/features/provider/lib/delivery-type.mjs
@@ -0,0 +1,7 @@
+/** Keys shared by the patient and provider catalog namespaces. */
+export function deliveryTypeKey(type) {
+  if (type === 'clinic' || type === 'clinic_visit') return 'clinic';
+  if (type === 'online' || type === 'teleconsultation') return 'online';
+  // Preserve the existing catalog contract: home/home_visit and unspecified types use home.
+  return 'home';
+}
```


## src/features/providers/components/ProviderCard.jsx
```diff
--- original/src/features/providers/components/ProviderCard.jsx
+++ delivered/src/features/providers/components/ProviderCard.jsx
@@ -3,4 +3,5 @@
 import { ArrowLeft, ArrowRight, MapPin, Calendar, Check } from 'lucide-react';
 import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
+import { useTranslations } from 'next-intl';
 import { Link } from '@/i18n/navigation';
 
@@ -15,13 +16,14 @@
  */
 export function ProviderCard({ provider, locale, index = 0 }) {
+  const t = useTranslations('patient.serviceDetail');
   const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight;
 
   // Get display name from API response
-  const displayName = provider.fullName || 'Provider';
+  const displayName = provider.fullName || t('providerFallback');
 
   // Get profession label from title object
   const professionLabel = provider.title
     ? locale === 'ar' ? provider.title.nameAr : provider.title.nameEn
-    : 'Healthcare Professional';
+    : t('professionFallback');
 
   // Get first coverage governorate for display
@@ -61,5 +63,5 @@
                   <span className="verified-badge">
                     <Check size={11} strokeWidth={3.5} />
-                    {locale === 'ar' ? 'موثّق' : 'Verified'}
+                    {t('verified')}
                   </span>
                 )}
```


## src/features/service-catalog/components/ServiceProvidersView.jsx
```diff
--- original/src/features/service-catalog/components/ServiceProvidersView.jsx
+++ delivered/src/features/service-catalog/components/ServiceProvidersView.jsx
@@ -223,5 +223,5 @@
 
     if (targetProvider) {
-      setFormError(locale === 'ar' ? 'الطلب المباشر غير متاح في هذه النسخة. يمكنك إرسال طلب عام.' : 'Direct requests are unavailable in this version. You can submit a public request instead.');
+      setFormError(tf('directUnavailable'));
       return;
     }
```


## src/features/service-requests/components/PatientRequestsView.jsx
```diff
--- original/src/features/service-requests/components/PatientRequestsView.jsx
+++ delivered/src/features/service-requests/components/PatientRequestsView.jsx
@@ -37,5 +37,4 @@
   const [reason, setReason] = useState('');
   const [page, setPage] = useState(1);
-  const ar = locale === 'ar';
 
   const query = useMyPatientRequests({ status: statusFilter, page });
@@ -123,5 +122,5 @@
                       </StatusBadge>
                       <StatusBadge tone={STATUS_TONE[req.status] ?? 'neutral'}>
-                        {t(`status.${req.status}`, { defaultValue: req.status })}
+                        {t(`status.${req.status}`)}
                       </StatusBadge>
                     </div>
@@ -170,5 +169,5 @@
                 </dl>
                 {req.type !== 'direct' && <PatientOffers request={req} />}
-                {req.bookingId && <Link href={`/patient/bookings/${req.bookingId}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{ar ? 'عرض الحجز' : 'View booking'}</Link>}
+                {req.bookingId && <Link href={`/patient/bookings/${req.bookingId}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('viewBooking')}</Link>}
               </li>
             );
@@ -177,10 +176,10 @@
       )}
       <div className="flex items-center justify-between gap-2">
-        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>{ar ? 'السابق' : 'Previous'}</Button>
+        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>{t('previous')}</Button>
         <span>{page}</span>
-        <Button size="sm" variant="secondary" disabled={page * (query.data?.limit || 20) >= (query.data?.total || 0)} onClick={() => setPage(p => p + 1)}>{ar ? 'التالي' : 'Next'}</Button>
+        <Button size="sm" variant="secondary" disabled={page * (query.data?.limit || 20) >= (query.data?.total || 0)} onClick={() => setPage(p => p + 1)}>{t('next')}</Button>
       </div>
-      <Sheet open={Boolean(cancelId)} onOpenChange={open => { if (!open && !cancelMutation.isPending) setCancelId(null); }} title={t('cancelAction')} description={ar ? 'اذكر سبب الإلغاء (٥ أحرف على الأقل).' : 'Enter a cancellation reason (at least 5 characters).'} closeLabel={ar ? 'إغلاق' : 'Close'} footer={<Button loading={cancelMutation.isPending} disabled={reason.trim().length < 5} onClick={() => handleCancel(cancelId)}>{t('cancelAction')}</Button>}>
-        <Textarea aria-label={ar ? 'سبب الإلغاء' : 'Cancellation reason'} value={reason} onChange={e => setReason(e.target.value)} />
+      <Sheet open={Boolean(cancelId)} onOpenChange={open => { if (!open && !cancelMutation.isPending) setCancelId(null); }} title={t('cancelAction')} description={t('cancelReasonHint')} closeLabel={t('close')} footer={<Button loading={cancelMutation.isPending} disabled={reason.trim().length < 5} onClick={() => handleCancel(cancelId)}>{t('cancelAction')}</Button>}>
+        <Textarea aria-label={t('cancelReason')} value={reason} onChange={e => setReason(e.target.value)} />
       </Sheet>
     </div>
```


## src/i18n/pick-messages.js
```diff
--- original/src/i18n/pick-messages.js
+++ delivered/src/i18n/pick-messages.js
@@ -4,4 +4,7 @@
  */
 export function pickMessages(messages, namespaces) {
-  return Object.fromEntries(namespaces.filter((namespace) => namespace in messages).map((namespace) => [namespace, messages[namespace]]));
+  return Object.fromEntries(namespaces.map((namespace) => {
+    if (!Object.hasOwn(messages, namespace)) throw new Error(`Missing locale message namespace: ${namespace}`);
+    return [namespace, messages[namespace]];
+  }));
 }
```


## src/providers/AppProviders.jsx
```diff
--- original/src/providers/AppProviders.jsx
+++ delivered/src/providers/AppProviders.jsx
@@ -3,5 +3,5 @@
 import { useState } from 'react';
 import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
-import { ThemeProvider as NextThemesProvider } from 'next-themes';
+import { ThemeProvider } from '@/providers/theme/ThemeProvider';
 import { Direction } from 'radix-ui';
 import { Toaster } from 'sonner';
@@ -21,12 +21,5 @@
 
   return (
-    <NextThemesProvider
-      attribute="data-theme"
-      defaultTheme="system"
-      enableSystem
-      disableTransitionOnChange
-      storageKey="tabibi-theme"
-      enableColorScheme={false}
-    >
+    <ThemeProvider>
       <QueryClientProvider client={queryClient}>
         <Direction.Provider dir={dir}>
@@ -43,5 +36,5 @@
         </Direction.Provider>
       </QueryClientProvider>
-    </NextThemesProvider>
+    </ThemeProvider>
   );
 }
```


## src/providers/theme/ThemeBootstrap.jsx
```diff
--- original/src/providers/theme/ThemeBootstrap.jsx
+++ delivered/src/providers/theme/ThemeBootstrap.jsx
@@ -0,0 +1,17 @@
+'use client';
+
+import { useRef } from 'react';
+import { useServerInsertedHTML } from 'next/navigation';
+import { themeBootstrap } from './theme-runtime.mjs';
+
+// Next's server insertion API flushes this blocking bootstrap with the initial HTML.
+// It is never returned by a client render (including locale/layout remounts).
+export function ThemeBootstrap() {
+  const inserted = useRef(false);
+  useServerInsertedHTML(() => {
+    if (inserted.current) return null;
+    inserted.current = true;
+    return <script id="tabibi-theme-bootstrap" dangerouslySetInnerHTML={{ __html: themeBootstrap }} />;
+  });
+  return null;
+}
```


## src/providers/theme/ThemeProvider.jsx
```diff
--- original/src/providers/theme/ThemeProvider.jsx
+++ delivered/src/providers/theme/ThemeProvider.jsx
@@ -0,0 +1,64 @@
+'use client';
+
+import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
+import { initializeTheme, THEME_MEDIA_QUERY, THEME_STORAGE_KEY } from './theme-runtime.mjs';
+
+const ThemeContext = createContext(null);
+const initialState = { theme: undefined, resolvedTheme: undefined, systemTheme: undefined };
+const themes = ['light', 'dark', 'system'];
+
+function withoutTransitions(update) {
+  const style = document.createElement('style');
+  style.textContent = '*,*::before,*::after{transition:none!important}';
+  document.head.appendChild(style);
+  try {
+    update();
+    // Flush the new colors while transitions are disabled (as in the previous provider).
+    window.getComputedStyle(document.documentElement).color;
+  } finally {
+    setTimeout(() => style.remove(), 0);
+  }
+}
+
+export function ThemeProvider({ children }) {
+  const [state, setState] = useState(initialState);
+  const preference = useRef(undefined);
+  const apply = useCallback((value, animate = false) => {
+    const update = () => {
+      const next = initializeTheme(value);
+      preference.current = next.theme;
+      setState(next);
+    };
+    if (animate) withoutTransitions(update);
+    else update();
+  }, []);
+
+  useEffect(() => {
+    apply();
+    const media = window.matchMedia(THEME_MEDIA_QUERY);
+    const onSystemChange = () => apply(preference.current, preference.current === 'system');
+    const onStorage = event => {
+      if (event.key === THEME_STORAGE_KEY || event.key === null) apply(event.newValue || 'system', true);
+    };
+    media.addEventListener('change', onSystemChange);
+    window.addEventListener('storage', onStorage);
+    return () => {
+      media.removeEventListener('change', onSystemChange);
+      window.removeEventListener('storage', onStorage);
+    };
+  }, [apply]);
+
+  const setTheme = useCallback(value => {
+    if (!themes.includes(value)) return;
+    try { window.localStorage.setItem(THEME_STORAGE_KEY, value); } catch { /* still apply for this session */ }
+    apply(value, true);
+  }, [apply]);
+
+  return <ThemeContext.Provider value={{ ...state, setTheme, themes }}>{children}</ThemeContext.Provider>;
+}
+
+export function useTheme() {
+  const value = useContext(ThemeContext);
+  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
+  return value;
+}
```


## src/providers/theme/theme-runtime.mjs
```diff
--- original/src/providers/theme/theme-runtime.mjs
+++ delivered/src/providers/theme/theme-runtime.mjs
@@ -0,0 +1,17 @@
+// Keep the bootstrap self-contained: the same function runs in the initial HTML and on the client.
+export const THEME_STORAGE_KEY = 'tabibi-theme';
+export const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';
+export function initializeTheme(preference) {
+  const valid = value => value === 'light' || value === 'dark' || value === 'system';
+  let theme = preference;
+  if (!valid(theme)) {
+    try { theme = window.localStorage.getItem('tabibi-theme'); } catch { /* storage may be unavailable */ }
+  }
+  if (!valid(theme)) theme = 'system';
+  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
+  const resolvedTheme = theme === 'system' ? systemTheme : theme;
+  // CSS owns color-scheme; preserve the existing data-theme contract.
+  document.documentElement.setAttribute('data-theme', resolvedTheme);
+  return { theme, resolvedTheme, systemTheme };
+}
+export const themeBootstrap = `(${initializeTheme.toString()})();`;
```


## tests/browser_smoke.py
```diff
--- original/tests/browser_smoke.py
+++ delivered/tests/browser_smoke.py
@@ -0,0 +1,81 @@
+"""Actual-app read-only smoke tests. Requires Python Playwright and a running development app/API.
+Use dedicated non-production test accounts; provide storage states, IDs, and opt in to screenshots.
+Never writes bookings or uses production credentials. Exit nonzero on failure or blocked coverage.
+"""
+import json, os, re, sys
+from pathlib import Path
+from playwright.sync_api import sync_playwright
+
+base = os.getenv('TABIBI_BASE_URL', 'http://localhost:3000').rstrip('/')
+output = Path(os.getenv('TABIBI_TEST_OUTPUT', 'documentation/runtime-evidence'))
+output.mkdir(parents=True, exist_ok=True)
+results = []
+related = re.compile(r'MISSING_MESSAGE|Encountered a script tag|hydration|FORMATTING_ERROR|INVALID_MESSAGE', re.I)
+roles = {
+    'public': [('services','/services'),('service-details','/services/'+os.getenv('TABIBI_SERVICE_ID',''))],
+    'patient': [('home','/'),('dashboard','/patient/dashboard'),('profile','/patient/profile'),('verification','/patient/verification'),('requests','/patient/requests'),('bookings','/patient/bookings'),('notifications','/patient/notifications')],
+    'provider': [('dashboard','/provider'),('profile','/provider/profile'),('services','/provider/services'),('applications','/provider/applications'),('bookings','/provider/visits'),('requests','/provider/requests'),('notifications','/provider/notifications')],
+}
+for role, var, prefix in [('patient','TABIBI_BOOKING_ID','/patient/bookings/'),('provider','TABIBI_PROVIDER_BOOKING_ID','/provider/visits/'),('provider','TABIBI_APPLICATION_ID','/provider/applications/')]:
+    roles[role].append((var.lower(),prefix+os.getenv(var,'')))
+
+def record(role, locale, name, status, detail=''):
+    item = dict(role=role, locale=locale, test=name, status=status, detail=detail)
+    results.append(item); print(json.dumps(item, ensure_ascii=False))
+
+with sync_playwright() as p:
+    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None, args=['--no-sandbox'])
+    probe = browser.new_page()
+    try:
+        probe.goto(base+'/services', wait_until='domcontentloaded', timeout=15000)
+    except Exception as e:
+        record('public','ar','initial connection','BLOCKED',str(e).splitlines()[0]); browser.close()
+        (output/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)); sys.exit(2)
+    probe.close()
+    for role, routes in roles.items():
+        state = os.getenv(f'TABIBI_{role.upper()}_STATE') if role != 'public' else None
+        for locale in ['ar','en']:
+            if role != 'public' and not state:
+                for name,_ in routes: record(role,locale,name,'BLOCKED','Missing dedicated development storage state')
+                continue
+            context = browser.new_context(storage_state=state or None, color_scheme='dark', viewport={'width':1440,'height':900})
+            page = context.new_page(); errors=[]
+            page.on('console', lambda msg: errors.append(msg.text) if msg.type in ('warning','error') and related.search(msg.text) else None)
+            page.on('pageerror', lambda error: errors.append(str(error)))
+            for name, route in routes:
+                if route.endswith('/') and name != 'home':
+                    record(role,locale,name,'BLOCKED','Supply real development resource ID'); continue
+                errors.clear(); url=base+('/en' if locale=='en' else '')+route
+                try:
+                    response=page.goto(url,wait_until='domcontentloaded',timeout=30000)
+                    page.wait_for_timeout(1500)
+                    assert response and response.status < 400, f'HTTP {response.status if response else None}'
+                    assert not re.search(r'/auth(?:/|$)',page.url), 'Redirected to authentication'
+                    assert page.locator('html').get_attribute('lang') == locale, 'Wrong language'
+                    assert page.locator('html').get_attribute('dir') == ('rtl' if locale=='ar' else 'ltr'), 'Wrong direction'
+                    assert not errors, '; '.join(errors)
+                    if os.getenv('TABIBI_CAPTURE_SCREENSHOTS')=='1':
+                        page.screenshot(path=str(output/f'{role}-{locale}-{name}.png'),full_page=True)
+                    record(role,locale,name,'PASSED','Route, language, direction and related console checks; not a full data/workflow test')
+                    if name=='verification':
+                        back=page.get_by_role('button',name=re.compile('Back to profile|العودة|رجوع',re.I))
+                        back.click(); page.wait_for_url('**/patient/profile'); assert not errors
+                        record(role,locale,'back-to-profile','PASSED')
+                except Exception as e:
+                    record(role,locale,name,'FAILED',str(e).splitlines()[0])
+            # Test persisted settings on a real route, before app hydration when possible.
+            for selected in ['light','dark','system']:
+                errors.clear()
+                try:
+                    page.evaluate('(value) => localStorage.setItem("tabibi-theme", value)',selected)
+                    page.reload(wait_until='domcontentloaded'); page.wait_for_timeout(500)
+                    expected='dark' if selected=='system' else selected
+                    assert page.locator('html').get_attribute('data-theme')==expected
+                    assert page.evaluate('localStorage.getItem("tabibi-theme")')==selected
+                    assert not errors, '; '.join(errors)
+                    record(role,locale,'refresh-theme-'+selected,'PASSED')
+                except Exception as e: record(role,locale,'refresh-theme-'+selected,'FAILED',str(e).splitlines()[0])
+            context.close()
+    browser.close()
+(output/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
+sys.exit(0 if all(r['status']=='PASSED' for r in results) else 1)
```


## tests/localization.test.mjs
```diff
--- original/tests/localization.test.mjs
+++ delivered/tests/localization.test.mjs
@@ -0,0 +1,73 @@
+import assert from 'node:assert/strict';
+import { readFileSync } from 'node:fs';
+import test from 'node:test';
+import { deliveryTypeKey } from '../src/features/provider/lib/delivery-type.mjs';
+import { pickMessages } from '../src/i18n/pick-messages.js';
+
+const locales = ['ar', 'en'];
+const namespaces = ['common', 'auth', 'patient', 'provider', 'public'];
+const bundles = Object.fromEntries(locales.map(locale => [locale, Object.fromEntries(namespaces.map(ns => [ns, JSON.parse(readFileSync(new URL(`../src/messages/${locale}/${ns}.json`, import.meta.url), 'utf8'))]))]));
+const get = (obj, key) => key.split('.').reduce((v, k) => v?.[k], obj);
+const keys = (locale, names) => names.forEach(name => assert.equal(typeof get(bundles[locale], name), 'string', `${locale}: ${name}`));
+const expand = (prefix, values, suffixes = ['']) => values.flatMap(v => suffixes.map(s => `${prefix}.${v}${s ? `.${s}` : ''}`));
+const booking = ['pending_provider','confirmed','upcoming','provider_on_the_way','arrived','in_progress','completed','provider_rejected','cancelled'];
+const requests = ['open','assigned','cancelled','expired','declined'];
+const offers = ['sent','accepted','rejected','withdrawn','locked','closed'];
+const applications = ['draft','new','submitted','under_review','action_required','resubmitted_pending_review','requirements_incomplete','assessment_pending','assessment_scheduled','assessment_in_progress','passed','failed','approved','rejected','revoked','requested','in_assessment','not_requested'];
+const exams = ['scheduled','confirmed','completed','cancelled','rescheduled','absent'];
+const results = ['pending','passed','failed','absent'];
+const docs = ['missing','pending','pending_review','accepted','approved','rejected','replacement_required','resubmitted_pending_review'];
+const setup = ['profile','areas','schedule','documents','submit'];
+
+for (const locale of locales) {
+  test(`${locale}: correct catalog delivery keys and existing aliases`, () => {
+    for (const [input, expected] of [['home_visit','home'],['home','home'],['clinic','clinic'],['clinic_visit','clinic'],['online','online'],['teleconsultation','online'],[undefined,'home']]) {
+      assert.equal(deliveryTypeKey(input), expected);
+      keys(locale, [`patient.catalog.delivery.${expected}`, `provider.catalog.delivery.${expected}`]);
+    }
+    keys(locale, ['patient.catalog.delivery.home_visit','patient.profile.body','patient.profile.title','patient.profile.actions.backToProfile']);
+    assert.equal(get(bundles[locale],'patient.profile.actions.backToProfile'),get(bundles[locale],'patient.verification.actions.backToProfile'));
+  });
+  test(`${locale}: scope selection and nested provider namespaces`, () => {
+    for (const scope of [['common'],['common','auth'],['common','patient'],['common','provider'],['common','public','patient','provider']]) {
+      const selected = pickMessages(bundles[locale], scope);
+      assert.deepEqual(Object.keys(selected), scope);
+      if (scope.includes('patient')) assert.equal(typeof get(selected,'patient.nav.skip'),'string');
+      if (scope.includes('provider')) assert.equal(typeof get(selected,'provider.applications.title'),'string');
+      assert.equal(typeof get(selected,'common.booking.status.confirmed'),'string');
+    }
+    assert.throws(() => pickMessages(bundles[locale], ['missingNamespace']), /Missing locale message namespace/);
+  });
+  test(`${locale}: finite backend status contracts and navigation`, () => {
+    keys(locale, [
+      ...expand('common.booking.status', [...booking,...requests,...offers]),
+      ...expand('patient.requests.status', requests),
+      ...expand('provider.requestStatus', [...booking,'pending','accepted','rejected','expired']),
+      ...expand('provider.visits.steps',['confirmed','provider_on_the_way','arrived','in_progress','completed']),
+      ...expand('provider.applications.status',applications),
+      ...expand('provider.applications.assessment',['none','online','practical']),
+      ...expand('provider.applications.assessmentStatus',['pending','assigned','scheduled','in_progress','completed','passed','failed','cancelled','confirmed','rescheduled','absent']),
+      ...expand('provider.catalog.documentState',docs),
+      ...expand('provider.practical.status',exams), ...expand('provider.practical.result',results),
+      ...expand('provider.assessments.status',exams), ...expand('provider.assessments.result',results),
+      ...expand('patient.verification.status',['none','pending','verified','rejected'],['title','description']),
+      ...expand('patient.verification.history.status',['pending','verified','rejected']),
+      ...expand('patient.profile.fields',['fullName','dateOfBirth','gender','governorate','city','address']),
+      ...expand('patient.nav.items',['dashboard','requests','bookings','notifications','profile']),
+      ...expand('patient.nav',['home','book','requests','skip']),
+      ...expand('provider.nav.items',['home','setup','requests','visits','services','profile','availability','documents']),
+      ...expand('patient.overview',['openRequests','newOffers','upcomingVisits','unreadMessages'],['title']),
+      ...expand('provider.setup.steps',setup,['title','short','description','heading','subtitle']),
+      ...expand('provider.setup.steps.status',['done','partial','todo','action']),
+      ...expand('provider.banner',['start','incomplete','ready','in_review','interview','needs_action','rejected','add_service'],['title','body','cta']),
+      ...expand('provider.services.state',['archived','rejected','suspended','inReview','live','hidden','draft']),
+      ...expand('provider.home.hero.greeting',['hello','morning','evening']),
+      ...expand('provider.profile.links',['documents','availability'],['title','body']),
+      ...expand('provider.visits.tabs',['today','upcoming','past']),
+      ...expand('provider.visits.empty',['today','upcoming','past'],['title','body']),
+      ...expand('provider.requests.decline.reasons',['busy','far','notSuitable','other']),
+      ...expand('provider.visits.cancelSheet.reasons',['busy','far','notSuitable','other']),
+      ...expand('provider.visits',['travelToast','arrivedToast','startedToast','completedToast','cancelledToast']),
+    ]);
+  });
+}
```


## tests/theme-runtime.test.mjs
```diff
--- original/tests/theme-runtime.test.mjs
+++ delivered/tests/theme-runtime.test.mjs
@@ -0,0 +1,33 @@
+import assert from 'node:assert/strict';
+import test from 'node:test';
+import vm from 'node:vm';
+import { themeBootstrap, initializeTheme, THEME_STORAGE_KEY } from '../src/providers/theme/theme-runtime.mjs';
+
+function environment(saved, dark, blocked = false) {
+  const attrs = {};
+  const context = vm.createContext({
+    window: {localStorage: {getItem(key) { assert.equal(key, THEME_STORAGE_KEY); if (blocked) throw Error('storage blocked'); return saved; }}, matchMedia(query) { assert.equal(query, '(prefers-color-scheme: dark)'); return {matches: dark}; }},
+    document: {documentElement: {setAttribute(key,value) { attrs[key] = value; }}},
+  });
+  return {context, attrs};
+}
+for (const [stored, dark, expected] of [[null,false,'light'],[null,true,'dark'],['light',true,'light'],['dark',false,'dark'],['system',true,'dark'],['system',false,'light'],['invalid',true,'dark']]) {
+  test(`initial bootstrap: saved=${stored}, OS dark=${dark}`, () => {
+    const {context,attrs} = environment(stored,dark);
+    vm.runInContext(themeBootstrap,context);
+    assert.equal(attrs['data-theme'],expected);
+  });
+}
+test('bootstrap handles unavailable storage', () => {
+  const {context,attrs} = environment(null,true,true);
+  vm.runInContext(themeBootstrap,context);
+  assert.equal(attrs['data-theme'],'dark');
+});
+test('same runtime applies explicit and system selections', () => {
+  const {context,attrs} = environment('light',true);
+  const fn = vm.runInContext(`(${initializeTheme.toString()})`,context);
+  assert.equal(fn('dark').resolvedTheme,'dark');
+  assert.equal(fn('light').resolvedTheme,'light');
+  assert.equal(fn('system').resolvedTheme,'dark');
+  assert.equal(attrs['data-theme'],'dark');
+});
```
