'use client';

import { useEffect, useRef, useState } from 'react';
import { HeartHandshake, House, Info, Stethoscope } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { RadioGroup } from 'radix-ui';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { AUTH_ROUTES, INTENT_PROVIDER, ROLES } from '../../constants';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import { useGoogleSignIn } from '../../hooks/useAuthMutations';
import { useFinishAuth } from '../../hooks/useFinishAuth';
import { useMe } from '../../hooks/useMe';
import { errorToMessage } from '../../utils/error-message';
import { accentTags } from '../accent';
import { ArchLoader } from '../ArchLoader';
import { AuthStep, STEP_TITLE_ID } from '../AuthStep';
import { FeaturedIcon } from '../FeaturedIcon';
import { RoleCard } from '../RoleCard';

export function RoleScreen() {
  const t = useTranslations('auth');
  const flow = useAuthFlow();
  const finishAuth = useFinishAuth();
  const googleSignIn = useGoogleSignIn();
  const { data: user, isPending } = useMe();
  const [role, setRoleValue] = useState('');
  const [error, setError] = useState(null);
  const redirected = useRef(false);
  const autoFinished = useRef(false);
  const { ready, intent, go, getGoogleCredential, setGoogleCredential } = flow;

  const credential = getGoogleCredential();

  // Signed-in users already have a role -> finish auth.
  useEffect(() => {
    if (!user || autoFinished.current) return;
    autoFinished.current = true;
    finishAuth().catch((err) => setError(errorToMessage(err, t)));
  }, [user, finishAuth, t]);

  // If no signed-in user and no in-memory Google credential, go back to /auth/login.
  useEffect(() => {
    if (!ready || isPending || user || credential || redirected.current) return;
    redirected.current = true;
    go(AUTH_ROUTES.login, { replace: true });
  }, [ready, isPending, user, credential, go]);

  // When intent=provider came with a pending Google credential, submit provider automatically.
  useEffect(() => {
    if (!ready || isPending || user || !credential || intent !== INTENT_PROVIDER || autoFinished.current) return;
    autoFinished.current = true;
    googleSignIn
      .mutateAsync({ credential, role: ROLES.PROVIDER })
      .then(() => {
        setGoogleCredential(null);
        return finishAuth();
      })
      .catch((err) => setError(errorToMessage(err, t, { fallback: 'errors.googleFailed' })));
  }, [ready, isPending, user, credential, intent, googleSignIn, setGoogleCredential, finishAuth, t]);

  if (!ready || isPending || user || !credential || intent === INTENT_PROVIDER) {
    return error ? <Alert tone="error">{error}</Alert> : <ArchLoader fullScreen={false} label={t('role.preparing')} />;
  }

  async function onContinue() {
    if (!role) return;
    setError(null);
    try {
      await googleSignIn.mutateAsync({ credential, role });
      setGoogleCredential(null);
      await finishAuth();
    } catch (err) {
      setError(errorToMessage(err, t, { fallback: 'errors.googleFailed' }));
    }
  }

  return (
    <AuthStep
      lead={<FeaturedIcon icon={HeartHandshake} />}
      title={t.rich('role.title', accentTags)}
      subtitle={t('role.subtitle')}
      backHref={AUTH_ROUTES.login}
    >
      <RadioGroup.Root
        value={role}
        onValueChange={setRoleValue}
        aria-labelledby={STEP_TITLE_ID}
        className="flex flex-col gap-3"
      >
        <RoleCard
          value={ROLES.PATIENT}
          icon={House}
          title={t('role.patientTitle')}
          description={t('role.patientDescription')}
        />
        <RoleCard
          value={ROLES.PROVIDER}
          icon={Stethoscope}
          title={t('role.providerTitle')}
          description={t('role.providerDescription')}
        />
      </RadioGroup.Root>

      <p className={cn('mt-4 flex items-center gap-2 text-sm leading-5', tokens.textMuted)}>
        <Info aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        {t('role.caption')}
      </p>

      {error ? (
        <Alert tone="error" className="mt-5">
          {error}
        </Alert>
      ) : null}

      <Button variant="ink" className="mt-6" onClick={onContinue} disabled={!role} loading={googleSignIn.isPending}>
        {t('role.submit')}
      </Button>
    </AuthStep>
  );
}
