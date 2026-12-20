import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { X } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { useAdminLocale } from '@/features/services/i18n'
import { labels } from './labels'
import { ROUTES } from '@/routes/paths'

/**
 * Reports & complaints (both directions: patients reporting providers and providers reporting patients) and review
 * moderation. Reports can be filtered by status, category, who reported whom and by one person; a case shows both
 * sides, the booking, the full history and the resolution, and takes replies, requests for information, internal
 * notes, recorded administrative actions with their outcome, and status changes.
 */

type Mode = 'reports' | 'reviews'
type Ref = { _id: string; fullName?: string; nameAr?: string; nameEn?: string }
type Attachment = { _id: string; name: string }
type Event = { _id: string; type: string; actorId: string; actorRole: string; audience: string; text?: string; previous?: string; next?: string; outcome?: string; createdAt: string; attachments?: Attachment[] }
type Row = {
  _id: string; bookingId: string; createdAt: string
  reporterName?: string; reportedName?: string; reporterRole?: string; reportedRole?: string
  reporterUserId?: string; reportedUserId?: string
  category?: string; description?: string; status?: string
  resolution?: { outcome?: string; summary?: string; at?: string }
  providerProfileId?: Ref; patientUserId?: string; stars?: number; comment?: string; visibility?: string
  reportedInvited?: boolean; events?: Event[]
  moderationHistory?: { _id: string; actorId: string; previous: string; next: string; reason: string; at: string }[]
  booking?: { status: string; scheduledAt: string; catalogId?: Ref; patientId?: Ref }
}
type Page = { items: Row[]; total: number; page: number; limit: number; counts?: { _id: string; count: number }[] }
type Envelope<T> = { status: string; data: T }

const states = ['submitted', 'under_review', 'waiting_for_user', 'resolved', 'rejected', 'closed']
// both directions: what patients report about providers and what providers report about patients
const categories = ['inappropriate_conduct', 'harassment', 'verbal_abuse', 'fraud', 'safety', 'unprofessional', 'missed_appointment', 'service_quality', 'booking_issue', 'incorrect_information', 'other']
// what the team did about a case (Client/Admin API utils/feedbackPolicy.js adminOutcomes)
const outcomes = ['no_violation', 'warning_issued', 'account_suspended', 'account_reactivated', 'booking_reviewed', 'referred', 'other']
const transitions: Record<string, string[]> = { submitted: ['under_review', 'rejected'], under_review: ['resolved', 'rejected'], waiting_for_user: ['under_review', 'resolved', 'rejected'], resolved: ['closed'], rejected: ['closed'], closed: [] }
const OBJECT_ID = /^[a-f\d]{24}$/i

const box = 'rounded-xl border bg-card p-4 sm:p-5 space-y-3'
const input = 'w-full rounded-md border bg-background p-2 text-sm'
const date = (v: string, locale: string) => new Date(v).toLocaleString(locale, { timeZone: 'Africa/Cairo' })

function useLabels() {
  const { locale, t } = useAdminLocale()
  return { locale, t, l: (key?: string) => (key ? (labels[key]?.[locale === 'ar' ? 1 : 0] ?? key) : '—') }
}

/** One GET at a time; state only changes when the answer arrives (no synchronous setState in the effect) */
function useRecord<T>(url: string | null, valid: (data: T) => boolean, { keep = false }: { keep?: boolean } = {}) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<{ key: string; data: T | null; error: boolean } | null>(null)
  const key = url ? `${url}#${version}` : ''
  useEffect(() => {
    if (!url) return
    let current = true
    api.get<Envelope<T>>(url)
      .then((r) => {
        if (r.status !== 'success' || !valid(r.data)) throw new Error('Invalid response')
        if (current) setResult({ key, data: r.data, error: false })
      })
      .catch(() => { if (current) setResult({ key, data: null, error: true }) })
    return () => { current = false }
    // valid is a pure check that never changes meaning
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, key])
  const settled = result?.key === key
  // keep: show the last answer while a reload is on its way (a case page after saving an action)
  return { data: settled ? result.data : keep ? (result?.data ?? null) : null, error: settled && result.error, loading: Boolean(url) && !settled, reload: () => setVersion((n) => n + 1) }
}

export function FeedbackPage({ mode }: { mode: Mode }) {
  const { t, l, locale } = useLabels()
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [role, setRole] = useState('')
  const [reported, setReported] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState('newest')
  const base = mode === 'reports' ? ROUTES.complaints : ROUTES.reviews

  // "all reports about / by this person" (set from a case page through the URL)
  const person = mode === 'reports'
    ? (['reportedUserId', 'reporterUserId'] as const).map((key) => ({ key, value: params.get(key) ?? '' })).find((p) => OBJECT_ID.test(p.value)) ?? null
    : null
  const personName = params.get('name') || ''
  const clearPerson = () => { const next = new URLSearchParams(params); next.delete('reportedUserId'); next.delete('reporterUserId'); next.delete('name'); setParams(next, { replace: true }); setPage(1) }

  const filters: Record<string, string> = mode === 'reports'
    ? { status, category, reporterRole: role, reportedRole: reported, from, to, sort, ...(person ? { [person.key]: person.value } : {}) }
    : { visibility: status, stars: category }
  const qs = new URLSearchParams({ page: String(page), limit: '20', ...(term ? { search: term } : {}), ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) }).toString()
  const list = useRecord<Page>(id ? null : `/feedback/${mode}?${qs}`, (d) => Array.isArray(d?.items))
  const data = list.data

  if (id) return <Detail key={`${mode}-${id}`} mode={mode} id={id} back={() => navigate(base)} />
  const update = (setter: (s: string) => void, value: string) => { setter(value); setPage(1) }

  return (
    <main className="space-y-5 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold">{mode === 'reports' ? t('Reports & Complaints', 'البلاغات والشكاوى') : t('Reviews Management', 'إدارة التقييمات')}</h1>
        <p className="text-muted-foreground">{t('Authorized case and review management', 'إدارة الحالات والتقييمات وفق الصلاحيات')}</p>
      </header>
      <div className="flex gap-2">
        <Button variant={mode === 'reports' ? 'default' : 'outline'} asChild><Link to={ROUTES.complaints}>{t('Reports', 'البلاغات')}</Link></Button>
        <Button variant={mode === 'reviews' ? 'default' : 'outline'} asChild><Link to={ROUTES.reviews}>{t('Reviews', 'التقييمات')}</Link></Button>
      </div>

      {mode === 'reports' && data?.counts && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          <div className={box}><p>{t('Total', 'الإجمالي')}</p><strong className="text-2xl">{data.counts.reduce((n, r) => n + r.count, 0)}</strong></div>
          {states.map((s) => <div key={s} className={box}><p>{l(s)}</p><strong className="text-2xl">{data.counts?.find((r) => r._id === s)?.count ?? 0}</strong></div>)}
        </div>
      )}

      <section className={box}>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setTerm(search); setPage(1) }}>
          <input aria-label={t('Search', 'بحث')} placeholder={t('Name, text or reference', 'الاسم أو النص أو الرقم المرجعي')} className={`${input} max-w-sm`} value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button type="submit">{t('Search', 'بحث')}</Button>
          <Button variant="outline" type="button" onClick={list.reload}>{t('Refresh', 'تحديث')}</Button>
        </form>
        {person ? (
          <p className="inline-flex flex-wrap items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-sm">
            {person.key === 'reportedUserId' ? t('Reports about', 'البلاغات المقدمة ضد') : t('Reports by', 'البلاغات المقدمة من')}{' '}
            <strong>{personName || person.value}</strong>
            <button type="button" onClick={clearPerson} className="rounded-full p-0.5 hover:bg-muted" aria-label={t('Clear this filter', 'إزالة هذا الفلتر')}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label>{t('Status', 'الحالة')}<select className={input} value={status} onChange={(e) => update(setStatus, e.target.value)}><option value="">{t('All', 'الكل')}</option>{(mode === 'reports' ? states : ['published', 'hidden', 'rejected']).map((s) => <option key={s} value={s}>{l(s)}</option>)}</select></label>
          <label>{mode === 'reports' ? t('Category', 'الفئة') : t('Stars', 'النجوم')}<select className={input} value={category} onChange={(e) => update(setCategory, e.target.value)}><option value="">{t('All', 'الكل')}</option>{(mode === 'reports' ? categories : ['1', '2', '3', '4', '5']).map((s) => <option key={s} value={s}>{l(s)}</option>)}</select></label>
          {mode === 'reports' && <>
            <label>{t('Reporter role', 'دور مقدم البلاغ')}<select className={input} value={role} onChange={(e) => update(setRole, e.target.value)}><option value="">{t('All', 'الكل')}</option>{['patient', 'provider'].map((s) => <option key={s} value={s}>{l(s)}</option>)}</select></label>
            <label>{t('Reported role', 'دور الطرف المبلّغ عنه')}<select className={input} value={reported} onChange={(e) => update(setReported, e.target.value)}><option value="">{t('All', 'الكل')}</option>{['patient', 'provider'].map((s) => <option key={s} value={s}>{l(s)}</option>)}</select></label>
            <label>{t('From date (UTC)', 'من تاريخ (UTC)')}<input type="date" className={input} value={from} onChange={(e) => update(setFrom, e.target.value)} /></label>
            <label>{t('Before date (UTC)', 'قبل تاريخ (UTC)')}<input type="date" className={input} value={to} onChange={(e) => update(setTo, e.target.value)} /></label>
            <label>{t('Sort', 'الترتيب')}<select className={input} value={sort} onChange={(e) => update(setSort, e.target.value)}><option value="newest">{t('Newest', 'الأحدث')}</option><option value="oldest">{t('Oldest', 'الأقدم')}</option></select></label>
          </>}
        </div>
      </section>

      {list.error ? <p role="alert">{t('Could not load records. Check permissions and retry.', 'تعذر تحميل السجلات. تحقق من الصلاحيات وحاول مرة أخرى.')}</p>
        : list.loading ? <p role="status">{t('Loading…', 'جارٍ التحميل…')}</p>
        : data && (
          <section className={box}>
            {data.items.length === 0 ? <p>{t('No matching records.', 'لا توجد سجلات مطابقة.')}</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead><tr className="border-b">{[t('Reference', 'المرجع'), t('Participants', 'الأطراف'), mode === 'reports' ? t('Category', 'الفئة') : t('Rating', 'التقييم'), t('Booking', 'الحجز'), t('Date', 'التاريخ'), t('Status', 'الحالة'), t('Details', 'التفاصيل')].map((s) => <th key={s} className="p-2 text-start">{s}</th>)}</tr></thead>
                  <tbody>
                    {data.items.map((r) => (
                      <tr key={r._id} className="border-b">
                        <td className="p-2 font-mono text-xs">{r._id}</td>
                        <td className="p-2">{mode === 'reports' ? <>{r.reporterName || '—'} ({l(r.reporterRole)})<br />{r.reportedName || '—'} ({l(r.reportedRole)})</> : r.providerProfileId?.fullName || '—'}</td>
                        <td className="p-2">{mode === 'reports' ? l(r.category) : `${r.stars}/5`}</td>
                        <td className="p-2 font-mono text-xs">{r.bookingId}</td>
                        <td className="p-2">{date(r.createdAt, locale)}</td>
                        <td className="p-2">{l(mode === 'reports' ? r.status : r.visibility || 'published')}</td>
                        <td className="p-2"><Link className="underline" to={`${base}/${r._id}`}>{t('Open', 'فتح')}</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('Previous', 'السابق')}</Button>
              <span>{page} / {Math.max(1, Math.ceil(data.total / data.limit))}</span>
              <Button variant="outline" disabled={page * data.limit >= data.total} onClick={() => setPage((p) => p + 1)}>{t('Next', 'التالي')}</Button>
            </div>
          </section>
        )}
    </main>
  )
}

function Detail({ mode, id, back }: { mode: Mode; id: string; back: () => void }) {
  const { t, l, locale } = useLabels()
  const endpoint = `/feedback/${mode}/${encodeURIComponent(id)}`
  const record = useRecord<Row>(endpoint, (d) => Boolean(d?._id), { keep: true })
  const row = record.data
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [success, setSuccess] = useState(false)
  const [action, setAction] = useState('status')
  const [status, setStatus] = useState('')
  const [outcome, setOutcome] = useState('')
  const [audience, setAudience] = useState('reporter')
  const [text, setText] = useState('')
  const [files, setFiles] = useState<Record<string, string>>({})

  // an outcome is required for an administrative action and can be recorded when a case is resolved or rejected
  const outcomeRequired = mode === 'reports' && action === 'admin_action'
  const outcomeAllowed = outcomeRequired || (mode === 'reports' && action === 'status' && ['resolved', 'rejected'].includes(status))

  async function save(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true); setFailed(false); setSuccess(false)
    try {
      const payload = mode === 'reviews'
        ? { visibility: status, reason: text }
        : { action, status, audience, text, ...(outcomeAllowed && outcome ? { outcome } : {}) }
      const r = await api.patch<Envelope<Row>>(endpoint, payload)
      if (r.status !== 'success') throw new Error('Invalid response')
      setText(''); setStatus(''); setOutcome(''); setSuccess(true); setFiles({})
      record.reload()
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  async function evidence(a: Attachment) {
    try {
      const r = await api.get<Envelope<{ url: string }>>(`${endpoint}/evidence/${encodeURIComponent(a._id)}`)
      if (!r.data?.url) throw new Error('Invalid response')
      setFiles((prev) => ({ ...prev, [a._id]: r.data.url }))
    } catch { setFailed(true) }
  }

  const personLink = (key: 'reportedUserId' | 'reporterUserId', userId?: string, name?: string) =>
    userId ? `${ROUTES.complaints}?${new URLSearchParams({ [key]: userId, ...(name ? { name } : {}) })}` : null
  const actions = ['status', 'reply', 'request_information', 'note', 'admin_action'].filter((a) => a === 'note' || a === 'status' || a === 'admin_action' || !['resolved', 'rejected', 'closed'].includes(row?.status || ''))

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex justify-between gap-3">
        <Button variant="outline" onClick={back}>{t('Back', 'رجوع')}</Button>
        <Button variant="outline" onClick={() => { setFiles({}); record.reload() }}>{t('Refresh', 'تحديث')}</Button>
      </div>
      <h1 className="text-2xl font-semibold">{mode === 'reports' ? t('Report details', 'تفاصيل البلاغ') : t('Review moderation', 'مراجعة التقييم')}</h1>
      {(failed || record.error) && <p role="alert">{t('Operation failed. Refresh and check the permitted action.', 'تعذرت العملية. حدّث الصفحة وتحقق من الإجراء المسموح.')}</p>}
      {success && <p role="status">{t('Saved successfully.', 'تم الحفظ بنجاح.')}</p>}
      {record.loading && !row ? <p>{t('Loading…', 'جارٍ التحميل…')}</p> : row && <>
        <section className={box}>
          <p className="break-all font-mono text-xs">{row._id}</p>
          <p>{l(mode === 'reports' ? row.status : row.visibility || 'published')}</p>
          <p>{date(row.createdAt, locale)}</p>
          {mode === 'reports' ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-3">
                <p className="text-sm text-muted-foreground">{t('Reporter', 'مقدم البلاغ')} · {l(row.reporterRole)}</p>
                <p className="font-medium"><bdi>{row.reporterName || '—'}</bdi></p>
                {personLink('reporterUserId', row.reporterUserId, row.reporterName) && <Link className="text-sm underline" to={personLink('reporterUserId', row.reporterUserId, row.reporterName)!}>{t('All reports by this person', 'كل البلاغات المقدمة منه')}</Link>}
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-sm text-muted-foreground">{t('Reported party', 'الطرف المبلّغ عنه')} · {l(row.reportedRole)}</p>
                <p className="font-medium"><bdi>{row.reportedName || '—'}</bdi></p>
                {personLink('reportedUserId', row.reportedUserId, row.reportedName) && <Link className="text-sm underline" to={personLink('reportedUserId', row.reportedUserId, row.reportedName)!}>{t('All reports about this person', 'كل البلاغات المقدمة ضده')}</Link>}
              </div>
            </div>
            <p className="font-medium">{l(row.category)}</p>
            <p className="whitespace-pre-wrap break-words"><bdi>{row.description}</bdi></p>
          </> : <>
            <p>{row.providerProfileId?.fullName} · {row.stars}/5 ★</p>
            <p>{row.booking?.patientId?.fullName || row.patientUserId}</p>
            <p className="whitespace-pre-wrap break-words"><bdi>{row.comment}</bdi></p>
          </>}
          <div className="border-t pt-3">
            <p>{t('Booking', 'الحجز')}: <span className="break-all font-mono text-xs">{row.bookingId}</span></p>
            {row.booking && <>
              <p>{locale === 'ar' ? row.booking.catalogId?.nameAr : row.booking.catalogId?.nameEn} · {l(row.booking.status)}</p>
              <p>{date(row.booking.scheduledAt, locale)}</p>
            </>}
          </div>
          {mode === 'reports' && row.resolution?.at && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <p className="font-medium">{t('Resolution', 'القرار النهائي')}{row.resolution.outcome ? ` · ${l(row.resolution.outcome)}` : ''}</p>
              <p className="text-xs text-muted-foreground">{date(row.resolution.at, locale)}</p>
              {row.resolution.summary && <p className="mt-1 whitespace-pre-wrap break-words text-sm"><bdi>{row.resolution.summary}</bdi></p>}
            </div>
          )}
        </section>

        <section className={box}>
          <h2 className="font-semibold">{t('History', 'السجل')}</h2>
          {mode === 'reports'
            ? row.events?.map((ev) => (
              <article key={ev._id} className="space-y-2 rounded-lg border p-3">
                <p className="font-medium">{l(ev.type)} · {l(ev.audience)}{ev.outcome ? ` · ${l(ev.outcome)}` : ''}</p>
                <p className="break-all text-xs text-muted-foreground">{l(ev.actorRole)} · <bdi>{ev.actorId}</bdi> · <bdi>{date(ev.createdAt, locale)}</bdi></p>
                {ev.previous && ev.previous !== ev.next && <p>{l(ev.previous)} → {l(ev.next)}</p>}
                <p className="whitespace-pre-wrap break-words"><bdi>{ev.text}</bdi></p>
                {ev.attachments?.map((a) => (
                  <div key={a._id} className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => void evidence(a)}>{t('Prepare evidence', 'تجهيز الدليل')}: {a.name}</Button>
                    {files[a._id] && <a className="underline" target="_blank" rel="noreferrer" href={files[a._id]}>{t('Download', 'تنزيل')}</a>}
                  </div>
                ))}
              </article>
            ))
            : row.moderationHistory?.map((ev) => (
              <article key={ev._id} className="rounded-lg border p-3">
                <p>{l(ev.previous)} → {l(ev.next)}</p>
                <p className="break-all text-sm"><bdi>{ev.actorId}</bdi> · <bdi>{date(ev.at, locale)}</bdi></p>
                <p className="whitespace-pre-wrap break-words"><bdi>{ev.reason}</bdi></p>
              </article>
            ))}
        </section>

        <form className={box} onSubmit={save}>
          <h2 className="font-semibold">{t('Administrative action', 'إجراء إداري')}</h2>
          {mode === 'reports' && (
            <label>{t('Action', 'الإجراء')}
              <select className={input} value={action} onChange={(e) => { setAction(e.target.value); setStatus(''); setOutcome('') }}>
                {actions.map((a) => <option key={a} value={a}>{l(a)}</option>)}
              </select>
            </label>
          )}
          {(mode === 'reviews' || action === 'status') && (
            <label>{t('New status', 'الحالة الجديدة')}
              <select className={input} required value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">{t('Choose', 'اختر')}</option>
                {(mode === 'reviews' ? ['published', 'hidden', 'rejected'] : (transitions[row.status || ''] || [])).map((s) => <option key={s} value={s}>{l(s)}</option>)}
              </select>
            </label>
          )}
          {outcomeAllowed && (
            <label>{outcomeRequired ? t('Outcome', 'النتيجة') : t('Outcome (optional)', 'النتيجة (اختياري)')}
              <select className={input} required={outcomeRequired} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                <option value="">{t('Choose', 'اختر')}</option>
                {outcomes.map((o) => <option key={o} value={o}>{l(o)}</option>)}
              </select>
            </label>
          )}
          {outcomeRequired && (
            <p className="text-sm text-muted-foreground">{t('Recorded internally. To suspend or reactivate an account, open the person from Patients or Provider applications; then record it here.', 'يُسجَّل داخليًا. لإيقاف حساب أو إعادة تفعيله افتح الشخص من صفحة المرضى أو طلبات مقدمي الخدمة، ثم سجّل الإجراء هنا.')}</p>
          )}
          {mode === 'reports' && ['reply', 'request_information'].includes(action) && (
            <label>{t('Recipient', 'المستلم')}
              <select className={input} value={audience} onChange={(e) => setAudience(e.target.value)}>
                <option value="reporter">{l('reporter')}</option>
                {(row.reportedInvited || action === 'request_information') && <option value="reported">{l('reported')}</option>}
              </select>
            </label>
          )}
          <label>{t('Message or reason', 'الرسالة أو السبب')}<textarea className={input} rows={4} required maxLength={mode === 'reviews' ? 1000 : 4000} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <p className="text-sm text-muted-foreground">{t('Confirm the recipient and keep confidential investigation notes internal.', 'تحقق من المستلم واجعل ملاحظات التحقيق السرية داخلية.')}</p>
          <Button type="submit" disabled={busy || !text.trim() || ((mode === 'reviews' || action === 'status') && !status) || (outcomeRequired && !outcome)}>
            {busy ? t('Saving…', 'جارٍ الحفظ…') : t('Save action', 'حفظ الإجراء')}
          </Button>
        </form>
      </>}
    </main>
  )
}
