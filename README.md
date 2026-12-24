# Proof checker

A web page for students of undergraduate real analysis. Paste a claim and your proof attempt, and it names the first faulty step, the kind of mistake, a hint and the definition or theorem to revise. It does not write the proof for you. Built for ConstructEd 2026.

The Examples tab has 14 proofs, 8 incorrect and 6 correct. **Their saved results were written by hand, and are not model output, until they are replaced with real results.**

## LaTeX

The claim and the proof can be written in LaTeX, plain Unicode or a mix of the two. Put maths between `$…$` or `\(…\)`, and use `$$…$$` or `\[…\]` for a line of its own.

The renderer covers what an undergraduate analysis proof usually needs: fractions, roots, sub- and superscripts, sums, limits and integrals, Greek letters, relations, arrows, quantifiers, set operators, `\mathbb`, `\mathcal`, `\text`, accents and `\left … \right`. It also reads the `proof`, `theorem`, `align`, `cases`, `itemize` and `enumerate` environments. It is not a full LaTeX engine and has no macros or packages. A command it does not know stays on screen as typed, with a wavy underline.

While you type there is a live preview, plus snippet buttons, suggestions after a backslash, line numbers and warnings for unmatched `$`, braces and environments. Tab moves between the blanks in an inserted snippet, and Escape gives Tab back to the page. The draft is kept until you close the tab. Character limits count the source you typed.

Maths is drawn with the browser's own MathML, so it needs a current browser and looks slightly different depending on the fonts installed.

## Photos of notes

"Upload notes" sends a photo of handwritten or typed work to a vision model, which copies it into the claim and proof boxes as text and LaTeX. It is told not to correct anything, because the mistakes are what the checker needs to see. The student reads the result against their notes and presses "Check proof" separately.

The browser shrinks the picture to at most 1600 pixels and re-encodes it as JPEG before sending, which also drops camera and location data. It goes through `/api/check` with the same provider order and key rules as a proof. On OpenRouter only free models that accept images are used. PDFs are not supported.

## Providers

With the site's own keys, the checker tries Gemini first, then OpenRouter, then Claude. It skips any provider that has no key on the server, so one key is enough. If a call fails, it moves on to the next model or provider while there is time left.

| Variable | Required | What it does |
| --- | --- | --- |
| `GEMINI_API_KEY` | At least one of the three keys | Enables Gemini |
| `OPENROUTER_API_KEY` | At least one of the three keys | Enables OpenRouter |
| `ANTHROPIC_API_KEY` | At least one of the three keys | Enables Claude |
| `GEMINI_MODEL` | No | First Gemini model. Default `gemini-3.5-flash-lite`; `gemini-helium` is tried next |
| `OPENROUTER_MODELS` | No | Comma-separated model IDs that replace the automatic pick |
| `CLAUDE_MODEL` | No | Claude model. Default `claude-opus-5-6` |

`CLAUDE_MODEL` replaces the old `MODEL` variable, which is no longer read. `.env.example` lists all six names.

The Claude fallback's default model, `claude-opus-5-6`, requires 30-day data retention, so that fallback will not work with it for an organisation set to a shorter retention period.

### Free OpenRouter models

Unless `OPENROUTER_MODELS` is set, the checker reads the OpenRouter catalogue (cached for an hour) and keeps models that:

- cost nothing for input and output
- return text only
- list support for structured outputs or a response format
- are not, going by their ID, safety, guard, classifier, moderation, embedding, reranking, tool-call, translation or OCR models, Lyria, a `~` alias or one of OpenRouter's own `openrouter/` routes
- do not have a size under 20B in their ID

It puts a short list of preferred model families first and tries up to three. Which free models exist, how good they are and whether they respond all vary over time.

## Bring your own key

On the page, a visitor can choose a provider, enter their own API key and optionally name a model. The check then uses that provider and that key only. It never falls back to the site's keys.

The key passes through this site's server with each check so the server can call the provider. This code does not store or log it. The browser keeps it for the tab's session. If the visitor ticks "Remember on this device", local storage gets a copy encrypted with their passphrase (PBKDF2 and AES-GCM). "Forget key" removes both.

## Student text and third parties

The claim and proof are sent to whichever provider handles the check (Gemini, OpenRouter and the model host behind it, or Anthropic). Free tiers may use that text for training or keep logs of it. Check each provider's current terms, and tell students not to paste anything private.

## Deploy on Vercel

There is no build step and nothing to install.

1. Push this folder to a public GitHub repository. Do not commit an API key.
2. In Vercel, add a new project and import the repository.
3. Under the project's environment variables, set at least one of the three API keys.
4. Deploy.
5. Set a spend limit with each provider whose key you added. The link is public, so anyone who has it can use your keys.

## Run locally

With the Vercel CLI installed, put your keys in your environment or in a `.env.local` file that stays out of Git, then run:

```
vercel dev
```

## Tests

```
node eval/check.test.js
node eval/latex.test.js
node eval/vault.test.js
node eval/run.mjs
node eval/run.mjs --provider openrouter
node eval/run.mjs --url https://your-site.vercel.app
node eval/run.mjs --split holdout
```

`check.test.js` tests the serverless function `latex.test.js` tests the LaTeX renderer and `vault.test.js` tests the key encryption. `run.mjs` scores the checker on the cases in `eval/cases.json`. `--provider` takes `gemini`, `openrouter` or `claude` and uses only that provider. `--url` sends the cases to a deployed site, and `--split holdout` scores the cases kept aside from prompt tuning.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page and its styles |
| `app.js` | The page's behaviour |
| `vault.js` | Encrypts a remembered API key |
| `fonts/` | EB Garamond and Nothing You Could Do, with their OFL licences |
| `vercel.json` | Security headers, also used by `dev.js` |
| `latex.js` | Renders LaTeX as MathML |
| `api/check.js` | The serverless function that checks a proof |
| `lib/providers.js` | The Gemini, OpenRouter and Claude adapters |
| `lib/knowledge.js` | Checking advice added to every model's system prompt |
| `.env.example` | The environment variable names |
| `examples.js` | The 14 examples and their saved results |
| `eval/cases.json` | Test proofs with the expected step and mistake |
| `eval/run.mjs` | Scores the checker on the test proofs |
| `eval/check.test.js` | Tests for the serverless function |
| `eval/latex.test.js` | Tests for the LaTeX renderer |
| `eval/vault.test.js` | Tests for the key encryption |

## Limits

- A claim can be up to 500 characters and a proof up to 4000.
- It covers real analysis only.
- It can be wrong. It may miss a bad step or fault a good proof, so check what it says against your notes.

## AI assistance

AI coding assistants (Claude Code) were used to build this project.
