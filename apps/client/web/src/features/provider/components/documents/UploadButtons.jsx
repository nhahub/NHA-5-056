'use client';

import { useRef } from 'react';
import { Camera, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { ACCEPTED_DOCUMENT_TYPES } from '../../lib/compress-image';

/** "Take a photo" (phones open the camera) and "Upload a file" (images or PDF). */
export function UploadButtons({ onFile, disabled, replace = false, label, accept = ACCEPTED_DOCUMENT_TYPES.join(','), allowCamera = true }) {
  const t = useTranslations('provider.documents');
  const fileRef = useRef(null);
  const cameraRef = useRef(null);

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
      {allowCamera && <Button variant="secondary" size="sm" disabled={disabled} onClick={() => cameraRef.current?.click()} className="sm:hidden">
        <Camera aria-hidden="true" className="size-4" strokeWidth={1.75} />
        <span>
          {t('takePhoto')}
          <span className="sr-only"> — {label}</span>
        </span>
      </Button>}
      <Button variant="secondary" size="sm" disabled={disabled} onClick={() => fileRef.current?.click()}>
        <Upload aria-hidden="true" className="size-4" strokeWidth={1.75} />
        <span>
          {replace ? t('replace') : t('upload')}
          <span className="sr-only"> — {label}</span>
        </span>
      </Button>
    </div>
  );
}
