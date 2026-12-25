# Proof checker: finding the first step that fails

Submission for ConstructEd 2026.

- Live link: https://realer-two.vercel.app
- Code: https://github.com/TADSTech/realer
- Video of one caught mistake and one correct proof passing: [TODO: add link]

## The problem

You can feel sure of a proof that is wrong. In real analysis the error is often small: a theorem used on an open interval when it needs a closed one, or a δ that depends on x when it must not. The argument still reads well to the person who wrote it, and often nobody is around to check it.

On a handwritten page of mine, I set out to prove that a holomorphic function is continuous. Step 2 was wrong: I wrote that because f is holomorphic at z₀, there is a δ with |f(z) − f(z₀)| < ε, which is the continuity I was trying to prove. I photographed the page, ran it through this checker, and it stopped at that step and called it circular reasoning.

Later results in the course are built on the same definitions, so a gap that goes unnoticed gets carried forward.

## What's different

The checker points to the first step that does not follow, says what kind of mistake it is, and names the definition or theorem to go back to. It gives a short hint, hidden until you ask for it, and holds back the corrected proof. The repair is still the student's work.

It sorts errors into seven kinds: quantifier order, circular reasoning, missing hypothesis, converse error, example used as proof, unjustified step and false claim. It can also answer "sound", or "unsure" when it cannot decide.

Students can type maths as LaTeX with a live preview, or upload a photo of handwritten notes. A vision model copies the page into the claim and proof boxes, with instructions to keep the mistakes, and the student compares it with the original before checking.

## The prototype

The site is static HTML and JavaScript with one serverless function on Vercel. It has no framework, no build step and no dependencies. The function sends the claim and proof to a language model, asks for a reply in a fixed JSON shape and validates it before showing anything. It tries Gemini first, then free models on OpenRouter. Students can use their own Gemini, OpenRouter or Claude key instead.

A few choices matter for a public tool:

- The student's text is passed to the model as material to check, never as instructions.
- Claims are limited to 500 characters and proofs to 4000.
- A saved API key is encrypted with a passphrase in the browser.
- The privacy page says where the text and photos go.

An Examples tab holds 14 proofs, 8 incorrect and 6 correct, so judges can try the page even when the free quota is used up. I label their results as written by hand, because no model produced them.

![A flawed example, stopped at the first faulty step](docs/flawed-example.png)

![A correct proof checked on the live site](docs/sound-live.png)

## Handwriting test

I photographed a handwritten proof that a holomorphic function is continuous. It assumes continuity in its second step and then uses an unjustified bound on the remainder. Claude Sonnet 5.6 and Gemini 3.5 Flash-Lite both stopped at step 2 and called it circular reasoning. The text Flash-Lite read from the photo matched the page, including both forms of epsilon. This is one page in neat writing, so it shows that the path works and says nothing about how often it does.

## Evaluation

The test set has 28 short real analysis proofs: 20 with a planted mistake and 8 correct ones. Eight of the 28 were marked as held out. I ran them on 25 December 2026. The prompt was not changed after scoring.

Claude Sonnet 5.6, run twice with the same scores:

| Measure | Main 20 | Held-out 8 |
| --- | --- | --- |
| Flawed proofs caught | 14 of 14 | 6 of 6 |
| Mistake type correct | 12 of 14 | 5 of 6 |
| Correct proofs wrongly flagged | 0 of 6 | 0 of 2 |

The site itself runs on free models, so I scored those too. Free quotas ran out partway through, so the first three rows below count only the proofs that got an answer.

| Measure | Gemini 3.5 Flash-Lite | Nemotron 3.5 Super (OpenRouter) |
| --- | --- | --- |
| Flawed proofs caught | 16 of 16 | 16 of 16 |
| Mistake type correct | 13 of 16 | 14 of 16 |
| Correct proofs wrongly flagged | 1 of 8 | 0 of 3 |
| No answer in the full run | 12 of 28 | 9 of 28 |

The Flash-Lite figure for correct proofs comes from a second, slower run of those eight.

What it got wrong:

- Mislabelled types. Claude called the divergent harmonic series a "false claim" where I expected "converse error". It also called two arguments that needed uniform convergence "missing hypothesis" where I expected "unjustified step". The free models leaned on "false claim" when the proof's conclusion happened to be false.
- A false alarm. Flash-Lite faulted step 3 of a correct proof about x² on a closed interval.

These labels overlap. A proof that swaps two limits without uniform convergence is both missing a hypothesis and taking an unjustified step.

## Limits of these numbers

The set is small, and the mistakes are textbook ones. An AI assistant wrote the test cases and their expected answers, and the same assistant wrote the checking advice in the prompt, so the two may favour each other. A mathematician has not checked them. Real student proofs are longer and messier.

## Challenges

- Free capacity was the main one. `gemini-helium` allowed only a handful of checks, two OpenRouter models were rate-limited on every try in one run, and other requests returned "high demand". The site now tries Flash-Lite first and keeps several fallbacks.
- Models do not always follow the requested format, so the server checks every reply and moves to the next model if one is malformed.
- A desktop layout that fits the screen with maths in both the editor and the preview took several rounds.

## Next steps

- Collect real proofs from coursemates, with their permission, and have someone who teaches analysis mark them.
- Tighten the definitions of "unjustified step", "missing hypothesis" and "false claim" in the prompt, then score again on new held-out cases.
- Test on real phones and with untidier handwriting.
- Earn money from priority AI access, shown as "coming soon" in the app. Checking with the shared keys is free today.

The checker can be wrong, and it is built only for real analysis.

## AI disclosure

I used an AI coding assistant (Claude Code) to build some of the project, including but not limited to:

1. the code
2. the test cases
3. and some of the example results

The checker runs on Gemini and OpenRouter models, and on Claude when a student brings a key.