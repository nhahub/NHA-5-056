'use client';

import { ShieldCheck } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { AUTH_ROUTES } from '@/features/auth/constants';
import { publicProfilePath } from '@/features/provider/lib/slug';
import { Avatar } from './Avatar';

const AVATAR = 76;

function Cover({ mark = true }) {
  return (
    <div className="cm-pc-cover" aria-hidden="true">
      <span className="cm-pc-ring cm-pc-ring-1" />
      <span className="cm-pc-ring cm-pc-ring-2" />
      {mark && <img src="/images/brand/icon.png" alt="" className="cm-pc-mark" width={44} height={44} />}
    </div>
  );
}

function Stats({ items, locale }) {
  const format = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { notation: 'compact', maximumFractionDigits: 1 });
  return (
    <dl className="cm-pc-stats">
      {items.map(({ key, label, value }) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{format.format(value || 0)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The member's own card at the top of the community sidebar: who they are, their counts and a way to their profile. */
export function ProfileCard({ ctx }) {
  const { t, locale, user, rights } = ctx;

  if (!user) {
    return (
      <section className="cm-card cm-pc" aria-label={t.profileCard}>
        <Cover mark={false} />
        <div className="cm-pc-body">
          <span className="cm-pc-avatar cm-pc-avatar-guest">
            <img src="/images/brand/icon.png" alt="" width={40} height={40} />
          </span>
          <h2 className="cm-pc-name">{t.guestTitle}</h2>
          <p className="cm-pc-role">{t.guestText}</p>
          <div className="cm-pc-actions">
            <Link className="cm-pc-button" href={{ pathname: AUTH_ROUTES.login, query: { returnTo: '/community' } }}>{t.signIn}</Link>
            <Link className="cm-pc-button cm-pc-button-ghost" href={AUTH_ROUTES.register}>{t.register}</Link>
          </div>
        </div>
      </section>
    );
  }

  if (!rights) {
    return <div className="cm-card cm-pc cm-pc-loading" role="status" aria-label={t.loading}><Cover /><div className="cm-pc-body"><span className="cm-pc-avatar" /><span className="cm-pc-line" /><span className="cm-pc-line cm-pc-line-short" /></div></div>;
  }

  const profile = rights.profile || {};
  const stats = rights.stats || {};
  const name = profile.name || user.fullName || t.member;
  const isProvider = Boolean(rights.providerId);
  const profession = locale === 'ar' ? profile.professionAr : profile.professionEn;
  const items = isProvider
    ? [
      { key: 'posts', label: t.statPosts, value: stats.posts },
      { key: 'followers', label: t.statFollowers, value: stats.followers },
      { key: 'following', label: t.statFollowing, value: stats.following },
    ]
    : [
      { key: 'following', label: t.statFollowing, value: stats.following },
      { key: 'topics', label: t.statTopics, value: stats.topics },
      { key: 'saved', label: t.statSaved, value: stats.saved },
    ];
  const href = isProvider ? publicProfilePath({ id: rights.providerId, fullName: name }) : '/patient/profile';

  return (
    <section className="cm-card cm-pc" aria-label={t.profileCard}>
      <Cover />
      <div className="cm-pc-body">
        <span className="cm-pc-avatar">
          <Avatar author={{ name, photo: profile.photo }} size={AVATAR} />
          {profile.verified && <span className="cm-pc-badge" title={t.verified}><ShieldCheck size={14} aria-hidden="true" /><span className="sr-only">{t.verified}</span></span>}
        </span>
        <h2 className="cm-pc-name">{name}</h2>
        <p className="cm-pc-role">{isProvider ? (profession || t.verified) : t.memberRole}</p>
        <Stats items={items} locale={locale} />
        <Link className="cm-pc-button" href={href}>{t.myProfile}</Link>
      </div>
    </section>
  );
}
