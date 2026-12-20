'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { BadgeCheck, Heart, MessageCircle, ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { SectionHeader } from '@/features/landing/components/SectionHeader';
import { catalogApi } from '@/features/service-catalog/services/catalog-api';
import { publicProfilePath } from '@/features/provider/lib/slug';
import { communityEnabled, readCommunity, postPath } from './api';
import { copy } from './copy';
import { Avatar } from './Avatar';
import './community.css';

const RINGS = [
  { radius: 22, angles: [20, 200], size: 56 },
  { radius: 34, angles: [70, 160, 250, 340], size: 64 },
  { radius: 46, angles: [0, 60, 120, 180, 240, 300], size: 58 },
];

function relativeTime(value, locale, now) {
  if (now === null) return '';

  const then = new Date(value).getTime();

  if (!Number.isFinite(then)) return '';

  const minutes = Math.round((then - now) / 60000);

  const format = new Intl.RelativeTimeFormat(locale, {
    numeric: 'auto',
  });

  if (Math.abs(minutes) < 60) {
    return format.format(minutes, 'minute');
  }

  const hours = Math.round(minutes / 60);

  if (Math.abs(hours) < 24) {
    return format.format(hours, 'hour');
  }

  return format.format(Math.round(hours / 24), 'day');
}

function placements(people) {
  const result = [];

  RINGS.forEach((ring, ringIndex) =>
    ring.angles.forEach((angle) => {
      const person = people[result.length];

      if (!person) return;

      result.push({
        person,
        ringIndex,
        size: ring.size,
        x: 50 + ring.radius * Math.cos((angle * Math.PI) / 180),
        y: 50 + ring.radius * Math.sin((angle * Math.PI) / 180),
      });
    })
  );

  return result;
}

function ProviderOrbit({ people, t }) {
  const placed = placements(people);

  return (
    <div className="cm-lc-orbit">
      <svg
        className="cm-lc-rings"
        viewBox="0 0 100 100"
        aria-hidden="true"
        focusable="false"
      >
        {RINGS.map((ring) => (
          <circle
            key={ring.radius}
            cx="50"
            cy="50"
            r={ring.radius}
          />
        ))}

        <circle className="cm-lc-dot" cx="72" cy="50" r="1.1" />
        <circle className="cm-lc-dot" cx="22" cy="74" r="1.1" />
        <circle className="cm-lc-dot" cx="61" cy="13" r="1.1" />
      </svg>

      <span className="cm-lc-core" aria-hidden="true">
        <img
          src="/images/brand/icon.png"
          alt=""
          width="64"
          height="64"
        />
      </span>

      {RINGS.map((ring, ringIndex) => (
        <div
          key={ring.radius}
          className="cm-lc-ring"
          data-ring={ringIndex}
        >
          {placed
            .filter((item) => item.ringIndex === ringIndex)
            .map(({ person, x, y, size }) => (
              <Link
                key={person.id}
                href={publicProfilePath({
                  id: person.id,
                  fullName: person.name,
                })}
                className="cm-lc-person"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  '--size': `${size}px`,
                }}
                aria-label={`${person.name}${
                  person.profession ? ` · ${person.profession}` : ''
                }`}
              >
                <span className="cm-lc-upright">
                  <Avatar
                    author={{
                      name: person.name,
                      photo: person.photo,
                    }}
                    size={size}
                  />

                  <span
                    className="cm-lc-name"
                    aria-hidden="true"
                  >
                    {person.name}
                  </span>
                </span>
              </Link>
            ))}
        </div>
      ))}

      <p className="sr-only">{t.orbitTitle}</p>
    </div>
  );
}

function PostCard({ post, t, locale, now }) {
  const author = post.author || {};
  const image = post.images?.[0];

  const profession =
    locale === 'ar'
      ? author.professionAr
      : author.professionEn;

  const postTime = relativeTime(post.createdAt, locale, now);

  return (
    <Link href={postPath(post)} className="cm-lc-post">
      <div className="cm-lc-post-head">
        <Avatar author={author} size={42} />

        <div className="min-w-0">
          <span className="cm-lc-post-author">
            <span className="truncate">
              {author.name || t.member}
            </span>

            {author.verified ? (
              <BadgeCheck
                size={16}
                className="shrink-0 text-primary"
                aria-label={t.verified}
              />
            ) : null}
          </span>

          <span className="cm-lc-post-meta">
            {[profession, postTime].filter(Boolean).join(' · ')}
          </span>
        </div>
      </div>

      <h3 className="cm-lc-post-title" dir="auto">
        {post.title}
      </h3>

      {post.excerpt ? (
        <p className="cm-lc-post-text" dir="auto">
          {post.excerpt}
        </p>
      ) : null}

      {image ? (
        <img
          className="cm-lc-post-image"
          src={image.feedUrl || image.thumbUrl || image.url}
          alt=""
          width={image.width}
          height={image.height}
          loading="lazy"
        />
      ) : null}

      <div className="cm-lc-post-foot">
        <span>
          <Heart size={16} aria-hidden="true" />
          {post.likeCount}
          <span className="sr-only">{t.like}</span>
        </span>

        <span>
          <MessageCircle size={16} aria-hidden="true" />
          {post.commentCount}
          <span className="sr-only">{t.comment}</span>
        </span>

        <span className="cm-lc-post-read">
          {t.read}
          <ArrowUpRight
            size={15}
            className="rtl:-scale-x-100"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}

export function LandingCommunity({ initial }) {
  const locale = useLocale();
  const t = copy(locale);

  // Keep the initial server and client render identical.
  const [now, setNow] = useState(null);

  // Update relative timestamps only after hydration.
  useEffect(() => {
    if (!communityEnabled) return;

    const updateTime = () => setNow(Date.now());

    updateTime();

    const timer = setInterval(updateTime, 60000);

    return () => clearInterval(timer);
  }, []);

  const posts = useQuery({
    queryKey: ['community', 'landing'],
    queryFn: () =>
      readCommunity('/posts', {
        query: { limit: 6 },
      }),
    initialData: initial,
    enabled: communityEnabled,
    staleTime: 30000,
    retry: false,
  });

  const providers = useQuery({
    queryKey: ['community', 'landing', 'providers'],
    queryFn: ({ signal }) =>
      catalogApi.searchProviders(
        { sort: 'rating', page: 1, limit: 12 },
        { signal }
      ),
    enabled: communityEnabled,
    staleTime: 300000,
    retry: false,
  });

  if (!communityEnabled) return null;

  const items = posts.data?.items || [];

  const people = [];
  const seen = new Set();

  const add = (person) => {
    if (!person.id || seen.has(person.id)) return;

    seen.add(person.id);
    people.push(person);
  };

  items.forEach(
    (post) =>
      post.author?.providerId &&
      add({
        id: post.author.providerId,
        name: post.author.name,
        photo: post.author.photo,
        profession:
          locale === 'ar'
            ? post.author.professionAr
            : post.author.professionEn,
      })
  );

  (providers.data?.providers || []).forEach((provider) =>
    add({
      id: provider.id,
      name: provider.fullName,
      photo: provider.photoUrl,
      profession:
        locale === 'ar'
          ? provider.title?.nameAr
          : provider.title?.nameEn,
    })
  );

  return (
    <section
      id="community"
      className="cm-lc py-16 md:py-24"
      aria-labelledby="community-title"
    >
      <div className="tg-container">
        <SectionHeader
          titleId="community-title"
          eyebrow={t.landingEyebrow}
          title={t.headline}
          description={t.intro}
          action={{
            label: t.explore,
            href: '/community',
          }}
        />

        <div className="cm-lc-grid">
          <div className="cm-lc-people">
            <ProviderOrbit
              people={people.slice(0, 12)}
              t={t}
            />

            <div className="cm-lc-people-text">
              <h3>{t.orbitTitle}</h3>
              <p>{t.orbitText}</p>
            </div>
          </div>

          <div className="cm-lc-feed">
            <div className="cm-lc-feed-head">
              <h3>{t.latest}</h3>

              <span className="cm-lc-live">
                <span aria-hidden="true" />
                {t.live}
              </span>
            </div>

            {items.length ? (
              <div
                className="cm-lc-scroll"
                tabIndex={0}
                aria-label={t.latest}
              >
                {items.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    t={t}
                    locale={locale}
                    now={now}
                  />
                ))}
              </div>
            ) : (
              <div className="cm-lc-empty">
                <p>
                  {posts.isPending ? t.loading : t.empty}
                </p>

                <Link
                  href="/community"
                  className="cm-btn cm-primary"
                >
                  {t.explore}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}