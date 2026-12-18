'use client';
import { ALL, getSubject, hrefOf, type Entry } from '@fe-grind/content/registry';
import { buttonClass, Chips, inline, Page, PageHeader } from '@fe-grind/ui';
import { Redirect } from '@fe-grind/ui/lib/Redirect';
import { ArrowRight } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useContentText } from '../../content/useContentText';
import { Link } from '../../i18n/navigation';
import { KIND_ORDER, KIND_META } from '../../questions/kinds';
import { kindSummary, subjectFaq, subjectIntro } from '../../seo/faq';
import { useProgress } from '../../state/progress';
import { TopicCard } from './TopicCard';
import type { Kind } from '@fe-grind/content/types';

function kindOptions(entries: Entry[], t: ReturnType<typeof useTranslations<'Subject'>>, tk: ReturnType<typeof useTranslations<'Kinds'>>) {
  const kinds = KIND_ORDER.filter((k) => entries.some((e) => e.q.kind === k));
  return [
    { value: 'all' as const, label: t('all', { count: entries.length }) },
    ...kinds.map((k) => {
      const Icon = KIND_META[k].icon;
      return {
        value: k,
        label: (
          <>
            <Icon size={12} aria-hidden /> {tk(`${k}Plural`)} · {entries.filter((e) => e.q.kind === k).length}
          </>
        ),
      };
    }),
  ];
}

export function SubjectPage() {
  const t = useTranslations('Subject');
  const tk = useTranslations('Kinds');
  const tr = useTranslations();
  const ct = useContentText();
  const { subject: slug } = useParams<{ subject: string }>();
  const subject = getSubject(slug ?? '');
  const progress = useProgress();
  const [kind, setKind] = useState<Kind | 'all'>('all');
  if (!subject) return <Redirect to="/" />;

  // The FAQ and intro read the translated titles, as the server's JSON-LD does.
  const local = { ...subject, title: ct.subject(subject), topics: subject.topics.map((x) => ({ ...x, title: ct.topic(subject.slug, x) })) };
  const entries = ALL.filter((e) => e.subject.slug === subject.slug);
  const solved = entries.filter((e) => progress[e.key]?.status === 'correct').length;
  const visible = entries.filter((e) => kind === 'all' || e.q.kind === kind);
  const firstOpen = visible.find((e) => progress[e.key]?.status !== 'correct') ?? visible[0];
  const options = kindOptions(entries, t, tk);

  return (
    <Page width="narrow">
      <PageHeader
        title={t('title', { subject: ct.subject(subject) })}
        description={
          <>
            <p>
              {subjectIntro(local, tr)} {inline(ct.blurb(subject))}
            </p>
            <p className="mt-2 text-sm">{t('solved', { solved, total: entries.length })}</p>
          </>
        }
        actions={
          firstOpen && (
            <Link href={hrefOf(firstOpen.key)} className={buttonClass('primary')}>
              {solved ? t('continue') : t('start')} <ArrowRight size={16} aria-hidden />
            </Link>
          )
        }
      />

      <section aria-labelledby="topics" className="mb-8">
        <h2 id="topics" className="mb-2 text-lg font-semibold">
          {t('topics')}
        </h2>
        <ul className="space-y-1 text-sm">
          {subject.topics.map((topic) => (
            <li key={topic.slug}>
              <a href={`#topic-${topic.slug}`} className="font-medium text-brand-strong underline underline-offset-2">
                {inline(ct.topic(subject.slug, topic))}
              </a>
              <span className="text-text-muted"> · {kindSummary(topic.questions, tr)}</span>
            </li>
          ))}
        </ul>
      </section>

      {options.length > 2 && (
        <div className="mb-5">
          <Chips label={t('filter')} value={kind} onChange={setKind} options={options} />
        </div>
      )}

      <div className="space-y-5">
        {subject.topics.map((topic) => {
          const questions = topic.questions.filter((q) => kind === 'all' || q.kind === kind);
          if (!questions.length) return null;
          return <TopicCard key={topic.slug} subject={subject.slug} topic={topic} questions={questions} progress={progress} />;
        })}
      </div>

      <section aria-labelledby="faq" className="mt-12 border-t border-line pt-6">
        <h2 id="faq" className="mb-4 text-lg font-semibold">
          {t('faq', { subject: ct.subject(subject) })}
        </h2>
        <dl className="space-y-4">
          {subjectFaq(local, tr).map((f) => (
            <div key={f.q}>
              <dt className="font-medium">{f.q}</dt>
              <dd className="mt-1 text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Page>
  );
}
