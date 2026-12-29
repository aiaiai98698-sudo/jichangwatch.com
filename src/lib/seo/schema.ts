import { SITE } from '@lib/data';

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function buildOrganizationLd() {
  return {
    '@type': 'Organization',
    '@id': `${SITE.siteUrl}/#organization`,
    name: `${SITE.brandNameZh} ${SITE.brandNameEn}`,
    alternateName: [SITE.brandNameZh, SITE.brandNameEn],
    url: `${SITE.siteUrl}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE.siteUrl}/brand/logo-aperture.svg`,
      width: 48,
      height: 48,
    },
    sameAs: [SITE.contactTelegramUrl],
  };
}

export function buildWebSiteLd() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE.siteUrl}/#website`,
    url: `${SITE.siteUrl}/`,
    name: SITE.brandNameZh,
    alternateName: SITE.brandNameEn,
    description: SITE.description,
    inLanguage: 'zh-CN',
    publisher: { '@id': `${SITE.siteUrl}/#organization` },
  };
}

export function buildBreadcrumbLd(items: BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      item: it.url.startsWith('http') ? it.url : `${SITE.siteUrl}${it.url}`,
    })),
  };
}

export function buildFaqLd(faqs: Array<{ q: string; a: string }>) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export function buildArticleLd(opts: {
  title: string;
  description: string;
  url: string;
  dateModified: string;
  datePublished?: string;
}) {
  return {
    '@type': 'Article',
    headline: opts.title,
    description: opts.description,
    mainEntityOfPage: opts.url.startsWith('http') ? opts.url : `${SITE.siteUrl}${opts.url}`,
    inLanguage: 'zh-CN',
    datePublished: opts.datePublished ?? opts.dateModified,
    dateModified: opts.dateModified,
    author: { '@id': `${SITE.siteUrl}/#organization` },
    publisher: { '@id': `${SITE.siteUrl}/#organization` },
  };
}

export function buildSoftwareAppLd(opts: {
  name: string;
  description: string;
  url: string;
  category?: string;
}) {
  return {
    '@type': 'SoftwareApplication',
    name: opts.name,
    description: opts.description,
    url: opts.url.startsWith('http') ? opts.url : `${SITE.siteUrl}${opts.url}`,
    applicationCategory: opts.category ?? 'UtilitiesApplication',
    operatingSystem: 'Web Browser',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'CNY',
    },
  };
}

export function buildDatasetLd(opts: {
  name: string;
  description: string;
  url: string;
  dateModified: string;
}) {
  return {
    '@type': 'Dataset',
    name: opts.name,
    description: opts.description,
    url: opts.url.startsWith('http') ? opts.url : `${SITE.siteUrl}${opts.url}`,
    inLanguage: 'zh-CN',
    dateModified: opts.dateModified,
    creator: { '@id': `${SITE.siteUrl}/#organization` },
  };
}
