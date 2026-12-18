// Subject-page FAQ, built from the registry so its numbers and topics never drift. SubjectPage shows
// it and subjectJsonLd marks the same text up as FAQPage (Google requires the FAQ to be visible).
// The words come from the Seo messages: pass useTranslations() on the client, ./copy's seoText on the server.
import { KIND_ORDER } from '../questions/kinds';
import { AUTHOR, SITE_NAME } from './site';
import { stripMarkdown } from './text';
import type { QuestionMeta, SubjectMeta } from '@fe-grind/content/types';
import type { useTranslations } from 'next-intl';

export type Faq = { q: string; a: string };
/** A translator over every message namespace. */
export type Translate = ReturnType<typeof useTranslations<never>>;

/** "React (with hooks)" -> "React": the name people search for. */
export const shortSubject = (s: SubjectMeta) => s.title.split(/[,:&(]/)[0].trim();

const list = (t: Translate, items: string[]) =>
  items.length < 2 ? items.join('') : t('Seo.list', { rest: items.slice(0, -1).join(', '), last: items.at(-1) ?? '' });

/** Question count per kind, e.g. "Quizzes (12), Flashcards (8)". */
export function kindSummary(questions: QuestionMeta[], t: Translate) {
  return KIND_ORDER.flatMap((k) => {
    const n = questions.filter((q) => q.kind === k).length;
    return n ? [t('Seo.kindCount', { kind: t(`Kinds.${k}Plural`), count: n })] : [];
  }).join(', ');
}

const countOf = (s: SubjectMeta) => s.topics.reduce((n, t) => n + t.questions.length, 0);

/** The sentence that follows the subject's blurb under its title. */
export const subjectIntro = (s: SubjectMeta, t: Translate) => t('Seo.intro', { count: countOf(s), topics: s.topics.length, subject: shortSubject(s) });

export function subjectFaq(s: SubjectMeta, t: Translate): Faq[] {
  const name = shortSubject(s);
  const kinds = kindSummary(
    s.topics.flatMap((x) => x.questions),
    t,
  );
  return [
    { q: t('Seo.faqCountQ', { name }), a: t('Seo.faqCountA', { count: countOf(s), topics: s.topics.length, kinds }) },
    {
      q: t('Seo.faqCoverQ', { name }),
      a: t('Seo.faqCoverA', {
        topics: list(
          t,
          s.topics.map((x) => stripMarkdown(x.title)),
        ),
      }),
    },
    { q: t('Seo.faqPractiseQ', { name }), a: t('Seo.faqPractiseA') },
  ];
}

/** Site-wide FAQ: the About page shows it and aboutJsonLd marks the same text up as FAQPage. */
export const siteFaq = (t: Translate): Faq[] =>
  (['Free', 'Cover', 'Check', 'Store', 'Who'] as const).map((k) => ({
    q: t(`Seo.site${k}Q`, { site: SITE_NAME }),
    a: t(`Seo.site${k}A`, { site: SITE_NAME, author: AUTHOR }),
  }));
