'use client';

import { useRef, useState } from 'react';
import { BadgeCheck, Camera, Clock3, ShieldAlert, ShieldQuestion, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useRemovePhoto, useUploadPhoto } from '../../hooks/usePatientProfile';
import { ITEM_SECTION, photoError } from '../../lib/profile-form.mjs';

const IDENTITY = {
  verified: { icon: BadgeCheck, tone: cn(tokens.fillSuccessSoft, tokens.textSuccess) },
  pending: { icon: Clock3, tone: cn(tokens.fillInfoSoft, tokens.textInfo) },
  rejected: { icon: ShieldAlert, tone: cn(tokens.fillErrorSoft, tokens.textError) },
  none: { icon: ShieldQuestion, tone: cn(tokens.fillWarningSoft, tokens.textWarning) },
};

/** The ring of how complete the profile is */
function CompletionRing({ percent, size = 72 }) {
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90 rtl:rotate-90 rtl:-scale-y-100">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className={tokens.ringTrack} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - percent / 100)}
        className={cn(tokens.ringValue, 'transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none')}
      />
    </svg>
  );
}

/**
 * The top of the profile: the photo (upload, replace, remove), the name, the identity status, and how complete the
 * profile is, with each missing item linking to where it is filled in.
 */
export function ProfileHeader({ profile, completion, identityStatus }) {
  const t = useTranslations('patient.profile');
  const fileRef = useRef(null);
  const upload = useUploadPhoto();
  const remove = useRemovePhoto();
  const [progress, setProgress] = useState(null);
  const status = IDENTITY[identityStatus] ? identityStatus : 'none';
  const { icon: StatusIcon, tone } = IDENTITY[status];
  const busy = upload.isPending || remove.isPending;

  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const problem = photoError(file);
    if (problem) {
      toast.error(t(`errors.${problem}`));
      return;
    }
    setProgress(0);
    upload.mutate(
      { file, onProgress: setProgress },
      {
        onSuccess: () => toast.success(t('photo.updated')),
        onError: (error) => toast.error(t(`errors.${error?.status === 0 ? 'network' : error?.code === 'PHOTO_CHANGED' ? 'photoChanged' : 'photoFailed'}`)),
        onSettled: () => setProgress(null),
      },
    );
  }

  function removePhoto() {
    remove.mutate(undefined, {
      onSuccess: () => toast.success(t('photo.removed')),
      onError: () => toast.error(t('errors.generic')),
    });
  }

  const missing = completion.items.filter((item) => !item.done);

  return (
    <section
      id="profile-photo"
      aria-labelledby="profile-header-name"
      className={cn('scroll-mt-24 rounded-2xl border p-4 sm:p-6', tokens.surface, tokens.border)}
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="flex items-center gap-4 md:w-[46%]">
          <div className="relative shrink-0">
            <ProviderAvatar name={profile.displayName || profile.fullName} photoUrl={profile.photoUrl} size={96} priority />
            {progress !== null ? (
              <span className={cn('absolute inset-0 flex items-center justify-center rounded-full text-sm font-semibold tabular-nums', tokens.scrim, tokens.textOnScrim)} role="status">
                {progress}%
              </span>
            ) : null}
          </div>
          <div className="min-w-0 space-y-2">
            <h1 id="profile-header-name" className={cn('truncate text-xl leading-7 font-semibold', tokens.text)}>
              {profile.displayName || profile.fullName || t('header.noName')}
            </h1>
            {profile.displayName && profile.fullName && profile.displayName !== profile.fullName ? (
              <p className={cn('truncate text-sm', tokens.textMuted)}>{t('header.verifiedName', { name: profile.fullName })}</p>
            ) : null}
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium', tone)}>
              <StatusIcon aria-hidden="true" className="size-3.5" strokeWidth={2} />
              {t(`header.identity.${status}`)}
            </span>
            <div className="flex flex-wrap gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choose} />
              <Button type="button" size="sm" variant="secondary" loading={upload.isPending} disabled={busy} onClick={() => fileRef.current?.click()}>
                <Camera aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {profile.photoUrl ? t('photo.change') : t('photo.add')}
              </Button>
              {profile.photoUrl ? (
                <Button type="button" size="sm" variant="ghost" loading={remove.isPending} disabled={busy} onClick={removePhoto}>
                  <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {t('photo.remove')}
                </Button>
              ) : null}
            </div>
            <p className={cn('text-xs', tokens.textMuted)}>{t('photo.hint')}</p>
          </div>
        </div>

        <div className={cn('flex-1 rounded-xl border p-4', tokens.border)}>
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <CompletionRing percent={completion.percent} />
              <span className={cn('absolute inset-0 flex items-center justify-center text-base font-semibold tabular-nums', tokens.text)}>
                {completion.percent}%
              </span>
            </div>
            <div className="min-w-0">
              <p className={cn('font-semibold', tokens.text)}>
                {completion.percent === 100 ? t('header.completeTitle') : t('header.incompleteTitle')}
              </p>
              <p className={cn('text-sm', tokens.textMuted)}>
                {completion.percent === 100 ? t('header.completeBody') : t('header.incompleteBody', { count: missing.length })}
              </p>
            </div>
          </div>
          {missing.length ? (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label={t('header.missingLabel')}>
              {missing.map((item) => (
                <li key={item.key}>
                  <a
                    href={`#${ITEM_SECTION[item.key] || 'profile-personal'}`}
                    className={cn('inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors', tokens.chip, tokens.focusRing)}
                  >
                    {t(`items.${item.key}`)}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {status !== 'verified' ? (
            <Link href={PATIENT_ROUTES.verification} className={cn('mt-4 inline-flex text-sm font-semibold', tokens.inkLink)}>
              {status === 'pending' ? t('header.verificationPending') : t('header.verify')}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
