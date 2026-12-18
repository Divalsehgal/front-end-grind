'use client';
import { ALL, getEntry, hrefOf, keyOf, subjectHref } from '@fe-grind/content/registry';
import { Badge, inline, Page, StatusDot } from '@fe-grind/ui';
import { Prose } from '@fe-grind/ui/code';
import { Redirect } from '@fe-grind/ui/lib/Redirect';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { track } from '../../analytics';
import { useContentText } from '../../content/useContentText';
import { useFullEntry } from '../../content/useSubject';
import { useRouter } from '../../i18n/navigation';
import { KIND_META } from '../../questions/kinds';
import { QuestionView } from '../../questions/registry';
import { AnswerDisclosure } from '../../questions/shared';
import { record, useProgress } from '../../state/progress';
import { endSession, recordInSession, useSession } from '../../state/session';
import { QuestionLoading } from './QuestionLoading';
import { QuestionNav } from './QuestionNav';
import { RelatedQuestions } from './RelatedQuestions';

export function QuestionPage() {
  const t = useTranslations('Question');
  const tk = useTranslations('Kinds');
  const ct = useContentText();
  const { subject, id } = useParams<{ subject: string; id: string }>();
  const key = keyOf(subject ?? '', id ?? '');
  const entry = getEntry(key);
  // The body (prompt, options, code…) is in the subject's chunk; the header renders without it.
  const full = useFullEntry(key);
  const progress = useProgress();
  const session = useSession();
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const viewed = useRef('');

  // A new question is a new "page": start at the top and move focus to its title so
  // screen reader and keyboard users land on the question, not wherever focus was.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
    // The ref keeps StrictMode's double effect run from counting one view twice.
    if (!entry || viewed.current === key) return;
    viewed.current = key;
    track('question_viewed', { question_key: key, subject: entry.subject.slug, kind: entry.q.kind });
  }, [key, entry]);

  if (!entry) return <Redirect to="/" />;

  const inSession = session?.keys.includes(key) ? session : null;
  const order = inSession ? inSession.keys : ALL.filter((e) => e.subject.slug === entry.subject.slug).map((e) => e.key);
  const index = order.indexOf(key);
  const prev = order[index - 1];
  const next = order[index + 1];
  const kind = KIND_META[entry.q.kind];
  const KindIcon = kind.icon;

  const onResult = (correct: boolean) => {
    record(key, correct);
    recordInSession(key, correct);
  };

  // Where "Next" goes: the next question, the session summary, or back to the subject.
  let step = { label: t('done'), href: subjectHref(entry.subject.slug) };
  if (inSession) step = { label: t('finish'), href: '/session' };
  if (next) step = { label: t('next'), href: hrefOf(next) };

  return (
    <Page width="wide">
      <QuestionNav
        entry={entry}
        session={inSession}
        position={{ index, total: order.length }}
        prevHref={prev && hrefOf(prev)}
        nextHref={step.href}
        nextLabel={step.label}
        onQuit={() => {
          endSession();
          router.push(subjectHref(entry.subject.slug));
        }}
      />

      <header className="mb-5">
        <p className="mb-1.5 flex items-center gap-3">
          <Badge tone="brand">
            <KindIcon size={12} aria-hidden /> {tk(entry.q.kind)}
          </Badge>
          <StatusDot attempt={progress[key]} withLabel />
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight">
          {inline(ct.question(key, entry.q.title))}
        </h1>
      </header>

      {full ? <QuestionView key={key} q={full.q} subject={entry.subject.slug} onResult={onResult} /> : <QuestionLoading />}
      {full?.q.explanation && (
        <div className="mt-6">
          {/* Not a reveal: opening it records nothing, the label just asks people to answer first. */}
          <AnswerDisclosure label={t('deepDive')} onOpen={() => true}>
            <Prose text={full.q.explanation} />
          </AnswerDisclosure>
        </div>
      )}
      {!inSession && <RelatedQuestions entry={entry} />}
    </Page>
  );
}
