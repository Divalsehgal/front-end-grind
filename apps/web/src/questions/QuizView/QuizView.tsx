import { Button, inline, Kbd } from '@fe-grind/ui';
import { CodeBlock } from '@fe-grind/ui/code';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useConfirmReveal, useFirstVerdict, useShortcuts, type ViewProps } from '../shared';
import { QuizAnswer, QuizResult, useQuizOptions } from './QuizAnswer';
import { QuizOption, type OptionState } from './QuizOption';
import type { QuizQuestion } from '@fe-grind/content/types';

function optionState(submitted: boolean, correct: boolean, chosen: boolean): OptionState {
  if (!submitted) return chosen ? 'picked' : 'idle';
  if (correct) return 'right';
  return chosen ? 'wrong' : 'idle';
}

/** Submit, with the keyboard hint beside it. */
function SubmitRow({ onSubmit, disabled, count }: Readonly<{ onSubmit: () => void; disabled: boolean; count: number }>) {
  const t = useTranslations('Quiz');
  return (
    <div className="flex items-center gap-3">
      <Button onClick={onSubmit} disabled={disabled}>
        {t('submit')}
      </Button>
      <span className="text-xs text-text-muted">{t.rich('keys', { count, k: (chunks) => <Kbd>{chunks}</Kbd> })}</span>
    </div>
  );
}

export function QuizView({ q, subject, onResult }: Readonly<ViewProps<QuizQuestion>>) {
  const multi = Array.isArray(q.answer);
  const { correct, options } = useQuizOptions(q);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const verdict = useFirstVerdict(onResult);
  const confirmReveal = useConfirmReveal(q, subject);
  const t = useTranslations('Quiz');
  const isRight = options.every((o, i) => o.correct === picked.has(i));

  const toggle = (i: number) =>
    setPicked((cur) => {
      if (!multi) return new Set([i]);
      const next = new Set(cur);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const submit = () => {
    if (!picked.size || submitted) return;
    setSubmitted(true);
    verdict(isRight);
  };

  // Opening the answer before answering is a miss, like revealing a drill's solution.
  const reveal = () => {
    if (!confirmReveal(false)) return false;
    setPicked(new Set());
    setSubmitted(true);
    setRevealed(true);
    verdict(false);
    return true;
  };

  useShortcuts((e) => {
    if (submitted) return;
    const n = Number(e.key);
    if (n >= 1 && n <= options.length) toggle(n - 1);
    if (e.key === 'Enter' && picked.size) {
      // Don't also "click" whatever button still has focus (e.g. Next), which would skip the explanation.
      e.preventDefault();
      submit();
    }
  });

  return (
    <div className="space-y-5">
      {/* The prompt is the options' legend, so the group (radios or checkboxes) is named by the question. */}
      <fieldset className="min-w-0 space-y-5">
        <legend className="text-lg leading-8 font-medium">{inline(q.prompt)}</legend>
        {q.code && <CodeBlock code={q.code} />}
        {multi && !submitted && <p className="text-sm text-text-muted">{t('selectAll')}</p>}
        <div className="space-y-2">
          {options.map((o, i) => (
            <QuizOption
              key={o.text}
              name={`${q.id}-answer`}
              index={i}
              text={o.text}
              multi={multi}
              checked={picked.has(i)}
              state={optionState(submitted, o.correct, picked.has(i))}
              disabled={submitted}
              onToggle={() => toggle(i)}
            />
          ))}
        </div>
      </fieldset>

      {!submitted ? (
        <>
          <SubmitRow onSubmit={submit} disabled={!picked.size} count={options.length} />
          <QuizAnswer q={q} correct={correct} onOpen={reveal} />
        </>
      ) : (
        <QuizResult why={q.why} isRight={isRight} revealed={revealed} multi={multi} />
      )}
    </div>
  );
}
