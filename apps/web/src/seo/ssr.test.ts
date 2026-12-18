// Server render smoke test, in plain Node (no window/document/localStorage): every kind of
// question page renders its crawlable content, as the static build does.
import { BANK_ENTRIES as ALL } from '@fe-grind/content/bank';
import { hrefOf, subjectHref, type FullEntry as Entry } from '@fe-grind/content/registry';
import { describe, expect, it } from 'vitest';
import { preloadAllViews } from '../questions/registry';
import { renderPage as render } from '../test/app';
import { stripMarkdown } from './text';
import type { Kind } from '@fe-grind/content/types';

const DECODE: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'", '&#39;': "'" };
/** Visible text of server HTML: tags and React's text separators dropped, entities decoded, whitespace collapsed. */
const textOf = (html: string) =>
  html
    .replaceAll(/<[^<>]+>/g, ' ')
    .replaceAll(/&(amp|lt|gt|quot|#x27|#39);/g, (m) => DECODE[m])
    .replaceAll(/\s+/g, ' ');
/** The opening of a markdown-lite field as plain text, cut before any code fence or table. */
const opening = (md: string) =>
  stripMarkdown(md.split(/```|\n\|/)[0].split('\n')[0])
    .slice(0, 40)
    .trim();
// Every view chunk up front, as a build worker has them once it has rendered one page of each kind.
await preloadAllViews();

const first = (kind: Kind) => ALL.find((e) => e.q.kind === kind)!;
const page = (e: Entry) => render(hrefOf(e.key));

describe('server render', () => {
  it('runs without a browser environment', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof localStorage).toBe('undefined');
  });

  it('renders a quiz page with title, prompt, options and the explanation in a closed <details>', () => {
    const e = first('quiz');
    if (e.q.kind !== 'quiz') throw new Error('unreachable');
    const { html, meta } = page(e);
    const text = textOf(html);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).toContain(stripMarkdown(e.q.title));
    expect(text).toContain(opening(e.q.prompt));
    for (const o of e.q.options) expect(text).toContain(opening(o));
    expect(html).toMatch(/<details[^>]*>(?!.*<details).*Show answer &amp; explanation/s);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(text).toContain(opening(e.q.why));
    expect(meta.canonical).toMatch(/^https:/);
    expect(JSON.stringify(meta.jsonLd)).toContain('"@type":"Quiz"');
  });

  it.each(['output', 'order'] as const)('renders the %s explanation', (kind) => {
    const e = first(kind);
    expect(textOf(page(e).html)).toContain(opening((e.q as { why: string }).why));
  });

  it('renders the flashcard back, and code / ui prompts with their reference solution', () => {
    const card = first('flashcard');
    expect(textOf(page(card).html)).toContain(opening((card.q as { back: string }).back));
    for (const kind of ['code', 'ui'] as const) {
      const e = ALL.find((x) => x.q.kind === kind && 'solution' in x.q && x.q.solution)!;
      const text = textOf(page(e).html);
      expect(text).toContain(opening((e.q as { prompt: string }).prompt));
      expect(text).toContain('Show reference solution');
      expect(text).toContain('Loading editor');
    }
    const ui = first('ui');
    if (ui.q.kind === 'ui') expect(textOf(page(ui).html)).toContain(opening(ui.q.requirements[0]));
  });

  it('links to the subject through the breadcrumb trail with real hrefs', () => {
    const e = first('quiz');
    const { html } = page(e);
    expect(html).toContain(`href="${subjectHref(e.subject.slug)}"`);
    expect(html).toMatch(/aria-label="Breadcrumb"/);
  });

  it('renders subject pages with every question as a link, and the home page intro', () => {
    const e = ALL[0];
    const { html } = render(subjectHref(e.subject.slug));
    const count = ALL.filter((x) => x.subject === e.subject).length;
    expect(html.match(/href="[^"]*\/q\//g)!.length).toBeGreaterThanOrEqual(count);
    // Citable lead: the page opens with what it covers and how many, before the blurb.
    expect(textOf(html)).toContain(`${count} free ${e.subject.title.split(/[,:&(]/)[0].trim()} interview questions in`);
    expect(textOf(render('/').html)).toContain('free frontend interview practice with no login');
  });
});
