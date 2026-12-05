import { localizePath, resolveLocalizedPath } from './locale.js';
import { localizeStory } from './localized-content.js';

/**
 * Build canonical and language-alternate URLs for the current page.
 * The origin is read from the deployed site at runtime so staging and the
 * eventual production domain do not get hard-coded into the source.
 */
export function getLocalizedSeoUrls(origin, pathname) {
  const resolved = resolveLocalizedPath(pathname);
  const canonicalPath = localizePath(resolved.pathname, resolved.locale);
  const canonical = new URL(canonicalPath, origin).href;

  return Object.freeze({
    canonical,
    languages: Object.freeze({
      en: new URL(localizePath(resolved.pathname, 'en'), origin).href,
      hi: new URL(localizePath(resolved.pathname, 'hi'), origin).href,
      'x-default': new URL(localizePath(resolved.pathname, 'en'), origin).href,
    }),
  });
}

export function getOpenGraphLocale(locale) {
  return locale === 'hi' ? 'hi_IN' : 'en_US';
}


/**
 * Resolve per-story metadata after applying the requested language.
 * Explicit SEO fields take precedence; editorial title/excerpt are safe fallbacks.
 */
export function getArticleSeoMetadata(article, locale = 'en') {
  const localizedArticle = localizeStory(article, locale);
  const title = localizedArticle?.seoTitle?.trim() || localizedArticle?.title?.trim() || 'Cricket Story';
  const description = localizedArticle?.seoDescription?.trim() || localizedArticle?.excerpt?.trim() || '';
  return Object.freeze({
    title: title.includes('AURA Sports') ? title : `${title} | AURA Sports`,
    description,
    image: typeof localizedArticle?.coverImage === 'string' ? localizedArticle.coverImage : '',
  });
}


/**
 * Structured data for the permanent live and advance prediction pages.
 * Keep this limited to page identity and navigation; predictions are not
 * represented as guaranteed outcomes or live event data.
 */
export function getPredictionStructuredData({ origin, pathname, locale, title, description }) {
  const resolved = resolveLocalizedPath(pathname);
  const pageUrl = new URL(localizePath(resolved.pathname, locale), origin).href;
  const homeUrl = new URL(localizePath('/', locale), origin).href;
  const pageId = `${pageUrl}#webpage`;
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const siteUrl = new URL('/', origin).href;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}#website`,
        url: siteUrl,
        name: 'AURA Sports',
        inLanguage: locale === 'hi' ? 'hi-IN' : 'en',
      },
      {
        '@type': 'WebPage',
        '@id': pageId,
        url: pageUrl,
        name: title,
        description,
        inLanguage: locale === 'hi' ? 'hi-IN' : 'en',
        isPartOf: { '@id': `${siteUrl}#website` },
        breadcrumb: { '@id': breadcrumbId },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': breadcrumbId,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: locale === 'hi' ? 'होम' : 'Home', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: title, item: pageUrl },
        ],
      },
    ],
  };
}
