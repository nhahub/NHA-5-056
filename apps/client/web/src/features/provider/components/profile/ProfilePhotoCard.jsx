'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { useUploadPhoto } from '../../hooks/useProviderProfile';
import { providerErrorMessage } from '../../lib/error-message';
import { SectionCard } from '../common/SectionCard';
import { PhotoPicker } from '../setup/forms/PhotoPicker';

export function ProfilePhotoCard({ profile }) {
  const t = useTranslations('provider');
  const upload = useUploadPhoto();
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  if (!profile?.id) return null;
  return <SectionCard title={t('profile.photo.title')} titleId="profile-photo">
    <p className="mb-4 text-sm text-content-muted">{t('profile.photo.body')}</p>
    <PhotoPicker name={profile.fullName} photoUrl={profile.photoUrl} file={file} onFileChange={next => { setFile(next); upload.reset(); }} progress={progress} disabled={upload.isPending}/>
    {file && <Button className="mt-4" loading={upload.isPending} onClick={() => upload.mutate({ file, onProgress: setProgress }, { onSuccess: () => setFile(null), onSettled: () => setProgress(null) })}>{t('profile.photo.save')}</Button>}
    {upload.isError && <div className="mt-3"><Alert tone="error">{providerErrorMessage(upload.error,t)}</Alert></div>}
    {upload.isSuccess && <div className="mt-3" role="status"><Alert tone="success">{t('profile.photo.updated')}</Alert></div>}
  </SectionCard>;
}
