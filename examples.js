// Hand-written example results. A script, not JSON, so it loads under any server (and from disk).
window.EXAMPLES = [
  {
    "id": "bounded-reciprocal",
    "title": "Bounded on an open interval?",
    "topic": "Boundedness",
    "claim": "f(x) = 1/x is bounded on (0,1).",
    "proof": "f(x) = 1/x is continuous on (0,1). By the extreme value theorem, f is bounded on (0,1).",
    "result": {
      "verdict": "flawed",
      "steps": [
        "f(x) = 1/x is continuous on (0,1).",
        "By the extreme value theorem, f is bounded on (0,1)."
      ],
      "step": 2,
      "mistake": "missing hypothesis",
      "hint": "Read the hypotheses of the theorem you are using, and check each one against the interval (0,1).",
      "revise": "Extreme value theorem"
    }
  },
  {
    "id": "uniform-square",
    "title": "x² on the whole real line",
    "topic": "Uniform continuity",
    "claim": "f(x) = x² is uniformly continuous on ℝ.",
    "proof": "Let ε > 0 and x ∈ ℝ be given. Take δ = min(1, ε/(2|x| + 1)). If |x − y| < δ, then |x² − y²| = |x − y|·|x + y| ≤ |x − y|(2|x| + 1) < ε. So x² is uniformly continuous on ℝ.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "Let ε > 0 and x ∈ ℝ be given.",
        "Take δ = min(1, ε/(2|x| + 1)).",
        "If |x − y| < δ, then |x² − y²| = |x − y|·|x + y| ≤ |x − y|(2|x| + 1) < ε.",
        "So x² is uniformly continuous on ℝ."
      ],
      "step": 4,
      "mistake": "quantifier order",
      "hint": "Look at which quantities your δ depends on, then compare that with the order of the quantifiers in the definition you are claiming.",
      "revise": "Definition of uniform continuity"
    }
  },
  {
    "id": "harmonic",
    "title": "The harmonic series",
    "topic": "Series",
    "claim": "The series Σ 1/n converges.",
    "proof": "The terms 1/n tend to 0 as n → ∞. A series whose terms tend to 0 converges. So Σ 1/n converges.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "The terms 1/n tend to 0 as n → ∞.",
        "A series whose terms tend to 0 converges.",
        "So Σ 1/n converges."
      ],
      "step": 2,
      "mistake": "converse error",
      "hint": "There is a theorem linking the terms of a series to its convergence. Check which way its implication runs.",
      "revise": "The term test (divergence test) for series"
    }
  },
  {
    "id": "circular-limit",
    "title": "A sequence that climbs",
    "topic": "Sequences",
    "claim": "The sequence aₙ = n/(n + 1) converges.",
    "proof": "aₙ = 1 − 1/(n + 1), so (aₙ) is increasing. Let L be the limit of (aₙ). Since (aₙ) increases to L, every aₙ is at most L. So (aₙ) is bounded above. A sequence that is increasing and bounded above converges, so (aₙ) converges.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "aₙ = 1 − 1/(n + 1), so (aₙ) is increasing.",
        "Let L be the limit of (aₙ).",
        "Since (aₙ) increases to L, every aₙ is at most L.",
        "So (aₙ) is bounded above.",
        "A sequence that is increasing and bounded above converges, so (aₙ) converges."
      ],
      "step": 2,
      "mistake": "circular reasoning",
      "hint": "Ask what you have assumed once you give the limit a name. Any bound you use has to be found without it.",
      "revise": "Monotone convergence theorem"
    }
  },
  {
    "id": "square-closed",
    "title": "x² on a closed interval",
    "topic": "Uniform continuity",
    "claim": "f(x) = x² is uniformly continuous on [0,1].",
    "proof": "Let ε > 0 and take δ = ε/2. Let x, y ∈ [0,1] with |x − y| < δ. Then |x² − y²| = |x − y|·|x + y| ≤ 2|x − y| < 2δ = ε. δ depends only on ε, so f is uniformly continuous on [0,1].",
    "result": {
      "verdict": "sound",
      "steps": [
        "Let ε > 0 and take δ = ε/2.",
        "Let x, y ∈ [0,1] with |x − y| < δ.",
        "Then |x² − y²| = |x − y|·|x + y| ≤ 2|x − y| < 2δ = ε.",
        "δ depends only on ε, so f is uniformly continuous on [0,1]."
      ],
      "step": null,
      "mistake": null,
      "hint": "One δ, chosen from ε alone, works for every pair of points, because x + y is never more than 2 on [0,1].",
      "revise": "Definition of uniform continuity"
    }
  },
  {
    "id": "sup-max",
    "title": "A supremum in LaTeX",
    "topic": "Suprema",
    "claim": "The set $S=\\{1-\\frac{1}{n} : n\\in\\mathbb{N}\\}$ has a maximum.",
    "proof": "For every $n\\in\\mathbb{N}$ we have $1-\\frac{1}{n}<1$, so $S$ is bounded above. $S$ is not empty, so by completeness $s=\\sup S$ exists. Therefore $s\\in S$, and $s=\\max S$.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "For every $n\\in\\mathbb{N}$ we have $1-\\frac{1}{n}<1$, so $S$ is bounded above.",
        "$S$ is not empty, so by completeness $s=\\sup S$ exists.",
        "Therefore $s\\in S$, and $s=\\max S$."
      ],
      "step": 3,
      "mistake": "unjustified step",
      "hint": "Compare the definitions of $\\sup S$ and $\\max S$. What extra property does a maximum need?",
      "revise": "Definition of maximum and supremum"
    }
  },
  {
    "id": "sqrt-square",
    "title": "A square root at zero",
    "topic": "Differentiability",
    "claim": "f(x) = √(x²) is differentiable at 0.",
    "proof": "For every real x we have √(x²) = x. The function x ↦ x is differentiable at 0. Therefore f is differentiable at 0.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "For every real x we have √(x²) = x.",
        "The function x ↦ x is differentiable at 0.",
        "Therefore f is differentiable at 0."
      ],
      "step": 1,
      "mistake": "false claim",
      "hint": "Try a few values of x, including ones on both sides of 0.",
      "revise": "Definition of the square root and absolute value"
    }
  },
  {
    "id": "sum-rule",
    "title": "The sum rule for limits",
    "topic": "Limit laws",
    "claim": "If $(a_n)$ and $(b_n)$ converge, then $\\lim (a_n+b_n) = \\lim a_n + \\lim b_n$.",
    "proof": "Take $a_n = \\frac{1}{n}$ and $b_n = 1+\\frac{1}{n}$. Then $a_n \\to 0$ and $b_n \\to 1$. Also $a_n+b_n = 1+\\frac{2}{n} \\to 1 = 0+1$. Therefore the limit of a sum is the sum of the limits for all convergent sequences.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "Take $a_n = \\frac{1}{n}$ and $b_n = 1+\\frac{1}{n}$.",
        "Then $a_n \\to 0$ and $b_n \\to 1$.",
        "Also $a_n+b_n = 1+\\frac{2}{n} \\to 1 = 0+1$.",
        "Therefore the limit of a sum is the sum of the limits for all convergent sequences."
      ],
      "step": 4,
      "mistake": "example used as proof",
      "hint": "Ask which sequences the claim is about, and which ones the argument has actually dealt with.",
      "revise": "Definition of the limit of a sequence, and proofs of “for all” statements"
    }
  },
  {
    "id": "identity-bounded",
    "title": "The identity function on ℝ",
    "topic": "Boundedness",
    "claim": "The function f(x) = x is bounded on ℝ.",
    "proof": "For any real x, the number M = |x| + 1 satisfies |x| ≤ M. So for every x ∈ ℝ there exists M with |x| ≤ M. Therefore there exists M such that |x| ≤ M for every x ∈ ℝ. Hence f is bounded on ℝ.",
    "result": {
      "verdict": "flawed",
      "steps": [
        "For any real x, the number M = |x| + 1 satisfies |x| ≤ M.",
        "So for every x ∈ ℝ there exists M with |x| ≤ M.",
        "Therefore there exists M such that |x| ≤ M for every x ∈ ℝ.",
        "Hence f is bounded on ℝ."
      ],
      "step": 3,
      "mistake": "quantifier order",
      "hint": "Check what M is allowed to depend on in each sentence.",
      "revise": "Definition of a bounded function"
    }
  },
  {
    "id": "one-over-n",
    "title": "The sequence 1/n",
    "topic": "Sequences",
    "claim": "The sequence 1/n converges to 0.",
    "proof": "Let ε > 0. By the Archimedean property choose a natural number N > 1/ε. For every n ≥ N we have |1/n − 0| = 1/n ≤ 1/N < ε. Therefore 1/n → 0.",
    "result": {
      "verdict": "sound",
      "steps": [
        "Let ε > 0.",
        "By the Archimedean property choose a natural number N > 1/ε.",
        "For every n ≥ N we have |1/n − 0| = 1/n ≤ 1/N < ε.",
        "Therefore 1/n → 0."
      ],
      "step": null,
      "mistake": null,
      "hint": "N is chosen from ε alone, and the estimate holds for every n from N onwards.",
      "revise": "Archimedean property"
    }
  },
  {
    "id": "convergent-bounded",
    "title": "Convergent sequences",
    "topic": "Sequences",
    "claim": "Every convergent sequence of real numbers is bounded.",
    "proof": "Let (aₙ), n ≥ 1, converge to L. Choose a natural number N such that |aₙ − L| < 1 for all n ≥ N. Then for n ≥ N we have |aₙ| ≤ |aₙ − L| + |L| < |L| + 1. Let M be the largest number in the finite set consisting of |L| + 1 and the values |aₙ| with n < N. Then |aₙ| ≤ M for all n, so (aₙ) is bounded.",
    "result": {
      "verdict": "sound",
      "steps": [
        "Let (aₙ), n ≥ 1, converge to L.",
        "Choose a natural number N such that |aₙ − L| < 1 for all n ≥ N.",
        "Then for n ≥ N we have |aₙ| ≤ |aₙ − L| + |L| < |L| + 1.",
        "Let M be the largest number in the finite set consisting of |L| + 1 and the values |aₙ| with n < N.",
        "Then |aₙ| ≤ M for all n, so (aₙ) is bounded."
      ],
      "step": null,
      "mistake": null,
      "hint": "The tail is bounded by |L| + 1, and only finitely many terms come before it.",
      "revise": "Definition of convergence"
    }
  },
  {
    "id": "terms-vanish",
    "title": "The terms of a convergent series",
    "topic": "Series",
    "claim": "If the series $\\sum a_n$ converges, then $a_n \\to 0$.",
    "proof": "Let $s_n = a_1 + \\dots + a_n$ and let $S$ be the sum of the series, so $s_n \\to S$. For $n \\ge 2$ we have $a_n = s_n - s_{n-1}$. The shifted sequence $s_{n-1}$ also tends to $S$. By the limit law for differences, $a_n \\to S - S = 0$.",
    "result": {
      "verdict": "sound",
      "steps": [
        "Let $s_n = a_1 + \\dots + a_n$ and let $S$ be the sum of the series, so $s_n \\to S$.",
        "For $n \\ge 2$ we have $a_n = s_n - s_{n-1}$.",
        "The shifted sequence $s_{n-1}$ also tends to $S$.",
        "By the limit law for differences, $a_n \\to S - S = 0$."
      ],
      "step": null,
      "mistake": null,
      "hint": "Each term is the difference of two partial sums, and both tend to the same number.",
      "revise": "Partial sums and the limit laws"
    }
  },
  {
    "id": "harmonic-diverges",
    "title": "The harmonic series, again",
    "topic": "Series",
    "claim": "The series Σ 1/n diverges.",
    "proof": "Let sₙ = 1 + 1/2 + … + 1/n. For every n ≥ 1, s₂ₙ − sₙ is a sum of n terms, each at least 1/(2n). Hence s₂ₙ − sₙ ≥ n·1/(2n) = 1/2. Suppose for contradiction that sₙ → S for some real S. Then the subsequence s₂ₙ also tends to S, so s₂ₙ − sₙ → 0. This contradicts s₂ₙ − sₙ ≥ 1/2, so the series diverges.",
    "result": {
      "verdict": "sound",
      "steps": [
        "Let sₙ = 1 + 1/2 + … + 1/n.",
        "For every n ≥ 1, s₂ₙ − sₙ is a sum of n terms, each at least 1/(2n).",
        "Hence s₂ₙ − sₙ ≥ n·1/(2n) = 1/2.",
        "Suppose for contradiction that sₙ → S for some real S.",
        "Then the subsequence s₂ₙ also tends to S, so s₂ₙ − sₙ → 0.",
        "This contradicts s₂ₙ − sₙ ≥ 1/2, so the series diverges."
      ],
      "step": null,
      "mistake": null,
      "hint": "Blocks of terms never get small, which convergence of the partial sums would force.",
      "revise": "Subsequences of a convergent sequence"
    }
  },
  {
    "id": "uniform-limit",
    "title": "A uniform limit",
    "topic": "Uniform convergence",
    "claim": "If continuous functions $f_n: D \\to \\mathbb{R}$ converge uniformly to $f$ on $D \\subseteq \\mathbb{R}$, then $f$ is continuous on $D$.",
    "proof": "Let $c \\in D$ and $\\varepsilon > 0$. By uniform convergence choose $N$ with $|f_N(x) - f(x)| < \\varepsilon/3$ for all $x \\in D$. Since $f_N$ is continuous at $c$, choose $\\delta > 0$ such that $|f_N(x) - f_N(c)| < \\varepsilon/3$ whenever $x \\in D$ and $|x - c| < \\delta$. For such $x$, $$|f(x) - f(c)| \\le |f(x) - f_N(x)| + |f_N(x) - f_N(c)| + |f_N(c) - f(c)| < \\varepsilon.$$ Hence $f$ is continuous at $c$, and since $c$ was arbitrary, $f$ is continuous on $D$.",
    "result": {
      "verdict": "sound",
      "steps": [
        "Let $c \\in D$ and $\\varepsilon > 0$.",
        "By uniform convergence choose $N$ with $|f_N(x) - f(x)| < \\varepsilon/3$ for all $x \\in D$.",
        "Since $f_N$ is continuous at $c$, choose $\\delta > 0$ such that $|f_N(x) - f_N(c)| < \\varepsilon/3$ whenever $x \\in D$ and $|x - c| < \\delta$.",
        "For such $x$, $$|f(x) - f(c)| \\le |f(x) - f_N(x)| + |f_N(x) - f_N(c)| + |f_N(c) - f(c)| < \\varepsilon.$$",
        "Hence $f$ is continuous at $c$, and since $c$ was arbitrary, $f$ is continuous on $D$."
      ],
      "step": null,
      "mistake": null,
      "hint": "One N works for every x at once, so the two outer terms are small at both x and c.",
      "revise": "Uniform convergence"
    }
  }
];
