# Proof checker: finding the first step that fails

Draft submission for ConstructEd 2026.

## The problem

You can feel sure of a proof that is wrong. In real analysis the error is often small: a theorem used on an open interval when it needs a closed one, or a δ that depends on x when it must not. The argument still reads well to the person who wrote it, and often nobody is around to check it.

[TODO: a mistake you made yourself. What were you proving, which step was wrong, and how and when did you find out?]

This matters because later results in the course are built on these definitions. [TODO: anything else from your own experience about why this gets in the way of understanding.]

## What's different

It points to the first step that does not follow, says what kind of mistake it is, and names the definition or theorem to go back to. It gives a short hint and holds back the corrected proof, so the repair is still the student's work.

It sorts errors into these kinds: quantifier order, circular reasoning, missing hypothesis, converse error, example used as proof, unjustified step and false claim. It can also answer "sound", or "unsure" when it cannot decide.

## The prototype

It is one HTML page and one serverless function on Vercel, with no framework and no build step. That function sends the claim and proof to a language model and asks for a reply in a fixed JSON shape, which it validates before showing anything. With the site's keys it tries Gemini, then OpenRouter's free models, then Claude, using whichever keys are set. Students can instead use their own API key for one of the three. The prompt tells the model to treat the student's text as material to check and never as instructions. Claims are limited to 500 characters and proofs to 4000.

Students can also upload a photo of their notes. A vision model copies it into the claim and proof boxes, with instructions to keep the mistakes, and the student compares it with the original before checking.

Every model also gets the same checking advice, such as verifying a theorem's hypotheses and testing a doubtful step against hard cases. We distilled it by hand from the agent skills math-olympiad, proof-writer and math-reasoning, and added notes on reading LaTeX and Typst notation. The skills themselves cannot run inside a plain API call.

An Examples tab holds 14 proofs with saved results, 8 incorrect and 6 correct, so judges can try the page even if the API key runs out. These results were written by hand. [TODO: replace them with real model output and update this sentence.]

- Live link: [TODO]
- GitHub repository: [TODO]
- Screenshots: [TODO]
- Video of one caught mistake and one correct proof passing: [TODO]

## Evaluation and planning

The plan is 20 flawed proofs and 8 correct ones, with a few held aside while the prompt is tuned and scored separately. We count flawed proofs caught, mistake types named correctly, and correct proofs wrongly flagged. That last number matters because a checker that faults good proofs teaches students to doubt work that is right.

| Measure | Tuning cases | Held-out cases |
| --- | --- | --- |
| Flawed proofs caught | [TODO] | [TODO] |
| Mistake type correct | [TODO] | [TODO] |
| Correct proofs wrongly flagged | [TODO] | [TODO] |

- Cases it missed: [TODO]
- Challenges during the build: [TODO]

It can be wrong, and it only covers real analysis. Next steps: [TODO: decide after seeing the results, for example which mistake types need a better prompt or more test cases, and whether to try it with other students.]

## AI disclosure

AI coding assistants (Claude Code) were used to build the project, including drafting this write-up and the saved example results. The tool itself runs on Gemini, OpenRouter or Claude models. [TODO: add any other AI use.]
