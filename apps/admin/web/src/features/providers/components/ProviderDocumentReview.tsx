/**
 * src/features/providers/components/ProviderDocumentReview.tsx
 * ------------------------------------------------------------------
 * Reviews a provider's documents one after another without leaving the admin: each file opens in place (an image or
 * a PDF) under the name the provider saw in the app, with the decision pinned below it. After a decision the next
 * document waiting for one opens by itself; Previous / Next move through the others.
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'

import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, FileText, ImageOff, Loader2, RotateCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { formatDateTime, formatEnumLabel } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';
import { useLazyGetDocumentDownloadUrlQuery } from '../api';
import { getDocumentStatusBadgeVariant } from '../hooks/useProviders';
import { DocumentAdvisoryPanel } from '@/features/verification/components/DocumentAdvisoryPanel';
import type { DocumentAdvisory } from '../types';
import { approveReviewedSequentially } from '@/features/verification/lib/reviewBatch';

export interface ReviewableDocument {
  isActiveVersion?: boolean;
  advisory?: DocumentAdvisory | null;
  suggestedLabel?: string;
  id: string;
  /** The name the provider saw in the app, in the admin's language. */
  label: string;
  status: string;
  fileName?: string | null;
  createdAt: string;
  rejectionReason?: string | null;
}

/** Ready-made reasons; the text goes to the provider as written, in Arabic. Labels follow the admin's language. */
const QUICK_REASONS = [
  { en: 'Unclear', ar: 'غير واضح', text: 'المستند مش واضح. صوّره تاني في مكان منوّر ومن غير انعكاس.' },
  { en: 'Cut off', ar: 'غير مكتمل', text: 'المستند مش ظاهر كله. لازم الصفحة كلها تبان بأطرافها.' },
  { en: 'Expired', ar: 'منتهي الصلاحية', text: 'المستند ده منتهي. ارفع نسخة سارية.' },
  { en: 'Wrong document', ar: 'مستند غير صحيح', text: 'ده مش المستند المطلوب هنا. ارفع المستند الصح.' },
  { en: 'Name does not match', ar: 'الاسم غير مطابق', text: 'الاسم اللي في المستند مش زي الاسم اللي في حسابك.' },
  { en: 'No stamp or signature', ar: 'بدون ختم أو توقيع', text: 'المستند ناقصه ختم أو توقيع الجهة اللي أصدرته.' },
] as const;

const REASON_MIN = 5;
const REASON_MAX = 500;

type FileKind = 'image' | 'pdf' | 'other';
const kindOf = (name?: string | null): FileKind => {
  const ext = name?.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'pdf';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) return 'image';
  return 'other';
};

interface ProviderDocumentReviewProps {
  applicationId: string;
  canDecide?: boolean;
  documents: ReviewableDocument[];
  startId: string;
  onClose: () => void;
  onApprove: (docId: string) => Promise<boolean>;
  onReject: (docId: string, reason: string) => Promise<boolean>;
}

export function ProviderDocumentReview({ applicationId, canDecide = true, documents, startId, onClose, onApprove, onReject }: ProviderDocumentReviewProps) {
  const { t, text: adminText } = useAdminTextLocale();
  const [currentId, setCurrentId] = useState(startId);
  const [decided, setDecided] = useState<string[]>([]);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | 'batch' | null>(null);
  const [markedReviewed, setMarkedReviewed] = useState<string[]>([]);
  const [previewed, setPreviewed] = useState<{id:string;url:string} | null>(null);
  const [turns, setTurns] = useState(0);
  const [file, setFile] = useState<{ id: string; url: string | null; name: string | null; error: string | null } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [requestDownloadUrl] = useLazyGetDocumentDownloadUrlQuery();

  const index = documents.findIndex((doc) => doc.id === currentId);
  const current = index >= 0 ? documents[index] : null;
  const loaded = file && current && file.id === current.id ? file : null;
  const name = loaded?.name || current?.fileName || null;
  const kind = kindOf(name);
  const isPending = canDecide && current?.isActiveVersion !== false && current?.status === 'pending' && !decided.includes(current.id);
  const reasonLength = reason.trim().length;
  const pendingDocs = documents.filter(doc => doc.isActiveVersion !== false && doc.status === 'pending' && !decided.includes(doc.id));
  const waiting = pendingDocs.length;
  const reviewedIds = canDecide ? markedReviewed.filter(id => pendingDocs.some(doc => doc.id === id)) : [];
  const currentMarked = !!current && reviewedIds.includes(current.id);
  const canMark = Boolean(isPending && loaded?.url && failedUrl !== loaded.url && previewed?.id === current?.id && previewed?.url === loaded.url);

  // A fresh short-lived link for the document on screen (the backend signs it; the browser never sees credentials).
  const currentDocId = current?.id ?? null;
  useEffect(() => {
    if (!currentDocId) return;
    let alive = true;
    requestDownloadUrl({ id: applicationId, docId: currentDocId })
      .unwrap()
      .then((result) => {
        if (alive) setFile({ id: currentDocId, url: result.url || null, name: result.fileName ?? null, error: null });
      })
      .catch((error) => {
        if (alive) setFile({ id: currentDocId, url: null, name: null, error: queryErrorMessage(error, 'Failed to open document') });
      });
    return () => {
      alive = false;
    };
  }, [applicationId, currentDocId, requestDownloadUrl, attempt]);

  const goTo = (id: string) => {
    setCurrentId(id);
    setRejecting(false);
    setReason('');
    setTurns(0);
    setPreviewed(null);
  };

  const nextWaiting = (justDecided: string) => {
    const open = documents.filter((doc) => doc.isActiveVersion !== false && doc.status === 'pending' && doc.id !== justDecided && !decided.includes(doc.id));
    return open.find((doc) => documents.indexOf(doc) > index) ?? open[0] ?? null;
  };

  const decide = async (approve: boolean) => {
    if (!current || !isPending || busy || (approve && (!loaded?.url || failedUrl === loaded.url))) return;
    if (!approve && (reasonLength < REASON_MIN || reasonLength > REASON_MAX)) return;
    setBusy(approve ? 'approve' : 'reject');
    try {
      const ok = approve ? await onApprove(current.id) : await onReject(current.id, reason.trim());
      if (!ok) return;
      setDecided((list) => [...list, current.id]);
      setMarkedReviewed(list => list.filter(id => id !== current.id));
      const next = nextWaiting(current.id);
      if (next) goTo(next.id);
      else {
        onClose();
        toast.success(t('Every document has a decision.', 'تم اتخاذ قرار بشأن جميع المستندات.'));
      }
    } finally {
      setBusy(null);
    }
  };

  const toggleReviewed = () => {
    if (!current || busy || (!currentMarked && !canMark)) return;
    setMarkedReviewed(ids => currentMarked ? ids.filter(id=>id!==current.id) : [...new Set([...ids,current.id])]);
    if (!currentMarked) {
      const next = pendingDocs.find(doc => doc.id !== current.id && !reviewedIds.includes(doc.id));
      if (next) goTo(next.id);
    }
  };

  const approveBatch = async () => {
    if (!canDecide || busy || !reviewedIds.length) return;
    setBusy('batch');
    try {
      const result = await approveReviewedSequentially(reviewedIds,onApprove);
      setDecided(ids => [...new Set([...ids,...result.approved])]);
      setMarkedReviewed(ids => ids.filter(id => !result.approved.includes(id)));
      if (result.failed) {
        toast.error(t('Batch stopped. Earlier approvals were saved; refresh before retrying the remaining files.', 'توقفت الدفعة. تم حفظ القرارات السابقة؛ حدّث الطلب قبل إعادة محاولة الملفات المتبقية.'));
        // A failed response can be ambiguous (the server may have committed). Never auto-retry.
        onClose();
      } else {
        toast.success(t(`${result.approved.length} reviewed documents approved.`, `تم اعتماد ${result.approved.length} مستندات تمت مراجعتها.`));
        onClose();
      }
    } finally { setBusy(null); }
  };

  const addReason = (text: string) =>
    setReason((value) => {
      const trimmed = value.trim();
      if (!trimmed || QUICK_REASONS.some((item) => item.text === trimmed)) return text;
      if (trimmed.includes(text)) return value;
      return `${trimmed}\n${text}`.slice(0, REASON_MAX);
    });

  if (!current) return null;
  const broken = Boolean(loaded?.url) && failedUrl === loaded?.url;

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-w-5xl max-h-[94dvh] gap-0 overflow-y-auto p-0">
        <DialogHeader className="space-y-1 border-b border-border px-6 py-4 pe-14 text-start">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg">{current.label}</DialogTitle>
            <Badge variant={getDocumentStatusBadgeVariant(current.status)}>
              {adminText(formatEnumLabel(current.status))}
            </Badge>
          </div>
          <DialogDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{t(`Document ${index + 1} of ${documents.length}`, `المستند ${index + 1} من ${documents.length}`)}</span>
            {name ? <span className="truncate" dir="auto">{name}</span> : null}
            <span>{formatDateTime(current.createdAt)}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 px-6 py-4">
          {current.isActiveVersion !== false && <DocumentAdvisoryPanel review={current.advisory} suggestedLabel={current.suggestedLabel} />}
          <div className="relative flex h-[58dvh] min-h-72 items-center justify-center overflow-hidden rounded-xl bg-muted/40">
            {!loaded ? (
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label={t('Opening the file…', 'جارٍ فتح الملف…')} />
            ) : !loaded.url || broken ? (
              <div className="flex max-w-sm flex-col items-center gap-3 text-center">
                <ImageOff className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">
                  {loaded.error || (broken ? t('The link expired or the file did not load.', 'انتهت صلاحية الرابط أو تعذر تحميل الملف.') : t('This document has no file to show.', 'لا يوجد ملف لعرضه لهذا المستند.'))}
                </p>
                <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => { setFailedUrl(null); setFile(null); setPreviewed(null); setAttempt((n) => n + 1); }}>
                  {t('Try again', 'إعادة المحاولة')}
                </Button>
              </div>
            ) : kind === 'pdf' ? (
              <iframe src={loaded.url} title={current.label} referrerPolicy="no-referrer" onLoad={() => { if (loaded.url) setPreviewed({id:current.id,url:loaded.url}); }} className="h-full w-full border-0" />
            ) : kind === 'image' ? (
              <img
                src={loaded.url}
                alt={current.label}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain transition-transform duration-200 motion-reduce:transition-none"
                style={{ transform: `rotate(${turns * 90}deg)` }}
                onLoad={() => { if (loaded.url) setPreviewed({id:current.id,url:loaded.url}); }}
                onError={() => { setFailedUrl(loaded.url); setPreviewed(null); setMarkedReviewed(ids=>ids.filter(id=>id!==current.id)); }}
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <FileText className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">{t('This file type opens in a new tab.', 'يُفتح هذا النوع من الملفات في علامة تبويب جديدة.')}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={busy !== null || index <= 0} onClick={() => goTo(documents[index - 1].id)}>
                <ChevronRight className="ltr:rotate-180" aria-hidden="true" />
                {t('Previous', 'السابق')}
              </Button>
              <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={busy !== null || index >= documents.length - 1} onClick={() => goTo(documents[index + 1].id)}>
                {t('Next', 'التالي')}
                <ChevronLeft className="ltr:rotate-180" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex gap-2">
              {kind === 'image' && loaded?.url ? (
                <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => setTurns((n) => n + 1)}>
                  <RotateCw aria-hidden="true" />
                  {t('Rotate', 'تدوير')}
                </Button>
              ) : null}
              {loaded?.url ? (
                <Button asChild variant="ghost" size="sm" className="gap-1.5">
                  <a href={loaded.url} target="_blank" rel="noreferrer">
                    {t('Open in a new tab', 'فتح في علامة تبويب جديدة')}
                    <ExternalLink className="rtl:-scale-x-100" aria-hidden="true" />
                  </a>
                </Button>
              ) : null}
            </div>
          </div>

          {current.status === 'rejected' && current.rejectionReason ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p className="text-xs font-medium text-destructive">{t('Reason sent to the provider', 'السبب المرسل إلى مقدم الخدمة')}</p>
              <p className="mt-1 whitespace-pre-line">{current.rejectionReason}</p>
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 z-10 space-y-3 border-t border-border bg-card/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/85">
          {canDecide && !rejecting && (isPending || reviewedIds.length > 0) && <div className="space-y-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{t('Human-reviewed batch', 'دفعة المستندات المراجعة يدويًا')} · {reviewedIds.length}</p>
              {isPending && <Button variant="outline" size="sm" disabled={busy !== null || (!currentMarked && !canMark)} onClick={toggleReviewed}>{currentMarked ? t('Remove from batch','إزالة من الدفعة') : t('I inspected this file — add to batch','راجعت المستند بنفسي — إضافة للدفعة')}</Button>}
            </div>
            <p className="text-xs text-muted-foreground">{t('Only mark a file after reviewing its contents and issuer yourself. AI results do not select files. Approvals are saved one by one and stop at the first failure.', 'أضف الملف فقط بعد فحص محتواه والجهة المصدرة بنفسك. نتائج الذكاء الاصطناعي لا تختار الملفات. تُحفظ القرارات بالتتابع وتتوقف عند أول خطأ.')}</p>
            {reviewedIds.length > 0 && <><p className="break-words text-xs" dir="auto">{pendingDocs.filter(doc=>reviewedIds.includes(doc.id)).map(doc=>doc.label).join(' · ')}</p><Button size="sm" disabled={busy !== null} onClick={()=>void approveBatch()}>{busy==='batch'?t('Saving decisions…','جارٍ حفظ القرارات…'):t(`Approve ${reviewedIds.length} personally reviewed files`, `اعتماد ${reviewedIds.length} مستندات راجعتها بنفسي`)}</Button></>}
          </div>}
          {isPending && rejecting ? (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="providerDocumentReason" className="text-sm font-semibold">{t('Why are you rejecting this document?', 'ما سبب رفض هذا المستند؟')}</Label>
                <span className={cn('text-xs tabular-nums', reasonLength > REASON_MAX ? 'text-destructive' : 'text-muted-foreground')}>{reasonLength}/{REASON_MAX}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_REASONS.map((item) => {
                  const chosen = reason.includes(item.text);
                  return (
                    <button
                      key={item.en}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => addReason(item.text)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        chosen ? 'border-destructive/50 bg-destructive/10 text-destructive' : 'border-border bg-background hover:bg-muted',
                      )}
                    >
                      {t(item.en, item.ar)}
                    </button>
                  );
                })}
              </div>
              <Textarea
                id="providerDocumentReason"
                rows={3}
                maxLength={REASON_MAX}
                autoFocus
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t('Tell the provider what to fix…', 'وضّح لمقدم الخدمة ما يجب تصحيحه…')}
              />
              <p className="text-xs text-muted-foreground">
                {t('The provider sees this message as written and uploads a new file from the app.', 'سيرى مقدم الخدمة هذه الرسالة كما هي، ثم يرفع ملفًا جديدًا من التطبيق.')}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setRejecting(false)} disabled={busy !== null}>{t('Back', 'رجوع')}</Button>
                <Button variant="destructive" className="gap-2" onClick={() => void decide(false)} disabled={busy !== null || reasonLength < REASON_MIN}>
                  <XCircle aria-hidden="true" />
                  {busy === 'reject' ? adminText('Rejecting…') : t('Reject and send the reason', 'رفض وإرسال السبب')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {waiting
                  ? t(`${waiting} waiting for a decision`, `${waiting} بانتظار القرار`)
                  : t('Every document has a decision.', 'تم اتخاذ قرار بشأن جميع المستندات.')}
              </p>
              {isPending ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setRejecting(true)}
                    disabled={busy !== null}
                  >
                    <XCircle aria-hidden="true" />
                    {adminText('Reject')}
                  </Button>
                  <Button className="gap-2" onClick={() => void decide(true)} disabled={busy !== null || !loaded?.url || broken}>
                    <CheckCircle2 aria-hidden="true" />
                    {busy === 'approve' ? adminText('Approving…') : t('Approve document', 'قبول المستند')}
                  </Button>
                </div>
              ) : (
                <Button variant="outline" disabled={busy !== null} onClick={onClose}>{adminText('Close')}</Button>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
