'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, FileText, ImagePlus, Loader2, RotateCcw } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { uploadDocument } from '@/lib/api/documents';
import { cn } from '@/lib/utils/cn';
import { checkProblem } from '../lib/check-problems';

/**
 * One photo of the identity check. Choosing a file uploads it right away (progress shown); the parent gets
 * `{ documentId, fileName, mimeType, fileSize, previewUrl }` once it is stored. A failed upload can be retried, and
 * an uploaded photo can be swapped for another one.
 */
export function DocumentUploadField({
  label,
  hint,
  value = null,
  onChange,
  acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  maxSizeMB = 5,
  documentType,
  error,
  disabled = false,
}) {
  const t = useTranslations('patient.verification');
  const inputRef = useRef(null);
  const [state, setState] = useState(value ? 'done' : 'idle'); // idle | uploading | done | failed
  const [progress, setProgress] = useState(0);
  const [problem, setProblem] = useState(null);
  // retrying the same file helps only when the check could not run, not when the photo has a problem
  const [canRetry, setCanRetry] = useState(true);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(value?.previewUrl || null);

  // One local preview URL per chosen photo, shared with the parent (it shows it again on the review step)
  async function upload(chosen, previewUrl) {
    setState('uploading');
    setProgress(0);
    setProblem(null);
    try {
      const document = await uploadDocument(chosen, { documentType, onProgress: setProgress });
      setState('done');
      onChange?.({
        documentId: document.documentId,
        fileName: document.originalFileName || chosen.name,
        mimeType: document.mimeType || chosen.type,
        fileSize: document.fileSize || chosen.size,
        identityPreflight: document.identityPreflight || null,
        cardRead: document.cardRead || null,
        profileFilled: document.profileFilled || [],
        previewUrl,
      });
    } catch (failure) {
      setState('failed');
      const found = checkProblem(failure, t, { maxSizeMB });
      setCanRetry(found.canRetrySame);
      setProblem(found.text);
    }
  }

  function choose(event) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    if (!acceptedTypes.includes(chosen.type)) return setProblem(t('upload.errors.invalidType'));
    if (chosen.size > maxSizeMB * 1024 * 1024) return setProblem(t('upload.errors.tooLarge', { max: maxSizeMB }));
    const previewUrl = chosen.type.startsWith('image/') ? URL.createObjectURL(chosen) : null;
    setFile(chosen);
    setPreview(previewUrl);
    onChange?.(null);
    upload(chosen, previewUrl);
  }

  const busy = state === 'uploading';
  const fileName = file?.name || value?.fileName;
  const imagesOnly = acceptedTypes.every((type) => type.startsWith('image/'));

  return (
    <div className="space-y-3">
      <div>
        <p className={cn('text-sm font-semibold', tokens.text)}>{label}</p>
        {hint ? <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{hint}</p> : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={acceptedTypes.join(',')}
        onChange={choose}
        disabled={disabled || busy}
        className="sr-only"
        aria-label={label}
      />

      {state === 'idle' && !fileName ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          className={cn(
            'flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors',
            error ? tokens.borderError : tokens.border,
            tokens.hoverFill,
            tokens.focusRing,
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <span className={cn('flex size-12 items-center justify-center rounded-full', tokens.fillBrandSoft)}>
            <ImagePlus aria-hidden="true" className={cn('size-6', tokens.textBrand)} strokeWidth={1.75} />
          </span>
          <span className={cn('text-sm font-semibold', tokens.text)}>{t('upload.selectFile')}</span>
          <span className={cn('text-xs', tokens.textMuted)}>
            {imagesOnly ? t('upload.acceptedImages') : t('upload.acceptedTypes')} · {t('upload.maxSize', { max: maxSizeMB })}
          </span>
        </button>
      ) : (
        <div className={cn('overflow-hidden rounded-2xl border', state === 'failed' ? tokens.borderError : tokens.border, tokens.surface)}>
          <div className={cn('flex h-48 items-center justify-center', tokens.surfaceAlt)}>
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob:) of the chosen photo
              <img src={preview} alt="" className="h-full w-full object-contain" />
            ) : (
              <FileText aria-hidden="true" className={cn('size-10', tokens.textMuted)} strokeWidth={1.5} />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex min-w-0 items-center gap-2">
              {busy ? <Loader2 aria-hidden="true" className={cn('size-4 shrink-0 animate-spin', tokens.textBrand)} />
                : state === 'done' ? <CheckCircle2 aria-hidden="true" className={cn('size-4 shrink-0', tokens.textSuccess)} />
                  : null}
              <span className={cn('truncate text-sm', tokens.text)}>
                {fileName}{state === 'done' ? <span className={cn('ms-2 text-xs', tokens.textSuccess)}>· {t('upload.documentUploaded')}</span> : null}
              </span>
            </div>
            <div className="flex gap-2">
              {state === 'failed' && file && canRetry ? (
                <Button type="button" size="sm" variant="secondary" onClick={() => upload(file, preview)}>
                  <RotateCcw aria-hidden="true" className="size-4" />{t('upload.retry')}
                </Button>
              ) : null}
              {!busy ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => inputRef.current?.click()} disabled={disabled}>
                  {t('upload.change')}
                </Button>
              ) : null}
            </div>
          </div>
          {busy ? (
            <div className="px-3 pb-3" aria-live="polite">
              <div className={cn('h-1.5 overflow-hidden rounded-full', tokens.progressTrack)}>
                <div className={cn('h-full rounded-full transition-[width]', tokens.progressValue)} style={{ width: `${progress}%` }} />
              </div>
              <p className={cn('mt-1.5 text-xs', tokens.textMuted)}>{progress >= 100 ? t('check.checking') : `${t('upload.uploading')} ${progress}%`}</p>
            </div>
          ) : null}
        </div>
      )}

      {problem || error ? <Alert tone="error">{problem || error}</Alert> : null}
    </div>
  );
}
