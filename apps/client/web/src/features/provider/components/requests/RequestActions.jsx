'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';
import { REQUEST_ACTIONS } from '../../api/provider-endpoints';
import { useRequestAction } from '../../hooks/useRequests';
import { providerErrorMessage } from '../../lib/error-message';
import { DeclineSheet } from './DeclineSheet';

/** Accept / decline a pending request. Optimistic: the item leaves the inbox at once and comes back on error. */
export function RequestActions({ request, size = 'sm', className }) {
  const t = useTranslations('provider.requests');
  const tp = useTranslations('provider');
  const [declineOpen, setDeclineOpen] = useState(false);
  const action = useRequestAction({
    onSuccess: (_data, { status }) => toast.success(t(status === REQUEST_ACTIONS.accept ? 'acceptedToast' : 'declinedToast')),
    onError: (error) => toast.error(providerErrorMessage(error, tp)),
  });
  const mine = action.isPending && action.variables?.id === request.id;

  function accept() {
    action.mutate({ id: request.id, status: REQUEST_ACTIONS.accept });
  }

  function decline(reason) {
    action.mutate({ id: request.id, status: REQUEST_ACTIONS.decline, reason }, { onSuccess: () => setDeclineOpen(false) });
  }

  return (
    <>
      <div className={cn('flex gap-2', className)}>
        <Button
          variant="ink"
          size={size}
          onClick={accept}
          loading={mine && action.variables?.status === REQUEST_ACTIONS.accept}
          disabled={mine}
          className="flex-1 sm:flex-none"
        >
          {t('accept')}
        </Button>
        <Button
          variant="secondary"
          size={size}
          onClick={() => setDeclineOpen(true)}
          disabled={mine}
          className="flex-1 sm:flex-none"
        >
          {t('declineAction')}
        </Button>
      </div>
      <DeclineSheet
        open={declineOpen}
        onOpenChange={setDeclineOpen}
        onConfirm={decline}
        pending={mine && action.variables?.status === REQUEST_ACTIONS.decline}
      />
    </>
  );
}
