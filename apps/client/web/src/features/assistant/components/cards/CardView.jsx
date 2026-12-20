'use client';

import { ConfirmCard } from './ConfirmCard';
import { DocumentsCard, EmergencyCard, LinksCard, ProgressCard, ResultCard } from './InfoCards';
import { ListCard } from './ListCard';
import { ProvidersCard } from './ProvidersCard';
import { ServicesCard } from './ServicesCard';
import { SlotsCard } from './SlotsCard';
import s from './Cards.styles';

const VIEWS = {
  providers: ProvidersCard,
  services: ServicesCard,
  slots: SlotsCard,
  list: ListCard,
  confirm: ConfirmCard,
  result: ResultCard,
  documents: DocumentsCard,
  progress: ProgressCard,
  links: LinksCard,
  emergency: EmergencyCard,
};

/**
 * One card from the assistant's answer. Unknown card types are skipped (an older widget meets a newer API).
 * dir="auto": a card keeps the direction of the language it was written in (an English card in an Arabic
 * conversation after the user switched languages), without adding a box around it.
 */
export function CardView({ card, ...props }) {
  const View = VIEWS[card?.type];
  return View ? (
    <div className={s.slot} dir="auto">
      <View card={card} {...props} />
    </div>
  ) : null;
}
