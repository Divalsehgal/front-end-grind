// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const posthog = vi.hoisted(() => ({ __loaded: false, init: vi.fn(), capture: vi.fn() }));
vi.mock('posthog-js', () => ({ default: posthog }));

const load = () => import('./analytics');

beforeEach(() => {
  vi.resetModules();
  delete window.dataLayer;
  localStorage.clear();
  document.head.innerHTML = '<script></script>';
  posthog.__loaded = false;
  posthog.init.mockReset().mockImplementation(() => void (posthog.__loaded = true));
  posthog.capture.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, '', '/');
});

const runGtmScript = async () => new Function((await load()).GTM_SCRIPT)();
const gtmLoaded = () => [...document.scripts].some((s) => s.src.includes('googletagmanager.com/gtm.js?id=GTM-TEST'));

describe('owner mode', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'GTM-TEST'));

  it('loads GTM for normal visitors', async () => {
    await runGtmScript();
    expect(gtmLoaded()).toBe(true);
  });

  it('?owner=1 skips GTM now and on later visits, and silences track()', async () => {
    window.history.replaceState(null, '', '/?owner=1');
    await runGtmScript();
    expect(gtmLoaded()).toBe(false);

    window.history.replaceState(null, '', '/');
    await runGtmScript();
    expect(gtmLoaded()).toBe(false);
    (await load()).track('code_run', { question_id: 'x', passed: true });
    expect(window.dataLayer).toBeUndefined();
  });

  it('?owner=0 turns it back off', async () => {
    localStorage.setItem('fe-grind-owner', '1');
    window.history.replaceState(null, '', '/?owner=0');
    await runGtmScript();
    expect(gtmLoaded()).toBe(true);
  });
});

describe('track', () => {
  it('does nothing without a GTM id', async () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', '');
    (await load()).track('code_run', { question_id: 'x', passed: true });
    expect(window.dataLayer).toBeUndefined();
  });

  it("clears an earlier event's params so they don't ride along on the next one", async () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'GTM-TEST');
    const { track } = await load();
    track('search', { search_term: 'debounce', question_key: 'javascript:q' });
    track('code_run', { question_id: 'flatten', passed: false });
    expect(window.dataLayer).toEqual([
      { event: 'search', search_term: 'debounce', question_key: 'javascript:q' },
      { event: 'code_run', search_term: undefined, question_key: undefined, question_id: 'flatten', passed: false },
    ]);
  });
});

describe('posthog', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_test'));

  it('inits once with replay, heatmaps and masked inputs, and receives every tracked event', async () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', '');
    const { initPosthog, track } = await load();
    expect(initPosthog()).toBe(true);
    track('question_viewed', { question_key: 'js:q', subject: 'js', kind: 'quiz' });
    expect(posthog.init).toHaveBeenCalledExactlyOnceWith(
      'phc_test',
      expect.objectContaining({
        api_host: 'https://us.i.posthog.com',
        capture_pageview: 'history_change',
        enable_heatmaps: true,
        disable_session_recording: false,
        session_recording: { maskAllInputs: true },
      }),
    );
    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith('question_viewed', { question_key: 'js:q', subject: 'js', kind: 'quiz' });
    expect(window.dataLayer).toBeUndefined();
  });

  it('gets plain params while GTM still gets the stale-key clearing', async () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'GTM-TEST');
    const { track } = await load();
    track('search', { search_term: 'debounce', question_key: 'javascript:q' });
    track('code_run', { question_id: 'flatten', passed: false });
    expect(posthog.capture).toHaveBeenLastCalledWith('code_run', { question_id: 'flatten', passed: false });
    expect(window.dataLayer?.[1]).toHaveProperty('search_term', undefined);
  });

  it('stays off in owner mode and without a key', async () => {
    localStorage.setItem('fe-grind-owner', '1');
    (await load()).track('code_run', { question_id: 'x', passed: true });
    localStorage.clear();
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', '');
    vi.resetModules();
    (await load()).track('code_run', { question_id: 'x', passed: true });
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
