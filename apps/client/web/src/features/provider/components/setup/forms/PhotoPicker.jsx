'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { ACCEPTED_PHOTO_TYPES, prepareUpload } from '../../../lib/compress-image';
import { providerErrorMessage } from '../../../lib/error-message';
import { ProviderAvatar } from '../../common/ProviderAvatar';

/**
 * Picks the profile photo and shows it right away. The file is uploaded when the form is saved
 * (the profile must exist first). Big phone photos are shrunk on the device before upload.
 */
export function PhotoPicker({ name, photoUrl, file, onFileChange, progress, disabled = false }) {
  const t = useTranslations('provider.profileForm.photo');
  const tp = useTranslations('provider');
  const inputRef = useRef(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState(null);
  // One preview link per chosen file, released when the file changes or the picker closes
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  async function onChange(event) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    setError(null);
    setPreparing(true);
    try {
      onFileChange(await prepareUpload(selected, { accept: ACCEPTED_PHOTO_TYPES, maxEdge: 1024 }));
    } catch (prepError) {
      setError(providerErrorMessage(prepError, tp));
    } finally { setPreparing(false); }
  }

  const hasPhoto = Boolean(file || photoUrl);

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        {previewUrl ? (
          // Local blob preview: next/image can't optimize blob: URLs.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" className="size-20 rounded-full object-cover" />
        ) : (
          <ProviderAvatar name={name} photoUrl={photoUrl} size={80} />
        )}
        {progress !== null && progress !== undefined ? (
          <span
            className={cn('absolute inset-0 flex items-center justify-center rounded-full text-xs font-semibold tabular-nums', tokens.scrim, tokens.textOnScrim)}
            aria-live="polite"
          >
            {progress}%
          </span>
        ) : null}
      </div>
      <div className="min-w-0">
        <input ref={inputRef} type="file" accept={ACCEPTED_PHOTO_TYPES.join(',')} className="sr-only" tabIndex={-1} disabled={disabled || preparing} onChange={onChange} aria-hidden="true" />
        <Button type="button" disabled={disabled || preparing} variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
          <Camera aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {hasPhoto ? t('change') : t('add')}
        </Button>
        {file && <Button type="button" variant="ghost" size="sm" disabled={disabled || preparing} onClick={() => { onFileChange(null); setError(null); }}>{t('cancelSelection')}</Button>}
        <p className={cn('mt-1.5 text-xs leading-[18px]', error ? tokens.textError : tokens.textMuted)} role={error ? 'alert' : undefined}>
          {error ?? (file ? t('pending') : t('hint'))}
        </p>
      </div>
    </div>
  );
}
