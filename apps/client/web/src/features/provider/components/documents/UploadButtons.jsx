'use client';

import { useRef } from 'react';
import { Camera, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { ACCEPTED_DOCUMENT_TYPES } from '../../lib/compress-image';

/**
 * "Take a photo" (phones open the camera) and "Upload a file" (images or PDF). `text` names the action
 * (a first file, a new file, another file); `primary` makes it the row's main call to action.
 */
export function UploadButtons({
  onFile,
  disabled,
  replace = false,
  label,
  accept = ACCEPTED_DOCUMENT_TYPES.join(','),
  allowCamera = true,
  text,
  primary = false,
  variant,
}) {
  const t = useTranslations('provider.documents');
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const look = variant ?? (primary ? 'primary' : 'secondary');

  // On phones the camera leads and the file picker follows; on larger screens the file picker is the action.
  const fileButton = (buttonVariant, className) => (
    <Button variant={buttonVariant} size="sm" disabled={disabled} onClick={() => fileRef.current?.click()} className={className}>
      <Upload aria-hidden="true" className="size-4" strokeWidth={1.75} />
      <span>
        {text ?? (replace ? t('replace') : t('upload'))}
        <span className="sr-only"> — {label}</span>
      </span>
    </Button>
  );

  function onChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onFile(file);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onChange}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onChange}
      />
      {allowCamera && (
        <Button variant={look} size="sm" disabled={disabled} onClick={() => cameraRef.current?.click()} className="sm:hidden">
          <Camera aria-hidden="true" className="size-4" strokeWidth={1.75} />
          <span>
            {t('takePhoto')}
            <span className="sr-only"> — {label}</span>
          </span>
        </Button>
      )}
      {allowCamera && look === 'primary' ? (
        <>
          {fileButton('secondary', 'sm:hidden')}
          {fileButton('primary', 'max-sm:hidden')}
        </>
      ) : (
        fileButton(look)
      )}
    </div>
  );
}
