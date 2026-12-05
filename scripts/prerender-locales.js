import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { localizeStory } from '../src/i18n/localized-content.js';
import livePredictionPage, { advancePredictionPage } from '../src/content/live-prediction-page.js';
import { getPredictionStructuredData } from '../src/i18n/seo.js';
import { createStaticPageRenderer } from './render-static-pages.js';

const routes = {
  '/': {
    en: ['AURA Sports – Live & Advance Cricket Match Predictions', 'Explore human-researched cricket match analysis, advance match predictions and in-play live match predictions with AURA Sports. Beyond the Game.'],
    hi: ['AURA Sports – लाइव और एडवांस क्रिकेट मैच प्रेडिक्शन', 'AURA Sports के साथ क्रिकेट मैच विश्लेषण, एडवांस मैच प्रेडिक्शन और मैच के दौरान लाइव प्रेडिक्शन का अनुभव करें।'],
  },
  '/about': {
    en: ['About AURA — Beyond the Game', 'Discover AURA’s perspective on cricket, shaped by skill, strategy, observation, research and patience.'],
    hi: ['AURA के बारे में — खेल से कहीं आगे', 'कौशल, रणनीति, निरीक्षण, शोध और धैर्य से बने क्रिकेट के प्रति AURA के नज़रिए को जानें।'],
  },
  '/contact': {
    en: ['Contact & Help | AURA Sports', 'Find information about contacting AURA Sports and getting support.'],
    hi: ['संपर्क और सहायता | AURA Sports', 'AURA Sports से संपर्क और सहायता पाने की जानकारी।'],
  },
  '/privacy-policy': {
    en: ['Privacy Policy | AURA Sports', 'Read the AURA Sports website privacy policy.'],
    hi: ['गोपनीयता नीति | AURA Sports', 'AURA Sports वेबसाइट की गोपनीयता नीति पढ़ें।'],
  },
  '/terms': {
    en: ['Terms & Conditions | AURA Sports', 'Read the terms and conditions for using AURA Sports.'],
    hi: ['नियम और शर्तें | AURA Sports', 'AURA Sports के उपयोग से जुड़े नियम और शर्तें पढ़ें।'],
  },
  '/disclaimer': {
    en: ['Disclaimer | AURA Sports', 'Important information about AURA Sports editorial content and predictions.'],
    hi: ['अस्वीकरण | AURA Sports', 'AURA Sports की सामग्री और पूर्वानुमानों से जुड़ी महत्वपूर्ण जानकारी।'],
  },
  '/download': {
    en: ['Get the AURA Sports App', 'Find official information about downloading the AURA Sports app.'],
    hi: ['AURA Sports ऐप डाउनलोड करें', 'AURA Sports ऐप डाउनलोड करने की आधिकारिक जानकारी।'],
  },
  '/live-cricket-match-prediction': {
    en: [livePredictionPage.meta.en.title, livePredictionPage.meta.en.description],
    hi: [livePredictionPage.meta.hi.title, livePredictionPage.meta.hi.description],
  },
  '/advance-cricket-match-prediction': {
    en: [advancePredictionPage.meta.en.title, advancePredictionPage.meta.en.description],
    hi: [advancePredictionPage.meta.hi.title, advancePredictionPage.meta.hi.description],
  },
};

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function setMeta(html, attribute, key, value) {
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  const pattern = new RegExp(`<meta ${attribute}=["']${key}["'][^>]*>`);
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace('</head>', `  ${tag}\n  </head>`);
}

export function buildArticleDocument(template, sourceArticle, locale) {
  if (!sourceArticle || sourceArticle.status !== 'published') {
    throw new Error('Only published articles can be prerendered.');
  }
  const article = localizeStory(sourceArticle, locale);
  if (!['en', 'hi'].includes(locale)) throw new Error(`Unsupported article locale: ${locale}`);
  const title = article.seoTitle?.trim() || article.title;
  const description = article.seoDescription?.trim() || article.excerpt;
  const lang = locale === 'hi' ? 'hi-IN' : 'en';
  const localeTag = locale === 'hi' ? 'hi_IN' : 'en_US';
  let html = template
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title.includes('AURA Sport') ? title : `${title} | AURA Sport`)}</title>`);
  html = setMeta(html, 'name', 'description', description);
  html = setMeta(html, 'property', 'og:title', title.includes('AURA Sport') ? title : `${title} | AURA Sport`);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:type', 'article');
  html = setMeta(html, 'property', 'og:locale', localeTag);
  if (article.coverImage) {
    html = setMeta(html, 'property', 'og:image', article.coverImage);
    html = setMeta(html, 'name', 'twitter:image', article.coverImage);
    html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
  }

  const articleMarkup = [
    '<main class="page-main"><div class="container article-shell"><article class="article-content">',
    '<span class="story-category">', escapeHtml(article.category), '</span>',
    '<h1>', escapeHtml(article.title), '</h1>',
    article.excerpt ? '<p class="article-deck">' + escapeHtml(article.excerpt) + '</p>' : '',
    '<div class="article-meta">',
    article.author ? '<span>' + escapeHtml(article.author) + '</span>' : '',
    '<time datetime="' + escapeHtml(article.publishedAt) + '">' + escapeHtml(article.dateLabel || article.publishedAt.slice(0, 10)) + '</time>',
    '</div>',
    article.coverImage
      ? '<figure class="article-cover"><img src="' + escapeHtml(article.coverImage) + '" alt="' + escapeHtml(article.coverAlt || article.title) + '" />' + (article.imageCredit ? '<figcaption>' + escapeHtml(article.imageCredit) + '</figcaption>' : '') + '</figure>'
      : '',
    '<div class="article-body">', article.body.split(/\n\s*\n/).map((paragraph) => paragraph.trim() ? '<p>' + escapeHtml(paragraph.trim()) + '</p>' : '').join(''), '</div>',
    '</article></div></main>',
  ].join('');
  html = html.replace('<div id="root"></div>', '<div id="root">' + articleMarkup + '</div>');
  html = html.replace(/<link id="hero-image-preload"[^>]*>\s*/, '');
  return html;
}

export async function prerenderPublishedArticles(template, outputRoot = 'dist', articles = []) {
  for (const article of articles) {
    if (article.status !== 'published') continue;
    for (const locale of ['en', 'hi']) {
      const outputDir = path.join(outputRoot, locale, 'news', article.slug);
      await mkdir(outputDir, { recursive: true });
      await writeFile(path.join(outputDir, 'index.html'), buildArticleDocument(template, article, locale));
    }
  }
}


function buildLivePredictionMarkup(locale) {
  const index = locale === 'hi' ? 1 : 0;
  const intro = livePredictionPage.intro;
  const sections = livePredictionPage.sections.map((section) => [
    '<section class="legal-section"><h2>', escapeHtml(section.heading[index]), '</h2>',
    section.paragraphs[index].map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join(''),
    '</section>',
  ].join('')).join('');
  return [
    '<main class="page-main"><section class="page-hero"><div class="container"><span class="eyebrow eyebrow-light">',
    escapeHtml(livePredictionPage.hero.eyebrow[index]), '</span><h1>', escapeHtml(livePredictionPage.hero.title[index]),
    '</h1><p>', escapeHtml(livePredictionPage.hero.description[index]), '</p></div></section>',
    '<section class="container legal-content live-prediction-content"><div class="info-copy"><h2>',
    escapeHtml(intro.heading[index]), '</h2>', intro.paragraphs[index].map((p) => '<p>' + escapeHtml(p) + '</p>').join(''),
    '</div>', sections, '<section class="info-note notification-reminder"><strong>', escapeHtml(livePredictionPage.notificationReminder[index]), '</strong></section><section class="info-note"><strong>', escapeHtml(livePredictionPage.closing.heading[index]),
    '</strong><p>', escapeHtml(livePredictionPage.closing.paragraphs[index]), '</p><a class="text-link" href="/',
    locale, '#web-app">', escapeHtml(livePredictionPage.closing.cta[index]), ' ↗</a></section></section></main>',
  ].join('');
}


function buildAdvancePredictionMarkup(locale) {
  const index = locale === 'hi' ? 1 : 0;
  const intro = advancePredictionPage.intro;
  const sections = advancePredictionPage.sections.map((section) => [
    '<section class="legal-section"><h2>', escapeHtml(section.heading[index]), '</h2>',
    section.paragraphs.map((paragraph) => '<p>' + escapeHtml(paragraph[index]) + '</p>').join(''),
    '</section>',
  ].join('')).join('');
  return [
    '<main class="page-main"><section class="page-hero"><div class="container"><span class="eyebrow eyebrow-light">',
    escapeHtml(advancePredictionPage.hero.eyebrow[index]), '</span><h1>', escapeHtml(advancePredictionPage.hero.title[index]),
    '</h1><p>', escapeHtml(advancePredictionPage.hero.description[index]), '</p></div></section>',
    '<section class="container legal-content live-prediction-content"><div class="info-copy"><h2>',
    escapeHtml(intro.heading[index]), '</h2>', intro.paragraphs.map((paragraph) => '<p>' + escapeHtml(paragraph[index]) + '</p>').join(''),
    '</div>', sections, '<section class="info-note notification-reminder"><strong>',
    escapeHtml(advancePredictionPage.notificationReminder[index]), '</strong></section><section class="info-note"><strong>',
    escapeHtml(advancePredictionPage.closing.heading[index]), '</strong><p>',
    escapeHtml(advancePredictionPage.closing.paragraphs[index]), '</p><a class="text-link" href="/',
    locale, '#web-app">', escapeHtml(advancePredictionPage.closing.cta[index]), ' ↗</a></section></section></main>',
  ].join('');
}

export function buildLocalizedDocument(template, route, locale, renderedMarkup = '') {
  const page = routes[route]?.[locale];
  if (!page) throw new Error('Unsupported localized route: ' + locale + ' ' + route);
  const [title, description] = page;
  const lang = locale === 'hi' ? 'hi-IN' : 'en';
  const localeTag = locale === 'hi' ? 'hi_IN' : 'en_US';
  const origin = 'https://aurasports.in';
  const localizedPath = '/' + locale + (route === '/' ? '' : route);
  const canonical = new URL(localizedPath, origin).href;
  const alternateEn = new URL('/en' + (route === '/' ? '' : route), origin).href;
  const alternateHi = new URL('/hi' + (route === '/' ? '' : route), origin).href;
  const headMetadata = [
    '<link rel="canonical" href="' + canonical + '" />',
    '<link rel="alternate" hreflang="en" href="' + alternateEn + '" />',
    '<link rel="alternate" hreflang="hi" href="' + alternateHi + '" />',
    '<link rel="alternate" hreflang="x-default" href="' + alternateEn + '" />',
    '<meta property="og:title" content="' + escapeHtml(title) + '" />',
    '<meta property="og:description" content="' + escapeHtml(description) + '" />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:url" content="' + canonical + '" />',
    '<meta property="og:locale" content="' + localeTag + '" />',
    '<meta property="og:site_name" content="AURA Sports" />',
    '<meta name="twitter:card" content="summary" />',
    '<meta name="twitter:title" content="' + escapeHtml(title) + '" />',
    '<meta name="twitter:description" content="' + escapeHtml(description) + '" />',
  ].join('\n    ');
  let html = template
    .replace('<html lang="en">', '<html lang="' + lang + '">')
    .replace(/<title>[^<]*<\/title>/, '<title>' + escapeHtml(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, '<meta name="description" content="' + escapeHtml(description) + '" />')
    .replace('</head>', '  ' + headMetadata + '\n  </head>');

  const isPredictionPage = route === '/live-cricket-match-prediction'
    || route === '/advance-cricket-match-prediction';
  if (isPredictionPage) {
    const structuredData = getPredictionStructuredData({
      origin,
      pathname: localizedPath,
      locale,
      title,
      description,
    });
    const jsonLd = JSON.stringify(structuredData).replaceAll('<', '\\u003c');
    const breadcrumb = [
      '<nav class="breadcrumbs prediction-breadcrumbs container" aria-label="',
      locale === 'hi' ? 'पेज का रास्ता' : 'Breadcrumb',
      '"><a href="/', locale, '">', locale === 'hi' ? 'होम' : 'Home',
      '</a><span>/</span><span aria-current="page">', escapeHtml(title), '</span></nav>',
    ].join('');
    renderedMarkup = renderedMarkup.replace('</header>', '</header><script type="application/ld+json">' + jsonLd + '</script>' + breadcrumb);
  }
  return html.replace('<div id="root"></div>', '<div id="root">' + renderedMarkup + '</div>');
}

export async function prerenderLocalizedRoutes() {
  const template = await readFile('dist/index.html', 'utf8');
  const renderer = await createStaticPageRenderer();
  try {
    for (const [route, translations] of Object.entries(routes)) {
      for (const locale of Object.keys(translations)) {
        const renderedMarkup = await renderer.render(route, locale);
        const routePath = route === '/' ? locale : path.join(locale, route.slice(1));
        const outputDir = path.join('dist', routePath);
        await mkdir(outputDir, { recursive: true });
        await writeFile(path.join(outputDir, 'index.html'), buildLocalizedDocument(template, route, locale, renderedMarkup));
      }
    }
    await writeFile('dist/index.html', await readFile('dist/en/index.html', 'utf8'));
  } finally {
    await renderer.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve('scripts/prerender-locales.js')) {
  await prerenderLocalizedRoutes();
  console.log('Generated English and Hindi static route documents.');
}
