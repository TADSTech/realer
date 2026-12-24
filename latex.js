// Small LaTeX to MathML renderer for undergraduate analysis. No dependencies.
// The parser builds a plain tree (string, or [tag, attrs, ...children]), so Node can test it
// without a DOM. Anything it cannot read is kept as source and marked; nothing is dropped.
(() => {
"use strict";
const MAX_DEPTH = 24;

const table = s => new Map(s.trim().split(/[ \n]+/).map(p => p.split("=")));
const GREEK = table(`alpha=α beta=β gamma=γ delta=δ epsilon=ϵ varepsilon=ε zeta=ζ eta=η theta=θ vartheta=ϑ iota=ι
  kappa=κ lambda=λ mu=μ nu=ν xi=ξ pi=π varpi=ϖ rho=ρ varrho=ϱ sigma=σ varsigma=ς tau=τ upsilon=υ phi=ϕ varphi=φ
  chi=χ psi=ψ omega=ω`);
const UPRIGHT = table(`Gamma=Γ Delta=Δ Theta=Θ Lambda=Λ Xi=Ξ Pi=Π Sigma=Σ Upsilon=Υ Phi=Φ Psi=Ψ Omega=Ω
  infty=∞ emptyset=∅ varnothing=∅ partial=∂ nabla=∇ ell=ℓ aleph=ℵ Re=ℜ Im=ℑ prime=′ top=⊤ bot=⊥`);
const OPS = table(`le=≤ leq=≤ ge=≥ geq=≥ ne=≠ neq=≠ lt=< gt=> ll=≪ gg=≫ equiv=≡ approx=≈ sim=∼ simeq=≃ cong=≅ propto=∝
  coloneqq=≔ triangleq=≜ prec=≺ succ=≻ preceq=⪯ succeq=⪰ mid=∣ nmid=∤ parallel=∥ perp=⊥
  to=→ rightarrow=→ leftarrow=← gets=← leftrightarrow=↔ Rightarrow=⇒ implies=⟹ Leftarrow=⇐ impliedby=⟸
  Leftrightarrow=⇔ iff=⟺ mapsto=↦ longrightarrow=⟶ longmapsto=⟼ uparrow=↑ downarrow=↓ nearrow=↗ searrow=↘
  hookrightarrow=↪ rightrightarrows=⇉ Longrightarrow=⟹
  forall=∀ exists=∃ nexists=∄ neg=¬ lnot=¬ land=∧ wedge=∧ lor=∨ vee=∨ vdash=⊢ models=⊨ therefore=∴ because=∵
  in=∈ notin=∉ ni=∋ subset=⊂ supset=⊃ subseteq=⊆ supseteq=⊇ subsetneq=⊊ supsetneq=⊋ cup=∪ cap=∩ setminus=∖
  triangle=△ sqcup=⊔ times=× div=÷ cdot=⋅ pm=± mp=∓ ast=∗ star=⋆ circ=∘ bullet=∙ oplus=⊕ otimes=⊗
  dots=… ldots=… cdots=⋯ vdots=⋮ ddots=⋱ colon=: angle=∠ square=□ Box=□ blacksquare=∎ qed=∎ backslash=\\`);
const FENCES = table(`{=\{ }=\} lbrace=\{ rbrace=\} langle=⟨ rangle=⟩ lfloor=⌊ rfloor=⌋ lceil=⌈ rceil=⌉
  lvert=| rvert=| vert=| lVert=‖ rVert=‖ Vert=‖ |=‖`);
const BIG = table(`sum=∑ prod=∏ coprod=∐ bigcup=⋃ bigcap=⋂ bigsqcup=⨆ bigvee=⋁ bigwedge=⋀ bigoplus=⨁ int=∫ iint=∬ iiint=∭ oint=∮`);
const LIMITS = table(`lim=lim sup=sup inf=inf max=max min=min limsup=lim\u2009sup liminf=lim\u2009inf`);
const FUNCS = new Set("sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg exp det dim ker deg arg gcd hom Pr".split(" "));
const ACCENTS = table(`bar=‾ overline=‾ hat=^ widehat=^ tilde=~ widetilde=~ vec=→ overrightarrow=→ dot=˙ ddot=¨ check=ˇ`);
const WIDE = new Set(["overline", "widehat", "widetilde", "overrightarrow"]);
const SPACES = table(`,=0.167 :=0.222 >=0.222 ;=0.278 !=-0.167 quad=1 qquad=2 enspace=0.5 thinspace=0.167`);
const IGNORED = new Set("displaystyle textstyle limits nolimits nonumber notag big Big bigg Bigg bigl bigr Bigl Bigr biggl biggr".split(" "));
const CAL = table("B=ℬ E=ℰ F=ℱ H=ℋ I=ℐ L=ℒ M=ℳ R=ℛ");
const BB = table("C=ℂ H=ℍ N=ℕ P=ℙ Q=ℚ R=ℝ Z=ℤ");
const MATRIX = { matrix: ["", ""], pmatrix: ["(", ")"], bmatrix: ["[", "]"], Bmatrix: ["{", "}"], vmatrix: ["|", "|"], Vmatrix: ["‖", "‖"] };
const ALIGNED = new Set(["align", "align*", "aligned", "split", "eqnarray", "eqnarray*"]);
const GATHERED = new Set(["equation", "equation*", "gather", "gather*", "gathered", "multline", "multline*", "displaymath"]);
const isMathEnv = n => ALIGNED.has(n) || GATHERED.has(n) || n === "cases" || Object.hasOwn(MATRIX, n);
const THEOREMS = table("theorem=Theorem lemma=Lemma proposition=Proposition corollary=Corollary definition=Definition claim=Claim remark=Remark example=Example");

const err = (s, tag = "span") => [tag, { class: "tex-err" }, s];
const mo = (s, attrs) => ["mo", attrs || null, s];
const fence = (s, stretchy) => mo(s, { stretchy: String(stretchy), ...(stretchy ? { fence: "true" } : { lspace: "0", rspace: "0" }) });
const space = em => ["mspace", { width: em + "em" }];
const row = list => list.length === 1 ? list[0] : ["mrow", null, ...list];

function alphabet(s, caps, small, special) {
  return [...s].map(c => special.get(c) || (/[A-Z]/.test(c) ? String.fromCodePoint(caps + c.charCodeAt(0) - 65)
    : small && /[a-z]/.test(c) ? String.fromCodePoint(small + c.charCodeAt(0) - 97) : c)).join("");
}

/* ---- maths ---- */
function math(src, display) {
  const t = src.match(/\\[a-zA-Z]+|\\[\s\S]|\\|\s+|[\s\S]/gu) || [];
  let i = 0, depth = 0;
  const skip = () => { while (i < t.length && /^\s/.test(t[i])) i++; };
  const peek = () => { skip(); return t[i]; };

  // Source of the next {group} or single token, or null if the group never closes.
  function raw() {
    skip();
    if (i >= t.length) return null;
    if (t[i] !== "{") return t[i++];
    let open = 0;
    for (let j = i; j < t.length; j++) {
      if (t[j] === "{") open++;
      else if (t[j] === "}" && !--open) {
        const s = t.slice(i + 1, j).join("");
        i = j + 1;
        return s;
      }
    }
    return null;
  }

  // Too deep: keep the rest of the current group as source instead of recursing.
  function flat() {
    let open = 0, j = i;
    for (; j < t.length; j++) {
      if (t[j] === "{") open++;
      else if (t[j] === "}" && !open--) break;
    }
    const s = t.slice(i, j).join("");
    i = j;
    return err(s, "mtext");
  }

  function arg(cmd) {
    const c = peek();
    if (c === undefined || c === "}" || c === "&" || c === "\\\\" || c === "\\end") return err(cmd, "mtext");
    if (/^\d$/.test(c)) { i++; return ["mn", null, c]; }
    return atom().node || ["mrow"];
  }

  function seq(stop) {
    const out = [];
    while (i < t.length) {
      const c = peek();
      if (c === undefined || stop.includes(c)) break;
      const a = atom();
      let { node } = a, sub, sup;
      for (;;) {
        const s = peek();
        if (s === "_" && !sub) { i++; sub = arg("_"); }
        else if (s === "^" && !sup) { i++; sup = arg("^"); }
        else if (s === "'" && !sup) {
          let n = 0;
          while (t[i] === "'") { i++; n++; }
          sup = mo("′".repeat(n));
        } else if (s === "\\limits") { i++; a.limits = true; }
        else if (s === "\\nolimits") { i++; a.limits = false; }
        else break;
      }
      if (sub || sup) {
        const under = a.limits && display;
        node = sub && sup ? [under ? "munderover" : "msubsup", null, node, sub, sup]
          : sub ? [under ? "munder" : "msub", null, node, sub]
          : [under ? "mover" : "msup", null, node, sup];
      }
      if (node) out.push(node);
      if (a.op && !["(", "\\left", undefined, ...stop].includes(peek())) out.push(space(0.167));
    }
    return out;
  }

  function group(open) {
    const inner = seq(["}"]);
    if (t[i] === "}") { i++; return ["mrow", null, ...inner]; }
    return ["mrow", null, err(open, "mtext"), ...inner];
  }

  function delimiter() {
    const c = peek();
    if (c === undefined) return null;
    const name = c[0] === "\\" ? c.slice(1) : null;
    const d = c === "." ? "" : name !== null ? FENCES.get(name) : "()[]|/<>".includes(c) ? ({ "<": "⟨", ">": "⟩" }[c] || c) : null;
    if (d != null) i++;
    return d;
  }

  function environment() {
    const name = raw();
    if (name === null || !isMathEnv(name)) return err(`\\begin{${name ?? ""}}`, "mtext");
    const rows = [];
    let cells = [], closed = false;
    for (;;) {
      const cell = seq(["&", "\\\\", "\\end", "}"]);
      const c = t[i];
      // A leading relation is read as a prefix sign, which loses the space before it.
      if (ALIGNED.has(name) && cells.length % 2 && cell[0]?.[0] === "mo") cell[0] = ["mo", { ...cell[0][1], lspace: "0.278em" }, cell[0][2]];
      if (c === "}") { i++; cells.push(["mtd", null, ...cell, err("}", "mtext")]); continue; }
      cells.push(["mtd", null, ...cell]);
      if (c === "&") { i++; continue; }
      if (c === "\\\\") {
        i++;
        const gap = /^\[-?[\d.]+(pt|em|ex|mm)\]/.exec(t.slice(i, i + 12).join(""));
        if (gap) i += gap[0].length;
        rows.push(["mtr", null, ...cells]);
        cells = [];
        continue;
      }
      if (c === "\\end") {
        i++;
        const end = raw();
        closed = end === name;
        if (!closed) cells.push(["mtd", null, err(`\\end{${end ?? ""}}`, "mtext")]);
      }
      break;
    }
    if (cells.length > 1 || cells[0]?.length > 2) rows.push(["mtr", null, ...cells]);
    const kind = ALIGNED.has(name) ? "align" : name === "cases" ? "cases" : GATHERED.has(name) ? "gather" : "matrix";
    const tableNode = ["mtable", { class: "tex-" + kind, displaystyle: String(kind === "align" || kind === "gather") }, ...rows];
    const [l, r] = name === "cases" ? ["{", ""] : MATRIX[name] || ["", ""];
    const parts = [l && fence(l, true), tableNode, r && fence(r, true), !closed && err(`(missing \\end{${name}})`, "mtext")].filter(Boolean);
    return row(parts);
  }

  function atom() {
    if (depth >= MAX_DEPTH) return { node: flat() };
    depth++;
    try { return read(); } finally { depth--; }
  }

  function read() {
    const c = t[i++];
    const node = n => ({ node: n });
    if (c === "{") return node(group("{"));
    if (c === "}" || c === "&") return node(err(c, "mtext"));
    if (c === "^" || c === "_") { i--; return node(["mrow"]); } // script with no base
    if (/^\d$/.test(c)) {
      let n = c;
      while (/^\d$/.test(t[i] || "") || (t[i] === "." && /^\d$/.test(t[i + 1] || ""))) n += t[i++];
      return node(["mn", null, n]);
    }
    if (c === "~") return node(space(0.333));
    if (c[0] !== "\\") {
      if ("([".includes(c) || ")]".includes(c)) return node(fence(c, false));
      if (c === "|") return node(fence(c, false));
      if (c === "-") return node(mo("−"));
      if (c === "*") return node(mo("∗"));
      return node(/\p{L}/u.test(c) ? ["mi", null, c] : ["∞", "∅"].includes(c) ? ["mi", null, c] : mo(c));
    }

    const name = c.slice(1);
    if (GREEK.has(name)) return node(["mi", null, GREEK.get(name)]);
    if (UPRIGHT.has(name)) return node(["mi", { mathvariant: "normal" }, UPRIGHT.get(name)]);
    if (OPS.has(name)) return node(mo(OPS.get(name)));
    if (FENCES.has(name)) return node(fence(FENCES.get(name), false));
    if (BIG.has(name)) return { node: mo(BIG.get(name), { largeop: "true", movablelimits: "false" }), limits: !name.endsWith("int") };
    if (LIMITS.has(name)) return { node: ["mi", { mathvariant: "normal" }, LIMITS.get(name)], limits: true, op: true };
    if (FUNCS.has(name)) return { node: ["mi", { mathvariant: "normal" }, name], op: true };
    if (SPACES.has(name)) return node(space(SPACES.get(name)));
    if (/^\s$/.test(name)) return node(space(0.333));
    if (IGNORED.has(name)) return node(null);
    if ("$%#_&".includes(name) && name) return node(mo(name));

    if (name === "frac" || name === "dfrac" || name === "tfrac") {
      const a = arg(c), b = arg(c);
      const f = ["mfrac", null, a, b];
      return node(name === "frac" ? f : ["mstyle", { displaystyle: String(name === "dfrac") }, f]);
    }
    if (name === "binom") {
      const a = arg(c), b = arg(c);
      return node(["mrow", null, fence("(", true), ["mfrac", { linethickness: "0" }, a, b], fence(")", true)]);
    }
    if (name === "sqrt") {
      if (peek() === "[") {
        i++;
        const index = ["mrow", null, ...seq(["]"])];
        if (t[i] !== "]") return node(["mrow", null, err("\\sqrt[", "mtext"), index]);
        i++;
        return node(["mroot", null, arg(c), index]);
      }
      return node(["msqrt", null, arg(c)]);
    }
    if (ACCENTS.has(name))
      return node(["mover", { accent: "true" }, arg(c), mo(ACCENTS.get(name), { stretchy: String(WIDE.has(name)) })]);
    if (name === "underline") return node(["munder", { accentunder: "true" }, arg(c), mo("_", { stretchy: "true" })]);
    if (name === "overset" || name === "underset" || name === "stackrel") {
      const a = arg(c), b = arg(c);
      return node([name === "underset" ? "munder" : "mover", null, b, a]);
    }
    if (name === "not") {
      if (peek() === undefined) return node(err(c, "mtext"));
      const next = atom().node;
      if (next && typeof next[2] === "string" && next.length === 3) return node([next[0], next[1], next[2] + "\u0338"]);
      return node(["mrow", null, err(c, "mtext"), next || ["mrow"]]);
    }
    if (name === "left") {
      const l = delimiter();
      if (l == null) return node(err(c, "mtext"));
      const inner = seq(["\\right", "\\end", "}", "&", "\\\\"]);
      const open = l ? [fence(l, true)] : [];
      if (t[i] !== "\\right") return node(["mrow", null, err("\\left", "mtext"), ...open, ...inner]);
      i++;
      const r = delimiter();
      return node(["mrow", null, ...open, ...inner, ...(r ? [fence(r, true)] : r === "" ? [] : [err("\\right", "mtext")])]);
    }
    if (name === "middle") {
      const d = delimiter();
      return node(d ? fence(d, true) : err(c, "mtext"));
    }
    if (name === "pmod" || name === "bmod") {
      const mod = ["mi", { mathvariant: "normal" }, "mod"];
      if (name === "bmod") return node(["mrow", null, space(0.222), mod, space(0.222)]);
      return node(["mrow", null, space(1), fence("(", false), mod, space(0.333), arg(c), fence(")", false)]);
    }
    if (name === "begin") return node(environment());

    if (/^(text|textrm|textbf|textit|mbox|emph|mathrm|mathbf|mathit|mathsf|boldsymbol|mathbb|mathcal|operatorname)$/.test(name)) {
      let star = false;
      if (name === "operatorname" && t[i] === "*") { i++; star = true; }
      const s = raw();
      if (s === null) return node(err(c, "mtext"));
      if (name === "mathbb") return node(["mi", { mathvariant: "normal" }, alphabet(s, 0x1d538, 0x1d552, BB)]);
      if (name === "mathcal") return node(["mi", { mathvariant: "normal" }, alphabet(s, 0x1d49c, 0, CAL)]);
      if (name === "operatorname") return { node: ["mi", { mathvariant: "normal" }, s], op: true, limits: star };
      const cls = /bf|bold/.test(name) ? { class: "tex-bf" } : /it|emph/.test(name) ? { class: "tex-it" } : null;
      if (name.startsWith("math") || name === "boldsymbol")
        return node(["mi", { ...(/it|bold/.test(name) ? {} : { mathvariant: "normal" }), ...cls }, s]);
      // Outer spaces would collapse inside mtext.
      return node(["mtext", cls, s.replace(/^ | $/g, "\u00a0").replace(/\\([{}$%&#_])/g, "$1")]);
    }
    return node(err(c, "mtext"));
  }

  const out = [];
  while (i < t.length) {
    out.push(...seq(["}", "\\end", "\\right", "&", "\\\\"]));
    if (i >= t.length) break;
    const c = t[i++];
    out.push(c === "\\\\" ? ["mspace", { linebreak: "newline" }] : err(c, "mtext"));
  }
  return ["math", display ? { display: "block" } : null, ["mrow", null, ...out]];
}

/* ---- text ---- */
// Index of the closing delimiter for the opener at i, or -1.
function closer(s, i, open) {
  const close = { "$$": "$$", "$": "$", "\\(": "\\)", "\\[": "\\]" }[open];
  const spaced = /\s/.test(s[i + 1] || "");
  for (let j = i + open.length; j < s.length; j++) {
    if (s.startsWith(close, j)) {
      if (open !== "$") return j;
      // A price or a stray dollar sign must not swallow the text up to the next one.
      return j > i + 1 && /\s/.test(s[j - 1]) === spaced && !/\d/.test(s[j + 1] || "") ? j : -1;
    }
    if (s[j] === "\\") j++;
    else if (open === "$" && s[j] === "\n" && /^[ \t]*\n/.test(s.slice(j + 1))) return -1;
  }
  return -1;
}

function braceEnd(s, i) {
  for (let j = i, open = 0; j < s.length; j++) {
    if (s[j] === "\\") j++;
    else if (s[j] === "{") open++;
    else if (s[j] === "}" && !--open) return j;
  }
  return -1;
}

function envEnd(s, from, name) {
  const re = /\\\\|\\(begin|end)\{([a-zA-Z]+\*?)\}/g;
  re.lastIndex = from;
  for (let m, open = 0; (m = re.exec(s));) {
    if (m[2] !== name) continue;
    if (m[1] === "begin") open++;
    else if (!open--) return [m.index, re.lastIndex];
  }
  return null;
}

// Split a list body on its own \item commands, not those of a nested list.
function items(s) {
  const re = /\\\\|\\(begin|end)\{[a-zA-Z]+\*?\}|\\item(?![a-zA-Z])/g;
  const parts = [];
  let open = 0, last = 0;
  for (let m; (m = re.exec(s));) {
    if (m[1]) open += m[1] === "begin" ? 1 : -1;
    else if (m[0] === "\\item" && !open) { parts.push(s.slice(last, m.index)); last = re.lastIndex; }
  }
  parts.push(s.slice(last));
  return parts;
}

function environment(name, inner, depth) {
  if (name === "itemize" || name === "enumerate") {
    const [before, ...rest] = items(inner);
    const list = [name === "itemize" ? "ul" : "ol", null, ...rest.map(x => ["li", null, ...text(x.trim(), depth + 1)])];
    return before.trim() ? ["div", null, ...text(before.trim(), depth + 1), list] : list;
  }
  let title = "";
  const m = /^\s*\[([^\]\n]*)\]/.exec(inner);
  if (m) { title = m[1]; inner = inner.slice(m[0].length); }
  const body = text(inner.trim(), depth + 1);
  if (name === "proof")
    return ["div", { class: "tex-proof" }, ["em", null, ...(title ? text(title, depth + 1) : ["Proof"]), ". "], ...body,
      ["span", { class: "tex-qed", title: "End of proof" }, "∎"]];
  return ["div", { class: "tex-theorem" }, ["strong", null, THEOREMS.get(name), ...(title ? [" (", ...text(title, depth + 1), ")"] : []), ". "], ...body];
}

function text(s, depth = 0) {
  if (depth >= MAX_DEPTH) return [err(s)];
  const out = [];
  let plain = "", i = 0, block = false;
  const flush = () => { if (plain) out.push(plain); plain = ""; };
  const push = node => { flush(); out.push(node); block = false; };
  // Block elements break the line themselves, so drop one newline on each side.
  const pushBlock = node => {
    plain = plain.replace(/\n[ \t]*$/, "");
    push(node);
    block = true;
  };
  const maths = (open) => {
    const j = closer(s, i, open);
    if (j < 0) { push(err(open)); i += open.length; return; }
    const display = open === "$$" || open === "\\[";
    const node = math(s.slice(i + open.length, j), display);
    if (display) pushBlock(["span", { class: "tex-display" }, node]);
    else push(node);
    i = j + (open === "$" ? 1 : 2);
  };

  while (i < s.length) {
    if (block) {
      block = false;
      const nl = /^[ \t]*\n/.exec(s.slice(i, i + 80));
      if (nl) { i += nl[0].length; continue; }
    }
    const c = s[i];
    if (c === "$") { maths(s[i + 1] === "$" ? "$$" : "$"); continue; }
    if (c !== "\\") { plain += c; i++; continue; }
    const two = s.slice(i, i + 2);
    if (two === "\\(" || two === "\\[") { maths(two); continue; }
    if (two === "\\)" || two === "\\]") { push(err(two)); i += 2; continue; }
    if (two === "\\\\") { pushBlock(["br"]); i += 2; continue; }
    const m = /^\\([a-zA-Z]+)/.exec(s.slice(i, i + 40));
    if (!m) {
      // \$ \{ \} and friends are the character; a lone backslash (A \ B) stays.
      if ("${}%&#_".includes(s[i + 1] || " ")) { plain += s[i + 1]; i += 2; }
      else { plain += c; i++; }
      continue;
    }
    const [cmd, name] = m;
    if (name === "begin" || name === "end") {
      const e = /^\\(begin|end)\{([a-zA-Z]+\*?)\}/.exec(s.slice(i, i + 60));
      if (!e) { push(err(cmd)); i += cmd.length; continue; }
      const env = e[2], known = isMathEnv(env) || THEOREMS.has(env) || ["proof", "itemize", "enumerate"].includes(env);
      const end = name === "begin" && known && envEnd(s, i + e[0].length, env);
      if (!end) { push(err(e[0])); i += e[0].length; continue; }
      pushBlock(isMathEnv(env) ? ["span", { class: "tex-display" }, math(s.slice(i, end[1]), true)]
        : environment(env, s.slice(i + e[0].length, end[0]), depth));
      i = end[1];
      continue;
    }
    if (/^(textbf|textit|emph|text)$/.test(name) && s[i + cmd.length] === "{") {
      const j = braceEnd(s, i + cmd.length);
      if (j >= 0) {
        const tag = name === "textbf" ? "strong" : name === "text" ? "span" : "em";
        push([tag, null, ...text(s.slice(i + cmd.length + 1, j), depth + 1)]);
        i = j + 1;
        continue;
      }
    }
    if (name === "quad" || name === "qquad") plain += name === "quad" ? "\u2003" : "\u2003\u2003";
    else if (name === "qed") push(["span", { class: "tex-qed", title: "End of proof" }, "∎"]);
    else if (name === "par") plain += "\n\n";
    else if (name !== "noindent") push(err(cmd));
    i += cmd.length;
  }
  flush();
  return out;
}

function parse(source) {
  const s = String(source ?? "").replace(/\r\n?/g, "\n");
  try { return text(s); } catch { return [err(s)]; }
}

/* ---- warnings for the editor ---- */
// { warnings: [{ line, text }], math: [[start, end]] } where math spans are between delimiters.
function lint(s) {
  const warnings = [], spans = [], braces = [], envs = [], closers = new Set();
  const line = i => s.slice(0, i).split("\n").length;
  const warn = (i, text) => warnings.push({ line: line(i), text });
  const re = /\\(begin|end)\{([a-zA-Z]+\*?)\}|\\[\s\S]|\$\$|[${}]/g;
  for (let m; (m = re.exec(s));) {
    const [token, kind, env] = m, i = m.index;
    if (closers.has(i)) continue;
    if (token === "$" || token === "$$" || token === "\\(" || token === "\\[") {
      const j = closer(s, i, token);
      if (j < 0) warn(i, token[0] === "$" ? `Unmatched ${token}` : `${token} is never closed`);
      else { closers.add(j); spans.push([i + token.length, j]); }
    } else if (token === "\\)" || token === "\\]") warn(i, `${token} has no opening`);
    else if (kind === "begin") envs.push([env, i]);
    else if (kind === "end") {
      const at = envs.map(e => e[0]).lastIndexOf(env);
      if (at < 0) warn(i, `\\end{${env}} has no \\begin{${env}}`);
      else {
        for (const [name, from] of envs.splice(at).slice(1)) warn(from, `\\begin{${name}} has no \\end{${name}}`);
      }
    } else if (token === "{") braces.push(i);
    else if (token === "}" && braces.pop() === undefined) warn(i, "Unmatched }");
  }
  for (const i of braces) warn(i, "Unmatched {");
  for (const [name, i] of envs) {
    warn(i, `\\begin{${name}} has no \\end{${name}}`);
  }
  // Environments that are maths by themselves count as maths for insertions.
  for (const m of s.matchAll(/\\begin\{(align\*?|equation\*?|gather\*?|cases)\}/g)) {
    const end = envEnd(s, m.index + m[0].length, m[1]);
    if (end) spans.push([m.index + m[0].length, end[0]]);
  }
  return { warnings: warnings.sort((a, b) => a.line - b.line), math: spans };
}

/* ---- output ---- */
function dom(doc, node, inMath) {
  if (typeof node === "string") return doc.createTextNode(node);
  const [tag, attrs, ...children] = node;
  inMath ||= tag === "math";
  const e = inMath ? doc.createElementNS("http://www.w3.org/1998/Math/MathML", tag) : doc.createElement(tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  e.append(...children.map(c => dom(doc, c, inMath)));
  return e;
}

function render(target, source) {
  target.classList.add("tex");
  target.replaceChildren(...parse(source).map(n => dom(target.ownerDocument, n)));
  return target;
}

const escape = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const markup = node => typeof node === "string" ? escape(node)
  : `<${node[0]}${Object.entries(node[1] || {}).map(([k, v]) => ` ${k}="${escape(v)}"`).join("")}>${node.slice(2).map(markup).join("")}</${node[0]}>`;

const api = { parse, lint, render, toString: s => parse(s).map(markup).join("") };
if (typeof module === "object" && module.exports) module.exports = api;
// Not an else: bundlers such as `bun index.html` define `module` in the browser too.
if (typeof window !== "undefined") window.Latex = api;
})();
