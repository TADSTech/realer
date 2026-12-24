// node eval/latex.test.js — the LaTeX renderer, no DOM and no network.
const assert = require("node:assert");
const { toString: html, parse, lint } = require("../latex.js");

const has = (src, ...parts) => {
  const out = html(src);
  for (const p of parts) assert.ok(out.includes(p), `${src}\n  missing ${p}\n  got ${out}`);
  return out;
};
const clean = (src, ...parts) => assert.ok(!has(src, ...parts).includes("tex-err"), `${src} was marked: ${html(src)}`);

clean("$\\frac{1}{n}$", "<mfrac><mrow><mn>1</mn></mrow><mrow><mi>n</mi></mrow></mfrac>");
clean("$\\sqrt[3]{x}$ and \\(\\sqrt 2\\)", "<mroot>", "<msqrt><mn>2</mn></msqrt>");
clean("$$\\sum_{n=1}^{\\infty} a_n$$", 'display="block"', "<munderover>", "∑");
clean("$\\sum_{k} \\int_0^1$", "<msub><mo largeop", "<msubsup>");
clean("\\[\\lim_{n\\to\\infty} \\sup_{x} \\inf y \\max z \\min w\\]", "<munder>", "→");
clean("$\\forall \\varepsilon>0\\;\\exists \\delta, |x-y|<\\delta \\implies \\|f\\| \\not\\in \\mathbb{R}\\cup\\mathcal{F}$", "∀", "∃", "δ", "‖", "∈\u0338", "ℝ", "ℱ");
clean("$\\bar x + \\overline{ab} + \\hat f + \\tilde g$, $\\sin x$, $\\operatorname{sgn}(x)$, $x \\text{ if } y$, $f'$", "<mover", "sgn", "\u00a0if\u00a0", "′");
clean("$\\left( \\frac{a}{b} \\right]$ $\\left\\{ x \\right.$", 'stretchy="true"');
clean("\\begin{proof}\nLet $x$.\n\\begin{align*}\na &= b \\\\\n &\\le c\n\\end{align*}\n\\end{proof}", "tex-proof", "tex-align", "∎");
clean("\\begin{theorem}[Bolzano] \\textbf{Every} \\emph{bounded} sequence\\end{theorem}", "Theorem", "<strong>Every</strong>", "<em>bounded</em>", "Bolzano");
clean("$|x| = \\begin{cases} x & x \\ge 0 \\\\ -x & x<0 \\end{cases}$", "tex-cases", "<mtr>");
clean("\\begin{enumerate}\n\\item one\n\\begin{itemize}\\item in\\end{itemize}\n\\item two\n\\end{enumerate}", "<ol><li>one", "<ul><li>in</li></ul>", "<li>two</li></ol>");

// Plain Unicode proofs and stray dollars stay as they were written.
const plain = "If |x − y| < δ, then |x² − y²| ≤ 2|x − y| < ε. {x : x > 0} A \\ B";
assert.deepEqual(parse(plain), [plain]);
assert.ok(!has("It costs $5 and then $x$ holds.", " and then ").includes("<mn>5</mn>"));
assert.ok(!has("Pay $5 or $10.", "5 or ").includes("<math"));
has("a \\$ sign", "a $ sign");
has("<img src=x onerror=alert(1)>", "&lt;img");

// Bad input never throws, and what cannot be read is kept and marked.
for (const [src, ...kept] of [
  ["$\\wibble{x}$", "\\wibble", "<mi>x</mi>"],
  ["\\wobble here", "\\wobble", " here"],
  ["$\\frac{1}$", "\\frac", "<mn>1</mn>"],
  ["$x^{2$", "{", "<mn>2</mn>"],
  ["$a}$ tail", "}", " tail"],
  ["$$x + 1", "$$", "x + 1"],
  ["\\[ y", "\\[", " y"],
  ["\\begin{proof} unfinished", "\\begin{proof}", " unfinished"],
  ["done \\end{proof}", "done ", "\\end{proof}"],
  ["\\begin{tikzpicture} a \\end{tikzpicture}", "tikzpicture", " a "],
  ["$\\left( x$", "\\left", "<mi>x</mi>"],
  ["$\\begin{cases} a$", "missing \\end{cases}", "<mi>a</mi>"],
  ["\\textbf{open", "\\textbf", "{open"],
  ["$x^$ and $\\sqrt[$", "^", "\\sqrt["],
]) has(src, "tex-err", ...kept);

// Depth is bounded, and the source inside survives.
for (const src of [
  "$" + "{".repeat(5000) + "z" + "}".repeat(5000) + "$",
  "$" + "\\sqrt".repeat(3000) + " z$",
  "\\begin{proof}".repeat(500) + "z" + "\\end{proof}".repeat(500),
  "\\textbf{".repeat(2000) + "z" + "}".repeat(2000),
]) has(src, "tex-err", "z");
for (const src of ["\\", "$", "{", "^_&", "\\begin{", "$\\not$", "$\\left$", "$\\begin$", "\\item"]) parse(src);

assert.deepEqual(lint("ok $x_{1}$\n\\begin{proof}\n\\{ \\$\n\\end{proof}").warnings, []);
assert.deepEqual(lint("a $x\n{\n\\begin{cases}").warnings.map(w => w.line), [1, 2, 3]);
assert.deepEqual(lint("$ab$ c").math, [[1, 3]]);

console.log("all passed");
