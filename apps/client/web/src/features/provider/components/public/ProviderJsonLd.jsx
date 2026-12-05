import Script from 'next/script';

/**
 * schema.org Person + the services as Offers. `<` is escaped so a bio or title can never close the script tag.
 * Only public fields: no phone, no national ID, no license data.
 */
export function ProviderJsonLd({ data }) {
  return (
    <Script
      id="provider-jsonld"
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

export function buildProviderJsonLd({ provider, services, url, siteUrl, siteName, jobTitle, photo, areas }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${url}#person`,
    name: provider.fullName,
    url,
    jobTitle,
    ...(photo ? { image: photo } : {}),
    ...(provider.bio ? { description: provider.bio.slice(0, 300) } : {}),
    worksFor: { '@type': 'Organization', name: siteName, url: siteUrl },
    ...(areas.length ? { areaServed: areas.map((name) => ({ '@type': 'Place', name })) } : {}),
    ...(provider.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(provider.ratingAvg).toFixed(1),
            reviewCount: provider.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(services.length
      ? {
          makesOffer: services.map((service) => ({
            '@type': 'Offer',
            price: service.price,
            priceCurrency: service.currency,
            itemOffered: { '@type': 'Service', name: service.title, description: service.description },
          })),
        }
      : {}),
  };
}
