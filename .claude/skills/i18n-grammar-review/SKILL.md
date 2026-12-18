---
name: i18n-grammar-review
description: Grammar and fluency review of every translated language on the site (UI messages, SEO strings, subject content, DSA pattern tree), one separate subagent per language, fixing mistakes in place. Use when asked to review, proofread or check grammar of translations, after adding a language, or after bulk content translation. Optional argument: locale codes to limit the review (e.g. "ru pt").
---

# Translation grammar review

Each non-English language gets its **own subagent**, run in parallel, so every reviewer reads one language end to end with
no context from the others. You (the parent) only dispatch, then verify and report.

## 1. Find the languages and their files

Locales come from `apps/web/src/i18n/routing.ts` (`locales`, minus `en`). If the user passed locale codes, review only
those. For a locale `<l>` the files are:

| What                          | Translated file                           | English source                                  |
| ----------------------------- | ----------------------------------------- | ----------------------------------------------- |
| UI + SEO strings (ICU)        | `apps/web/messages/<l>.json`              | `apps/web/messages/en.json`                     |
| Shared UI strings (ICU)       | `packages/ui/messages/<l>.json`           | `packages/ui/messages/en.json`                  |
| Subject content (13 subjects) | `packages/content/src/locales/<l>/*.json` | the subject in `packages/content/src/subjects/` |
| DSA pattern tree              | `packages/dsa/src/data/locales/<l>.json`  | keys are the English node paths                 |

Also the hard-coded per-locale strings in `apps/web/src/shell/Layout/LocaleHint.tsx` (`OPEN_IN`, `DISMISS`) and
`LOCALE_NAMES` in `routing.ts`.

## 2. Dispatch one subagent per language

Launch all of them in one message (Agent tool, `model: "sonnet"`, background). If a language has a lot of content,
it is fine to split it into two agents (messages + DSA tree, and subject content) but never mix languages in one agent.
Use this brief, filling in the language name and code:

> You are a native **<Language>** technical editor reviewing the **<Language> (<l>)** translation of a frontend
> interview-practice site. Review only <Language>. Files: <the table rows for <l>>. Read each translated string next to
> its English source.
>
> Fix, in place:
>
> - grammar: agreement (gender, number, case), verb forms, prepositions, articles, word order;
> - templates: ICU strings with `{placeholder}` must read correctly for **any** value inserted (subject names like
>   "JavaScript", "Design de sistemas", counts 0/1/2/5/21). Plural branches must use the language's real plural
>   categories (ru: one/few/many/other; es, pt: one/other). Prefer phrasing that avoids case/gender agreement with the
>   inserted value ("{subject}: …", "по теме «{subject}»");
> - unnatural or literal phrasing, mixed registers (keep one form of address: ты/вы, tú, você — whatever the file
>   mostly uses), inconsistent terms for the same concept across files;
> - English words left in by mistake.
>
> Never change: JSON keys, ids, `{placeholder}` names, `<tag>` names, anything inside backticks or ``` blocks, code
> identifiers, API/product names, acronyms, real error messages, LeetCode problem titles, the length or order of
> `options` / `items` / `requirements` / `steps` arrays. Exact on-screen labels a UI task says to render stay as they are.
> Don't rewrite correct text for style; don't touch other languages; don't commit.
>
> Edit large JSON with a short node script (read, patch values, write back with 2-space indent and trailing newline),
> not by retyping the file. When done, reply with: the number of fixes per file and up to 10 representative
> before → after examples, plus anything you were unsure about.

## 3. Verify after all agents finish

Run from the repo root and fix anything they break:

```bash
npx vitest run packages/content/src/localize.test.ts packages/dsa/src/data/localize.test.ts apps/web/src/i18n/messages.test.ts
```

- `localize.test.ts` (content): every translation file only has known topics/questions/fields and lists of the right length.
- `messages.test.ts`: every locale has the English keys, placeholders and tags.
- dsa `localize.test.ts`: tree ids unique, groups translated.

Then check that fenced code blocks were not touched: `git diff -U0 -- '*.json' | grep '^[-+].*```'` should print nothing.

## 4. Report

Per language: files touched, fix count, a few before → after examples, and open questions the reviewer raised. Nothing
is committed; say so.
