import { fullEntry, loadedSubject } from '@fe-grind/content/loader';
import { getSubject, keyOf, type FullEntry } from '@fe-grind/content/registry';
import { seoText } from './copy';
import { shortSubject, type Translate } from './faq';
import { aboutJsonLd, homeJsonLd, questionJsonLd, questionLead, subjectJsonLd } from './jsonld';
import { canonicalUrl, DEFAULT_LOCALE, localizeMeta } from './locales';
import { absoluteUrl, isNoindex, normalizePath, SITE_ALT_NAMES, SITE_NAME } from './site';
import { fitFirst, stripMarkdown, truncate } from './text';
import type { SubjectMeta } from '@fe-grind/content/types';

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

export type PageMeta = {
  title: string;
  description: string;
  /** Absolute canonical URL; null for pages that should not be indexed. */
  canonical: string | null;
  noindex: boolean;
  ogType: 'website' | 'article';
  jsonLd: object[];
  /** The language the page is served in (./locales); English when absent. */
  locale?: string;
  /** hreflang → absolute URL of the same page in each language, when it has more than one. */
  alternates?: Record<string, string>;
};

const SUFFIX = ` | ${SITE_NAME}`;

/**
 * "{main} — {qualifier}{suffix}", dropping parts (then truncating main) until it fits in 60 characters.
 * Search keywords outrank the brand: Google shows the site name above the result anyway.
 */
export function pageTitle(main: string, qualifiers: string[]) {
  const plain = stripMarkdown(main);
  const options = [...qualifiers.flatMap((q) => [`${plain} — ${q}${SUFFIX}`, `${plain} — ${q}`]), `${plain}${SUFFIX}`];
  const fit = options.find((o) => o.length <= TITLE_MAX);
  return fit ?? `${truncate(plain, TITLE_MAX - SUFFIX.length)}${SUFFIX}`;
}

export const metaDescription = (...parts: string[]) => truncate(stripMarkdown(parts.filter(Boolean).join(' ')), DESCRIPTION_MAX);

/**
 * The question's own words first (never its answer: the snippet should make people want to try it);
 * short ones get context so the snippet still says what the page is.
 */
function questionDescription(e: FullEntry, subject: string, t: Translate) {
  const plain = stripMarkdown(questionLead(e, t));
  const lead = /[.?!:]$/.test(plain) ? plain : `${plain}.`;
  const title = stripMarkdown(e.q.title);
  const topic = stripMarkdown(e.topic.title);
  const context = lead.includes(title) ? t('Seo.questionContext', { subject, topic }) : t('Seo.questionContextNamed', { title, subject, topic });
  return metaDescription(lead, lead.length < 100 ? context : '');
}

function questionMeta(e: FullEntry, path: string, t: Translate, locale: string): PageMeta {
  const subject = shortSubject(e.subject);
  return {
    title: pageTitle(e.q.title, [t('Seo.questionQualifier', { subject }), subject]),
    description: questionDescription(e, subject, t),
    canonical: absoluteUrl(path),
    noindex: false,
    ogType: 'article',
    jsonLd: questionJsonLd(e, t, locale),
  };
}

function subjectMeta(s: SubjectMeta, path: string, t: Translate, locale: string): PageMeta {
  const count = s.topics.reduce((n, x) => n + x.questions.length, 0);
  const subject = shortSubject(s);
  return {
    // The search-intent phrase ("… interview questions with answers") outranks the brand, which Google shows anyway.
    title: fitFirst(
      [
        ...[s.title, subject].flatMap((name) => {
          const long = t('Seo.subjectTitleLong', { subject: name });
          return [`${long}${SUFFIX}`, long];
        }),
        `${t('Seo.subjectTitle', { subject })}${SUFFIX}`,
      ],
      TITLE_MAX,
    ),
    description: metaDescription(t('Seo.subjectDescription', { count, subject }), s.blurb),
    canonical: absoluteUrl(path),
    noindex: false,
    ogType: 'website',
    jsonLd: subjectJsonLd(s, t, locale),
  };
}

const home = (t: Translate, locale: string): PageMeta => ({
  title: t('Seo.homeTitle', { site: SITE_NAME, alt: SITE_ALT_NAMES[0] }),
  description: truncate(t('Seo.siteDescription'), DESCRIPTION_MAX),
  canonical: absoluteUrl('/'),
  noindex: false,
  ogType: 'website',
  jsonLd: homeJsonLd(t, locale),
});

const about = (t: Translate, locale: string): PageMeta => ({
  title: t('Seo.aboutTitle', { site: SITE_NAME }),
  description: metaDescription(t('Seo.aboutDescription', { site: SITE_NAME })),
  canonical: absoluteUrl('/about'),
  noindex: false,
  ogType: 'website',
  jsonLd: aboutJsonLd(canonicalUrl('/about', locale), t, locale),
});

const NOINDEX_TITLES = { review: 'review', mock: 'mock', session: 'session', settings: 'settings', architecture: 'architecture', verify: 'verify' } as const;

/**
 * Everything <head> needs for a router path (without the deploy base or locale prefix), served in `locale`.
 * Unknown paths get the home meta, noindexed. A translated question or subject must be loaded first (loadSubject).
 */
export function pageMeta(pathname: string, locale = DEFAULT_LOCALE): PageMeta {
  const path = normalizePath(pathname);
  return localizeMeta(baseMeta(path, locale), path, locale);
}

function baseMeta(path: string, locale: string): PageMeta {
  const t = seoText(locale);
  const [section, a, b] = path.split('/').filter(Boolean);
  if (!section) return home(t, locale);
  if (section === 'about' && !a) return about(t, locale);
  if (section === 'q' && a && b && !path.split('/')[4]) {
    // Question pages need their subject loaded (see Seo and packages/content/src/loader.ts).
    const entry = fullEntry(keyOf(a, b), locale);
    if (entry) return questionMeta(entry, path, t, locale);
  }
  if (section === 's' && a && !b) {
    const subject = loadedSubject(a, locale) ?? getSubject(a);
    if (subject) return subjectMeta(subject, path, t, locale);
  }
  const key = isNoindex(path) ? NOINDEX_TITLES[section as keyof typeof NOINDEX_TITLES] : 'notFound';
  return { ...home(t, locale), title: `${t(`Seo.${key}`)}${SUFFIX}`, canonical: null, noindex: true, jsonLd: [] };
}
