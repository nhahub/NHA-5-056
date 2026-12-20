'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/**
 * One card of the profile page: a titled form with its own save. The save stays off until something changed;
 * "Saved" answers the save in place (announced to screen readers).
 */
export function ProfileSection({ id, icon: Icon, title, hint, badge, form, children, footerNote }) {
  const t = useTranslations('patient.profile');
  const [open,setOpen] = useState(id === 'profile-personal');
  useEffect(() => { const reveal=()=>{if(window.location.hash===`#${id}`)setOpen(true);}; reveal();window.addEventListener('hashchange',reveal);const onSection=event=>{if(event.detail===id)setOpen(true);};window.addEventListener('tabibi:profile-section',onSection);return()=>{window.removeEventListener('hashchange',reveal);window.removeEventListener('tabibi:profile-section',onSection);}; },[id]);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('scroll-mt-24 rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tokens.fillBrandSoft, tokens.textBrand)}>
              <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 id={`${id}-title`} className={cn('text-lg leading-7 font-semibold', tokens.text)}>{title}</h2>
            {hint ? <p className={cn('mt-0.5 text-sm leading-5', tokens.textMuted)}>{hint}</p> : null}
          </div>
        </div>
        <div className="flex items-center gap-2">{badge}<button type="button" aria-label={title} aria-expanded={open} aria-controls={`${id}-body`} onClick={()=>setOpen(value=>!value)} className={cn('grid size-9 place-items-center rounded-full',tokens.hoverFill,tokens.focusRing)}><ChevronDown aria-hidden="true" className={cn('size-5 motion-safe:transition-transform',open&&'rotate-180')}/></button></div>
      </header>
      <div id={`${id}-body`} hidden={!open} className="mt-5">
      <form noValidate onSubmit={form.submit} className="flex flex-col gap-5">
        {children}
        {form.formError ? <Alert tone="error">{t(`errors.${form.formError}`)}</Alert> : null}
        <div className={cn('flex flex-wrap items-center justify-between gap-3 border-t pt-4', tokens.border)}>
          <p className={cn('text-sm', tokens.textMuted)}>{footerNote}</p>
          <div className="flex items-center gap-3">
            <span aria-live="polite" className={cn('inline-flex items-center gap-1 text-sm font-medium', tokens.textSuccess)}>
              {form.savedAt && !form.dirty ? (
                <>
                  <Check aria-hidden="true" className="size-4" strokeWidth={2} />
                  {t('actions.saved')}
                </>
              ) : null}
            </span>
            {form.dirty ? (
              <Button type="button" variant="ghost" size="sm" onClick={form.reset} disabled={form.saving}>
                {t('actions.cancel')}
              </Button>
            ) : null}
            <Button type="submit" size="sm" loading={form.saving} disabled={!form.dirty}>
              {t('actions.save')}
            </Button>
          </div>
        </div>
      </form>
      </div>
    </section>
  );
}
