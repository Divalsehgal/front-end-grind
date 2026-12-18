import { expectedOutput } from '@fe-grind/runtime/sandbox';
import { Button, Callout } from '@fe-grind/ui';
import { CodeBlock, Prose } from '@fe-grind/ui/code';
import { Lightbulb, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AnswerDisclosure, useConfirmReveal, useFirstVerdict, type ViewProps } from '../shared';
import { AnswerForm } from './AnswerForm';
import { allLinesMatch, toLines } from './lines';
import { OutputResult, type Result } from './OutputResult';
import type { OutputQuestion } from '@fe-grind/content/types';

export function OutputView({ q, subject, onResult }: Readonly<ViewProps<OutputQuestion>>) {
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [lineCount, setLineCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const verdict = useFirstVerdict(onResult);
  const confirmReveal = useConfirmReveal(q, subject);
  const t = useTranslations('Output');
  const lang = q.lang ?? 'js';

  const finish = async (gaveUp: boolean) => {
    setBusy(true);
    const real = await expectedOutput(q.code, lang);
    const mine = toLines(answer);
    const correct = !gaveUp && allLinesMatch(mine, real);
    setResult({ real, mine, correct, gaveUp });
    setBusy(false);
    verdict(correct);
  };

  return (
    <div className="space-y-5">
      <CodeBlock code={q.code} lang={lang === 'ts' ? 'tsx' : 'jsx'} />

      {!result ? (
        <>
          <AnswerForm
            answer={answer}
            onAnswer={setAnswer}
            onCheck={() => void finish(false)}
            onGiveUp={() => void finish(true)}
            onHint={async () => setLineCount((await expectedOutput(q.code, lang)).length)}
            lineCount={lineCount}
            busy={busy}
          />
          {!busy && (
            <AnswerDisclosure
              onOpen={() => {
                if (!confirmReveal(false)) return false;
                void finish(true);
                return true;
              }}
            >
              <p className="text-sm text-text-muted">{t('disclosure')}</p>
              <Prose text={q.why} />
            </AnswerDisclosure>
          )}
        </>
      ) : (
        <>
          <OutputResult result={result} />
          <Callout title={t('why')} icon={<Lightbulb size={16} aria-hidden />}>
            <Prose text={q.why} />
          </Callout>
          {!result.correct && (
            <Button variant="secondary" onClick={() => setResult(null)}>
              <RotateCcw size={16} aria-hidden /> {t('edit')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
