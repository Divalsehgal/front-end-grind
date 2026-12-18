import { Callout, Card, DifficultyBadge, SplitPane, TabPanel, Tabs, type TabItem } from '@fe-grind/ui';
import { CodeBlock, CodeEditor, Prose } from '@fe-grind/ui/code';
import { BookOpen, FileCode2, KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { resetCodeSplit, setCodeSplit, SPLIT_MAX, SPLIT_MIN, useCodeSplit } from '../../state/split';
import { useConfirmReveal, SolutionDisclosure, useDraft, useFirstVerdict, type ViewProps } from '../shared';
import { EditorToolbar } from './EditorToolbar';
import { TestResults } from './TestResults';
import { TypeResults } from './TypeResults';
import { useCodeRun } from './useCodeRun';
import type { CodeQuestion } from '@fe-grind/content/types';

type Tab = 'problem' | 'tests' | 'solution';

const drillTabs = (t: (key: 'problem' | 'tests' | 'typeTests' | 'solution') => string, typeOnly: boolean, withSolution: boolean): TabItem<Tab>[] => [
  { value: 'problem', label: t('problem'), icon: <BookOpen size={14} /> },
  { value: 'tests', label: typeOnly ? t('typeTests') : t('tests'), icon: <FileCode2 size={14} /> },
  ...(withSolution ? [{ value: 'solution' as const, label: t('solution'), icon: <KeyRound size={14} /> }] : []),
];

export function CodeView({ q, subject, onResult }: Readonly<ViewProps<CodeQuestion>>) {
  const tabsId = useId();
  const { code, setCode, reset } = useDraft(`${subject}:${q.id}`, q.starter);
  const [tab, setTab] = useState<Tab>('problem');
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const verdict = useFirstVerdict(onResult);
  const confirmReveal = useConfirmReveal(q, subject);
  const t = useTranslations('Code');
  const split = useCodeSplit();

  const runner = useCodeRun(
    q,
    code,
    () => {
      setSolved(true);
      verdict(true);
    },
    () => {
      setTab('problem');
      // On narrow screens results sit above the editor; bring them into view.
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    },
  );

  const revealSolution = () => {
    if (!confirmReveal(solved)) return false;
    if (!solved) verdict(false);
    setRevealed(true);
    setTab('solution');
    return true;
  };

  const canReveal = !!q.solution && !solved && !revealed;
  const tabs = drillTabs(t, runner.typeOnly, !!q.solution && (solved || revealed));

  return (
    <SplitPane
      label={t('resize')}
      value={split}
      min={SPLIT_MIN}
      max={SPLIT_MAX}
      onChange={setCodeSplit}
      onReset={resetCodeSplit}
      left={
        <div className="min-w-0 space-y-4">
          <Tabs id={tabsId} label={t('drill')} value={tab} onChange={setTab} tabs={tabs} trailing={<DifficultyBadge difficulty={q.difficulty} />} />
          <TabPanel id={tabsId} value={tab} className="space-y-4">
            {tab === 'tests' && <CodeBlock code={q.tests ?? q.typeTests ?? ''} />}
            {tab === 'solution' && q.solution && (
              <>
                <Callout tone="neutral">{t('compareTip')}</Callout>
                <CodeBlock code={q.solution} />
              </>
            )}
            {tab === 'problem' && (
              <>
                <Prose text={q.prompt} />
                {canReveal && <SolutionDisclosure code={q.solution} onOpen={revealSolution} />}
                <div ref={resultsRef} className="scroll-mt-4 space-y-4">
                  {runner.run && <TestResults run={runner.run} onCompare={q.solution ? () => setTab('solution') : undefined} />}
                  {runner.types && <TypeResults types={runner.types} typeOnly={runner.typeOnly} />}
                </div>
              </>
            )}
          </TabPanel>
        </div>
      }
      right={
        <DrillEditor
          q={q}
          subject={subject}
          code={code}
          onCode={setCode}
          runner={runner}
          canReveal={canReveal}
          onReveal={revealSolution}
          onReset={() => reset(t('resetConfirm')) && runner.clear()}
        />
      }
    />
  );
}

/** The right-hand side of a drill: run / check / reveal toolbar over the editor, pinned while the brief scrolls. */
function DrillEditor({
  q,
  subject,
  code,
  onCode,
  runner,
  canReveal,
  onReveal,
  onReset,
}: Readonly<{
  q: CodeQuestion;
  subject: string;
  code: string;
  onCode: (v: string) => void;
  runner: ReturnType<typeof useCodeRun>;
  canReveal: boolean;
  onReveal: () => void;
  onReset: () => void;
}>) {
  const t = useTranslations('Code');
  return (
    <div className="min-w-0 xl:sticky xl:top-4 xl:self-start">
      <Card className="overflow-hidden">
        <EditorToolbar
          running={runner.running}
          typeOnly={runner.typeOnly}
          hasTypeTests={!!q.typeTests}
          canReveal={canReveal}
          onRun={runner.runTests}
          onCheckTypes={runner.runTypes}
          onReveal={onReveal}
          onReset={onReset}
        />
        <CodeEditor
          path={`file:///solution-${subject}-${q.id}.ts`}
          label={t('editorLabel', { title: q.title })}
          value={code}
          onChange={onCode}
          onRun={runner.runTests}
          onMonaco={runner.setMonaco}
        />
      </Card>
    </div>
  );
}
