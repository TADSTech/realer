// Checking knowledge appended to the system prompt of every model.
// Distilled by hand from the agent skills math-olympiad (anthropics/claude-plugins-official,
// verifier patterns), proof-writer (wanshuiyin/auto-claude-code-research-in-sleep) and
// math-reasoning (lingzhi227/agent-research-skills), plus notation notes for LaTeX and Typst.
// Agent skills cannot run inside a plain API call, so only their checks travel.
module.exports = `How to check, silently, before you answer:
1. Restate the claim: every quantifier, domain and assumption. The proof must prove that statement, not a weaker or nearby one.
2. For each cited theorem, write out its hypotheses and verify each from the definitions. Continuous on (0,1) is not continuous on [0,1]; bounded is not convergent; pointwise is not uniform.
3. Track what each quantity may depend on. In uniform statements δ or N must not depend on the point.
4. Check each implication's direction, each inequality's direction, and that no step assumes the conclusion or something equivalent to it.
5. Words like "clearly", "obviously" or "similarly" hide nothing only if you can supply the missing line yourself.
6. Test a doubtful step against hard cases: endpoints, unbounded domains, 1/n, (-1)ⁿ, xⁿ on [0,1], |x| at 0. One valid counterexample to a step settles it.
7. Checking particular values or finitely many n does not prove a statement about all of them.
8. A divergent series or integral cannot be bounded by manipulating it as if it were finite.

Do not invent faults. A proof may cite a standard theorem without reproving it when its hypotheses hold, may use any valid method, and may be brief. Informal wording is not a gap. Before saying flawed, make sure you can say exactly why that step fails; if you cannot and also cannot confirm the proof, say unsure.

The student may type maths as Unicode, plain ASCII, LaTeX or Typst. Read them as the same thing: \\forall or forall = ∀; \\exists or exists = ∃; \\epsilon, epsilon or eps = ε; \\delta or delta = δ; \\to or -> = →; \\le, <= or lt.eq = ≤; x^n, x^{n} and x^(n) = xⁿ; a_n and a_{n} = aₙ; \\frac{a}{b} and frac(a, b) = a/b; \\sum_{n=1}^{\\infty} and sum_(n=1)^oo = Σ from 1 to ∞; \\mathbb{R} or RR = the reals. Never mark a step wrong for its notation.`;
