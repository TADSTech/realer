// Waits for latex.js: some dev servers (bun) load it as a deferred module.
addEventListener("DOMContentLoaded", () => {
const $ = id => document.getElementById(id);
const form = $("form"), claim = $("claim"), proof = $("proof"), go = $("go"), result = $("result");
const TYPES = ["quantifier order", "circular reasoning", "missing hypothesis", "converse error",
  "example used as proof", "unjustified step", "false claim"];
const SAVED = "Example result written by hand. No model was called.";
let run = 0, abort, busy = false, shown = null, timer, clock; // shown: text the visible result belongs to
let examples = [], checks = [], draft = null, last = proof;

const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const mark = name => $("marks").content.querySelector("." + name).cloneNode(true);
const tex = (tag, source, cls) => Latex.render(el(tag, "", cls), source);
const button = (text, cls, onclick) => {
  const b = el("button", text, cls);
  b.type = "button";
  b.onclick = onclick;
  return b;
};

/* ---- own key ---- */
const provider = $("provider"), key = $("key"), model = $("model"), remember = $("remember"), panel = $("panel");
const names = { gemini: "Gemini", openrouter: "OpenRouter", claude: "Claude" };
const hints = { gemini: "gemini-3.5-flash-lite", openrouter: "automatic free model", claude: "claude-opus-5-6" };
const STORE = "byok";

// own: the unlocked key, held in memory and in this tab's storage. localStorage only ever gets it encrypted.
let own = null;
const pass = $("pass"), unlock = $("unlock");
const read = store => { try { return JSON.parse(window[store].getItem(STORE)); } catch { return null; } };
// Storage can be blocked by the browser; the key then lasts only while the page is open.
const drop = store => { try { window[store].removeItem(STORE); } catch {} };
const write = (store, v) => { try { window[store].setItem(STORE, JSON.stringify(v)); return true; } catch { return false; } };
const saved = () => { const v = read("localStorage"); return names[v?.provider] && v.data ? v : null; };
const inUse = () => own?.provider || saved()?.provider || "";
const masked = k => "••••" + (k.length >= 12 ? k.slice(-4) : "");

function showOwn() {
  const p = provider.value, kept = saved(), mine = own?.provider === p && own.key;
  const locked = !!p && kept?.provider === p && !mine;
  $("own").hidden = $("forget").hidden = !p;
  $("unlockbox").hidden = !locked;
  $("passbox").hidden = !remember.checked;
  model.placeholder = hints[p] || "";
  key.placeholder = mine || locked ? "Leave blank to keep the saved key" : "";
  $("keystatus").textContent = mine ? `Key in use: ${masked(own.key)}${kept?.provider === p ? ", saved encrypted on this device" : ", for this tab only"}`
    : locked ? "Your saved key is locked." : !p && kept ? "Pressing Done removes your saved key." : "";
  const now = inUse();
  $("keystate").textContent = !now ? "Using the site default"
    : own?.key ? `Your ${names[now]} key ${masked(own.key)}` : saved() ? "Saved key locked" : `No ${names[now]} key yet`;
}

// Puts the dialog back to what is really in use, so closing it with Esc changes nothing.
function fill() {
  const kept = saved();
  provider.value = inUse();
  key.value = pass.value = unlock.value = "";
  model.value = (own ? own.model : kept?.model) || "";
  remember.checked = !!kept && Vault.available();
  $("keyerror").textContent = "";
  showOwn();
}

function forget() {
  drop("localStorage");
  drop("sessionStorage");
  own = null;
}

function restore() {
  const old = read("localStorage"), tab = read("sessionStorage");
  // Earlier versions could remember a key in plain text: keep it for this tab only.
  if (old?.key) {
    drop("localStorage");
    if (!tab?.key) write("sessionStorage", { provider: old.provider, key: old.key, model: old.model });
  }
  const v = read("sessionStorage");
  if (v && names[v.provider]) own = { provider: v.provider, key: v.key || "", model: v.model || "" };
  if (!Vault.available()) {
    remember.disabled = true;
    $("nocrypto").hidden = false;
  }
  fill();
}

async function save() {
  const p = provider.value;
  if (!p) { forget(); return fill(); }
  const typed = key.value.trim(), kept = saved()?.provider === p ? saved() : null;
  const secret = typed || (own?.provider === p ? own.key : "");
  const name = model.value.trim();
  if (!remember.checked) drop("localStorage");
  else if (secret && (pass.value || typed || !kept)) {
    const sealed = await Vault.seal(secret, pass.value, p);
    if (!write("localStorage", { ...sealed, model: name })) throw new Error("This browser will not let the page save anything.");
  } else if (kept) write("localStorage", { ...kept, model: name });
  else throw new Error("Enter the key you want remembered.");
  // A locked key stays locked until it is unlocked.
  own = secret || !(remember.checked && kept) ? { provider: p, key: secret, model: name } : null;
  drop("sessionStorage");
  if (own) write("sessionStorage", own);
  fill();
}

async function unlockSaved() {
  const kept = saved();
  if (!kept) return;
  const button = $("unlockgo");
  button.disabled = true;
  try {
    own = { provider: kept.provider, key: await Vault.open(kept, unlock.value), model: kept.model || "" };
    write("sessionStorage", own);
    fill();
  } catch (e) {
    $("keyerror").textContent = e.message;
    unlock.select();
  }
  button.disabled = false;
}

$("keys").addEventListener("input", e => {
  $("keyerror").textContent = "";
  // A key belongs to one provider: never carry it over to another.
  if (e.target === provider) {
    key.value = pass.value = unlock.value = "";
    model.value = own?.provider === provider.value ? own.model : "";
    showOwn();
  }
  if (e.target === remember) showOwn();
});
$("keys").addEventListener("submit", async e => {
  e.preventDefault();
  try { await save(); panel.close(); }
  catch (error) { $("keyerror").textContent = error.message; }
});
unlock.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); unlockSaved(); } };
$("unlockgo").onclick = unlockSaved;
panel.addEventListener("close", fill);
$("settings").onclick = () => { fill(); panel.showModal(); };
$("forget").onclick = () => {
  const p = provider.value;
  forget();
  fill();
  provider.value = p;
  showOwn();
  key.focus();
};

/* ---- analysis panel ---- */
function head(stamp, title, text, state) {
  result.className = "panel " + (state || "");
  const box = el("div", "", "head"), words = el("div"), m = el("span", stamp, "mark" + (stamp.length > 1 ? " stamp" : ""));
  m.setAttribute("aria-hidden", "true");
  words.append(el("h2", title), ...(text ? [el("p", text)] : []));
  box.append(m, words);
  $("status").replaceChildren(box);
}

function body(...parts) {
  const d = el("div", "", "body");
  d.append(...parts.filter(Boolean));
  $("detail").replaceChildren(d);
}

function trail(r) {
  const at = r.verdict === "flawed" ? r.step : null;
  const ol = el("ol", "", "trail");
  r.steps.forEach((s, i) => {
    const n = i + 1;
    const [cls, tag] = r.verdict === "sound" ? ["pass", "✓ Follows"]
      : !at ? ["open", "? Not decided"]
      : n < at ? ["pass", "✓ Follows"]
      : n === at ? ["fault", "✕ First faulty step"]
      : ["skip", "Not checked"];
    const li = el("li", "", cls), words = el("div", "", "step");
    words.append(el("span", `Step ${n}: ${tag}`, "tag"), tex("div", s));
    const node = el("span", String(n), "node");
    node.setAttribute("aria-hidden", "true");
    if (cls === "pass") words.append(mark("tick"));
    if (cls === "fault") {
      words.append(mark("loop"));
      if (r.mistake) {
        const note = el("p", r.mistake, "scrawl");
        note.prepend(el("span", "Mistake: ", "sr"));
        words.append(note);
      }
    }
    li.append(node, words);
    ol.append(li);
  });
  return ol;
}

function card(title, text) {
  if (!text) return null;
  const d = el("div", "", "card");
  d.append(el("h3", title), tex("div", text));
  return d;
}

// The hint stays closed until asked for, so the student can try again first.
function hintCard(text) {
  if (!text) return null;
  const d = el("div", "", "card hint"), p = tex("div", text);
  p.id = "hint";
  p.hidden = true;
  p.tabIndex = -1;
  const b = button("Show hint", "", () => {
    p.hidden = !p.hidden;
    b.textContent = p.hidden ? "Show hint" : "Hide hint";
    b.setAttribute("aria-expanded", String(!p.hidden));
  });
  b.setAttribute("aria-expanded", "false");
  b.setAttribute("aria-controls", "hint");
  d.append(el("h3", "Hint"), el("p", "Try to spot the problem yourself first.", "small mute"), b, p);
  return d;
}

function types(r) {
  const d = el("div", "", "types"), ul = el("ul");
  const found = r.verdict === "flawed" ? r.mistake : null;
  d.append(el("h3", found ? "Type of mistake" : "Type of mistake: none named"));
  for (const t of TYPES) {
    const on = t === found;
    ul.append(el("li", (on ? "✕ Found: " : "") + t, on ? "found" : ""));
  }
  d.append(ul);
  return d;
}

function show(r, saved) {
  stopClock();
  const flawed = r.verdict === "flawed";
  const title = flawed ? (r.step ? `Flawed at step ${r.step}` : "Flawed")
    : r.verdict === "sound" ? "Looks sound" : "Not sure";
  head(flawed ? "Flawed" : r.verdict === "sound" ? "Q.E.D." : "Unsure", title,
    saved ? SAVED : r.provider && r.model ? `Checked by ${names[r.provider] || r.provider} (${r.model})` : "",
    r.verdict);
  let steps = null;
  if (r.steps?.length) {
    steps = el("div");
    steps.append(el("h3", "Your steps"), trail(r));
  }
  const pair = el("div", "", "pair");
  pair.append(...[
    flawed ? hintCard(r.hint) : card(r.verdict === "sound" ? "Why it holds" : "What is unsettled", r.hint),
    card("Revise", r.revise),
  ].filter(Boolean));
  const next = button(r.verdict === "sound" ? "Edit the proof" : "Fix it and check again", "primary", edit);
  body(steps, types(r), pair, next);
  shown = JSON.stringify([claim.value, proof.value]);
  $("stale").textContent = "";
}

function edit() {
  writable();
  form.scrollIntoView({ block: "nearest" });
  proof.focus({ preventScroll: true });
}

function empty() {
  stopClock();
  shown = null;
  $("stale").textContent = "";
  head("?", "Your analysis appears here", "Enter a claim and a proof, then check it.");
  const gets = el("ul", "", "gets");
  for (const t of ["Your proof split into numbered steps, with the first faulty one marked",
    "The type of mistake, out of seven",
    "A hint you open when you want it",
    "The definition or theorem to revise"]) gets.append(el("li", t));
  const intro = el("div");
  intro.append(el("h3", "What you get back"), gets);
  let sample = null;
  const x = examples[0];
  if (x) {
    sample = el("div", "", "sample");
    sample.append(tex("h3", `Sample: ${x.claim}`), el("p", SAVED), trail(x.result),
      button("Open this sample", "", () => openExample(0)));
  }
  body(intro, sample, mark("doodle"));
}

function stopClock() {
  clearInterval(clock);
  busy = false;
  go.disabled = false;
  go.textContent = "Check proof";
}

function cancel() {
  run++;
  abort?.abort();
  clearTimeout(timer);
  empty();
}

function loading() {
  busy = true;
  go.disabled = true;
  go.textContent = "Checking…";
  $("stale").textContent = "";
  head("", "Checking your proof…", "This can take a couple of minutes.", "busy");
  const bones = el("div", "", "pair-bones");
  bones.style.cssText = "display:grid;gap:.75rem";
  bones.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i++) bones.append(el("div", "", "bone"));
  const time = el("p", "0 s so far", "small mute"), start = Date.now();
  clearInterval(clock);
  clock = setInterval(() => time.textContent = `${Math.round((Date.now() - start) / 1000)} s so far`, 1000);
  body(bones, time, button("Stop checking", "", () => { cancel(); edit(); }));
}

function problem(title, text, retry) {
  stopClock();
  shown = null;
  head("!", title, text, "error");
  body(retry ? button("Try again", "primary", () => form.requestSubmit()) : button("Back to your proof", "", edit));
}

function reveal() {
  result.focus({ preventScroll: true });
  result.scrollIntoView({ block: matchMedia("(min-width:68rem)").matches ? "nearest" : "start" });
}

/* ---- tabs ---- */
const TABS = ["check", "examples"];
function setTab(name) {
  for (const t of TABS) {
    const on = t === name, b = $("tab-" + t);
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    $(b.getAttribute("aria-controls")).hidden = !on;
  }
  closeMenu();
  const hash = name === "check" ? "" : "#" + name;
  if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash);
}
const fromHash = () => setTab(location.hash === "#examples" ? "examples" : "check");
TABS.forEach((t, i) => {
  $("tab-" + t).onclick = () => setTab(t);
  $("tab-" + t).onkeydown = e => {
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = TABS[(to + TABS.length) % TABS.length];
    setTab(next);
    $("tab-" + next).focus();
  };
});
addEventListener("hashchange", fromHash);
$("browse").onclick = () => {
  setTab("examples");
  menu(false);
  $("tab-examples").focus();
};

/* ---- library ---- */
const KINDS = { all: "All", flawed: "Incorrect", sound: "Correct" };
function exampleCard(x, i) {
  const r = x.result, flawed = r.verdict === "flawed";
  const card = el("article", "", "panel example"), meta = el("p", "", "meta"), verdict = el("span", "", "verdict " + r.verdict);
  const icon = el("span", flawed ? "✕ " : "✓ ");
  icon.setAttribute("aria-hidden", "true");
  verdict.append(icon, flawed ? "Incorrect proof" : "Correct proof");
  meta.append(el("span", x.topic), verdict);
  const more = el("details");
  more.append(el("summary", "Proof"), ...(flawed ? [el("p", `Mistake: ${r.mistake}`)] : []), trail(r));
  const open = button("Open in checker", "", () => openExample(i));
  open.setAttribute("aria-label", `Open in checker: ${x.title}`);
  card.append(meta, el("h3", x.title), tex("div", x.claim), more, open);
  return card;
}
function filter(kind) {
  [...$("filters").children].forEach((b, i) => b.setAttribute("aria-pressed", String(Object.keys(KINDS)[i] === kind)));
  for (const s of $("library").children) s.hidden = kind !== "all" && s.dataset.kind !== kind;
}
function paintLibrary() {
  $("libnote").textContent = "Example results written by hand. No model was called.";
  $("library").replaceChildren(...["flawed", "sound"].map(kind => {
    const s = el("section", "", "group"), cards = el("div", "", "cards");
    s.dataset.kind = kind;
    cards.append(...examples.flatMap((x, i) => x.result.verdict === kind ? [exampleCard(x, i)] : []));
    s.append(el("h2", `${KINDS[kind]} proofs`), cards);
    return s;
  }));
  $("filters").replaceChildren(...Object.entries(KINDS).map(([kind, name]) => {
    const n = examples.filter(x => kind === "all" || x.result.verdict === kind).length;
    return button(`${name} (${n})`, "", () => filter(kind));
  }));
  filter("all");
}

/* ---- rail ---- */
function current(b) {
  for (const x of $("drawer").querySelectorAll(".nav button")) x.removeAttribute("aria-current");
  b?.setAttribute("aria-current", "true");
}

function menu(open) {
  $("drawer").classList.toggle("open", open);
  $("menu").setAttribute("aria-expanded", String(open));
}
$("menu").onclick = () => menu($("menu").getAttribute("aria-expanded") !== "true");

// Typed text that is neither an example nor a finished check must not vanish.
function replaceText(c, p) {
  const own = (claim.value.trim() || proof.value.trim()) &&
    ![...examples, ...checks].some(x => x.claim === claim.value && x.proof === proof.value);
  if (own) draft = [claim.value, proof.value];
  claim.value = c;
  proof.value = p;
  $("draft").hidden = !draft;
  count();
}

$("undo").onclick = () => {
  cancel();
  [claim.value, proof.value] = draft;
  draft = null;
  $("draft").hidden = true;
  count();
  current();
  writable();
  proof.focus();
};

function openItem(item, answer, saved, b) {
  cancel();
  setTab("check");
  replaceText(item.claim, item.proof);
  current(b);
  menu(false);
  show(answer, saved);
  reveal();
}
function openExample(i) {
  openItem(examples[i], examples[i].result, true);
}

$("new").onclick = () => {
  cancel();
  setTab("check");
  replaceText("", "");
  current();
  menu(false);
  writable();
  claim.focus();
};

function navItem(title, note, onclick) {
  const li = el("li"), b = button("", "", () => onclick(b));
  b.append(tex("span", title, "title"), ...(note ? [el("small", note)] : []));
  li.append(b);
  return li;
}

// Session history holds the text and the answer only, never a key.
const HISTORY = "checks";
function paintHistory() {
  $("history").replaceChildren(...checks.map(h => {
    const r = h.result;
    const word = r.verdict === "flawed" ? `✕ Flawed at step ${r.step}` : r.verdict === "sound" ? "✓ Looks sound" : "? Not sure";
    return navItem(h.claim, `${word} · ${h.time}`, b => openItem(h, h.result, false, b));
  }));
  $("nohistory").hidden = checks.length > 0;
}

function record(c, p, r) {
  const { verdict, steps, step, mistake, hint, revise, provider, model } = r;
  checks.unshift({ claim: c, proof: p, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    result: { verdict, steps, step, mistake, hint, revise, provider, model } });
  checks.length = Math.min(checks.length, 20);
  try { sessionStorage.setItem(HISTORY, JSON.stringify(checks)); } catch {}
  paintHistory();
  current($("history").querySelector("button"));
}

/* ---- editor ---- */
const fields = [claim, proof], ac = $("ac"), TEXT = "draftText", VIEW = "view";
const PAIRS = { "{": "}", "(": ")", "[": "]", "$": "$" };
// ‸ marks a blank that Tab visits.
const env = (name, inside = "‸") => `\\begin{${name}}\n${inside}\n\\end{${name}}`;
const each = list => list.split(" ").map(n => "\\" + n);
// [group, wrap in $ when typed outside maths, snippets]
const GROUPS = [
  ["Symbols", false, ["∀", "∃", "ε", "δ", "→", "≤", "∈", "ℝ"]],
  ["Structures", true, ["\\frac{‸}{‸}", "\\sqrt{‸}", "\\sqrt[‸]{‸}", "^{‸}", "_{‸}", "|‸|", "\\|‸\\|", "\\left( ‸ \\right)", "\\bar{‸}", "\\hat{‸}", "\\text{‸}", "\\binom{‸}{‸}"]],
  ["Limits", true, ["\\lim_{‸ \\to ‸}", "\\sum_{‸}^{‸}", "\\prod_{‸}^{‸}", "\\int_{‸}^{‸}", "\\sup_{‸}", "\\inf_{‸}", "\\max_{‸}", "\\min_{‸}", "\\limsup_{‸}", "\\liminf_{‸}"]],
  ["Relations", true, each("le ge ne approx equiv to mapsto infty pm cdot not")],
  ["Logic", true, each("forall exists implies iff land lor neg therefore")],
  ["Sets", true, [...each("in notin subset subseteq cup cap setminus emptyset"), "\\mathbb{R}", "\\mathbb{N}", "\\mathbb{Q}", "\\mathbb{Z}", "\\{ ‸ : ‸ \\}"]],
  ["Greek", true, each("alpha beta gamma delta epsilon varepsilon eta theta lambda mu pi rho sigma phi omega Delta Sigma")],
  ["Environments", false, [env("proof"), env("theorem"), "$$\n‸\n$$", "$‸$", env("align*", "‸ &= ‸"),
    "$$\n" + env("cases", "‸ & ‸ \\\\\n‸ & ‸") + "\n$$", env("itemize", "\\item ‸"), env("enumerate", "\\item ‸"), "\\textbf{‸}", "\\emph{‸}"]],
];
const label = s => s.replace(/‸/g, "□");
const envName = s => /\\begin\{([^}]+)\}/.exec(s)?.[1];

/* suggestions: every toolbar command, plus the ones too many for buttons */
const COMMANDS = [];
for (const [, wrap, list] of GROUPS) for (const snippet of list) {
  const name = envName(snippet), m = /^\\([a-zA-Z]+)/.exec(snippet);
  if (name) COMMANDS.push({ keys: ["begin", name], shown: `\\begin{${name}}`, snippet, wrap: false });
  else if (m) COMMANDS.push({ keys: [m[1]], shown: label(snippet), snippet, wrap });
}
for (const n of ("leq geq neq sim cong propto mid perp ll gg leftarrow Rightarrow Leftarrow Leftrightarrow longrightarrow uparrow downarrow " +
  "nexists vee wedge because supset supseteq subsetneq varnothing bigcup bigcap times div circ oplus otimes ldots cdots partial nabla " +
  "zeta iota kappa nu xi tau upsilon varphi chi psi Gamma Theta Lambda Xi Pi Phi Psi Omega " +
  "sin cos tan ln log exp det arcsin arccos arctan quad qquad langle rangle lfloor rfloor lceil rceil").split(" "))
  COMMANDS.push({ keys: [n], shown: "\\" + n, snippet: "\\" + n, wrap: true });
for (const n of ["overline", "tilde", "vec", "mathcal", "operatorname"])
  COMMANDS.push({ keys: [n], shown: `\\${n}{□}`, snippet: `\\${n}{‸}`, wrap: true });

let typing = false; // our own insertion, not the keyboard
let jump = null;    // blanks still to visit: { field, stops, at, from }
let menuState = null;

function put(f, text, from, to) {
  if (f.value.length - (to - from) + text.length > f.maxLength) return false;
  f.focus();
  f.setSelectionRange(from, to);
  typing = true;
  // execCommand is the only insertion that stays on the browser's undo stack.
  if (!document.execCommand("insertText", false, text)) {
    f.setRangeText(text, from, to, "end");
    f.dispatchEvent(new Event("input", { bubbles: true }));
  }
  typing = false;
  return true;
}

function insert(f, snippet, wrap, from = f.selectionStart, to = f.selectionEnd, typed = false) {
  // What a suggestion replaces is the half-typed command, not a selection to wrap.
  const selected = typed ? "" : f.value.slice(from, to), parts = snippet.split("‸"), stops = [];
  const dollar = wrap && !Latex.lint(f.value).math.some(([a, b]) => from >= a && from <= b) ? "$" : "";
  let text = dollar + parts[0];
  parts.slice(1).forEach((part, i) => {
    if (i === 0 && selected) text += selected;
    else stops.push(from + text.length);
    text += part;
  });
  text += dollar;
  // \to typed against a letter would become a different command.
  if (/\\[a-zA-Z]+$/.test(text) && /^[a-zA-Z]/.test(f.value.slice(to))) text += " ";
  if (!put(f, text, from, to)) return f.focus();
  if (stops.length) {
    jump = { field: f, stops: [...stops, from + text.length], at: 0, from };
    f.setSelectionRange(stops[0], stops[0]);
  }
}

// Keep blanks and auto-closed brackets in place as the text around them changes.
function track(f) {
  const old = f.prev ?? "", now = f.value, caret = f.selectionEnd;
  let tail = 0, head = 0;
  while (tail < Math.min(old.length, now.length - caret) && old[old.length - 1 - tail] === now[now.length - 1 - tail]) tail++;
  while (head < Math.min(old.length, now.length) - tail && old[head] === now[head]) head++;
  const end = old.length - tail, move = q => q >= end ? q + now.length - old.length : Math.min(q, head);
  f.closers = (f.closers || []).map(move);
  if (jump?.field === f) jump.stops = jump.stops.map(move);
  f.prev = now;
}

function pair(f, e) {
  if (typing || e.inputType !== "insertText" || e.data?.length !== 1) return;
  const c = e.data, a = f.selectionStart, b = f.selectionEnd, v = f.value;
  const at = (f.closers || []).indexOf(a);
  if (a === b && at >= 0 && v[a] === c) {
    e.preventDefault();
    // A second $ inside an empty pair means display maths.
    if (c === "$" && v[a - 1] === "$" && v[a - 2] !== "$") {
      if (put(f, "$$", a, a)) { f.setSelectionRange(a + 1, a + 1); f.closers.push(a + 1); }
    } else { f.closers.splice(at, 1); f.setSelectionRange(a + 1, a + 1); }
    return;
  }
  if (!Object.hasOwn(PAIRS, c)) return;
  const escaped = v[a - 1] === "\\";
  if (c === "$" && (escaped || (a === b && /[\p{L}\d$]/u.test(v[a - 1] || "")))) return;
  if (a === b && !/^($|[\s)\]}$.,;:])/.test(v.slice(a, a + 1))) return;
  const close = escaped && c === "{" ? "\\}" : PAIRS[c];
  if (!put(f, c + v.slice(a, b) + close, a, b)) return;
  e.preventDefault();
  f.setSelectionRange(a + 1, b + 1);
  if (a === b) (f.closers ||= []).push(a + close.length);
}

function closeMenu() {
  if (!menuState) return;
  menuState.field.removeAttribute("aria-activedescendant");
  menuState = null;
  ac.hidden = true;
  $("acstatus").textContent = "";
}

function choose(i) {
  const { list } = menuState;
  menuState.index = i = (i + list.length) % list.length;
  [...ac.children].forEach((li, n) => li.setAttribute("aria-selected", String(n === i)));
  ac.children[i].scrollIntoView({ block: "nearest" });
  menuState.field.setAttribute("aria-activedescendant", "ac" + i);
  $("acstatus").textContent = `${list[i].shown}, ${i + 1} of ${list.length}`;
}

function accept(i) {
  const { field, list, from } = menuState, item = list[i];
  closeMenu();
  insert(field, item.snippet, item.wrap, from, field.selectionStart, true);
}

function suggest(f) {
  const m = f.selectionStart === f.selectionEnd && /(?<!\\)\\([a-zA-Z]+)$/.exec(f.value.slice(0, f.selectionStart));
  const list = m ? COMMANDS.filter(c => c.keys.some(k => k.startsWith(m[1]))).slice(0, 8) : [];
  if (!list.length) return closeMenu();
  menuState = { field: f, list, from: m.index, index: 0 };
  ac.replaceChildren(...list.map((c, i) => {
    const li = el("li");
    li.id = "ac" + i;
    li.setAttribute("role", "option");
    li.append(el("span", c.shown), tex("span", envName(c.snippet) ? "" : `$${label(c.snippet)}$`));
    li.onmousedown = e => { e.preventDefault(); accept(i); };
    return li;
  }));
  f.parentElement.append(ac);
  ac.hidden = false;
  const line = f.lines.children[f.value.slice(0, f.selectionStart).split("\n").length - 1];
  ac.style.top = `${Math.min(line.offsetTop + line.offsetHeight - f.scrollTop, f.clientHeight) + 4}px`;
  choose(0);
}

function keys(f, e) {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (menuState) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); return choose(menuState.index + step); }
    if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) { e.preventDefault(); return accept(menuState.index); }
    if (e.key === "Escape") { e.preventDefault(); return closeMenu(); }
    if (/^(ArrowLeft|ArrowRight|Home|End|PageUp|PageDown)$/.test(e.key)) closeMenu();
  }
  if (jump?.field !== f) return;
  if (e.key === "Escape") { e.preventDefault(); jump = null; return; }
  if (e.key !== "Tab") return;
  const next = jump.at + (e.shiftKey ? -1 : 1), caret = f.selectionStart;
  // Outside the snippet, Tab leaves the field as usual.
  if (next < 0 || next >= jump.stops.length || caret < jump.from || caret > jump.stops.at(-1)) { jump = null; return; }
  e.preventDefault();
  f.setSelectionRange(jump.stops[next], jump.stops[next]);
  jump.at = next;
  if (next === jump.stops.length - 1) jump = null;
}

/* line numbers: a copy of the text, invisible, so wrapped lines are measured by the browser */
function gutter(f) {
  const lines = f.value.split("\n");
  f.lines.replaceChildren(...lines.map(l => el("div", l || "\u200b")));
  place(f);
}
function place(f) {
  f.gutter.style.width = `${f.clientWidth}px`;
  f.gutter.style.height = `${f.clientHeight}px`;
  f.lines.style.transform = `translateY(${-f.scrollTop}px)`;
}

for (const f of fields) {
  f.gutter = el("div", "", "gutter");
  f.gutter.setAttribute("aria-hidden", "true");
  f.lines = el("div", "", "lines");
  f.gutter.append(f.lines);
  f.after(f.gutter);
  f.setAttribute("aria-autocomplete", "list");
  f.setAttribute("aria-controls", "ac");
  new ResizeObserver(() => place(f)).observe(f);
  f.addEventListener("scroll", () => { place(f); closeMenu(); });
  f.addEventListener("blur", closeMenu);
  f.addEventListener("click", closeMenu);
  f.addEventListener("beforeinput", e => pair(f, e));
  f.addEventListener("keydown", e => keys(f, e));
  f.addEventListener("input", () => {
    track(f);
    gutter(f);
    if (typing) closeMenu();
    else suggest(f);
  });
}

/* toolbar */
function group(n) {
  const [, wrap, list] = GROUPS[n];
  [...$("groups").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
  $("symbols").replaceChildren(...list.map(snippet => {
    const name = envName(snippet);
    const b = button("", "", () => insert(last, snippet, wrap));
    if (!wrap) b.textContent = name || (snippet.includes("$$") ? "$$ display" : snippet === "$‸$" ? "$ inline" : label(snippet));
    else Latex.render(b, `$${label(snippet)}$`);
    b.setAttribute("aria-label", `Insert ${name || snippet.replace(/‸/g, "").replace(/^\\(?=[a-zA-Z]+$)/, "")}`);
    b.onmousedown = e => e.preventDefault(); // keeps the phone keyboard open
    return b;
  }));
}
$("groups").append(...GROUPS.map(([name], i) => button(name, "", () => group(i))));
group(0);

/* view and preview */
let view = "both";
try { view = sessionStorage.getItem(VIEW) || view; } catch {}
const VIEWS = { write: "Write", both: "Both", preview: "Preview" };
if (!VIEWS[view]) view = "both";

function preview() {
  const box = $("preview"), none = !claim.value.trim() && !proof.value.trim();
  box.hidden = view === "write" || (view === "both" && none);
  if (box.hidden) return;
  box.replaceChildren(...(none ? [el("p", "Nothing to preview yet.", "mute")]
    : [el("h3", "Claim"), tex("div", claim.value), el("h3", "Proof"), tex("div", proof.value)]));
}
function setView(v) {
  view = v;
  try { sessionStorage.setItem(VIEW, v); } catch {}
  [...$("views").children].forEach((b, i) => b.setAttribute("aria-pressed", String(Object.keys(VIEWS)[i] === v)));
  $("write").hidden = v === "preview";
  closeMenu();
  preview();
  fields.forEach(place);
}
const writable = () => { if (view === "preview") setView("both"); };
$("views").append(...Object.entries(VIEWS).map(([v, name]) => button(name, "", () => setView(v))));

// The draft lives for this tab only, like the history.
function restoreText() {
  try {
    const d = JSON.parse(sessionStorage.getItem(TEXT));
    claim.value = String(d?.claim ?? "").slice(0, claim.maxLength);
    proof.value = String(d?.proof ?? "").slice(0, proof.maxLength);
  } catch {}
  setView(view);
}

function count() {
  for (const t of fields) {
    $(t.id + "n").textContent = `${t.value.length} / ${t.maxLength}` +
      (t.value.length >= t.maxLength ? ". Limit reached, check nothing was cut off." : "");
    // Text replaced from outside the keyboard: old positions mean nothing now.
    if (t.value !== t.prev) {
      t.prev = t.value;
      t.closers = [];
      if (jump?.field === t) jump = null;
      gutter(t);
    }
    const warnings = Latex.lint(t.value).warnings.slice(0, 4).map(w => `Line ${w.line}: ${w.text}`).join("\n");
    if ($(t.id + "w").textContent !== warnings) $(t.id + "w").textContent = warnings;
  }
  try {
    if (claim.value || proof.value) sessionStorage.setItem(TEXT, JSON.stringify({ claim: claim.value, proof: proof.value }));
    else sessionStorage.removeItem(TEXT);
  } catch {}
  preview();
}

form.addEventListener("input", () => {
  count();
  current();
  if (busy) return cancel();
  if (shown === null) return;
  $("stale").textContent = JSON.stringify([claim.value, proof.value]) === shown ? ""
    : "You have edited the text. Check again to update this analysis.";
});
$("back").onclick = edit;
form.addEventListener("focusin", e => { if (fields.includes(e.target)) last = e.target; });

document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || panel.open || $("checkview").hidden) return;
  e.preventDefault();
  if (!busy) form.requestSubmit();
});

// Adds the visitor's own key to a request. False, with the dialog open, when it is missing.
function addKey(request) {
  const using = inUse();
  if (!using) return true;
  if (!own?.key) {
    const text = saved() ? "Unlock your saved key, or choose Site default." : `Enter your ${names[using]} key, or choose Site default.`;
    problem(saved() ? "Saved key locked" : "Missing API key", text);
    fill();
    $("keyerror").textContent = text;
    panel.showModal();
    (saved() ? unlock : key).focus();
    return false;
  }
  request.provider = own.provider;
  request.apiKey = own.key;
  if (own.model) request.model = own.model;
  return true;
}

/* ---- photo of notes ---- */
// Shrunk and re-encoded in the browser: a small upload, and no camera or location data leaves the device.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = el("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff"; // see-through PNGs would otherwise turn black
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

const upload = $("upload"), photo = $("photo"), ocr = $("ocr");
upload.onclick = () => photo.click();
photo.onchange = async () => {
  const file = photo.files[0];
  photo.value = ""; // so the same picture can be chosen again
  if (!file) return;
  const request = { mime: "image/jpeg" };
  try { request.image = await shrink(file); }
  catch { ocr.textContent = "That file could not be opened as a picture. Use a JPG or PNG."; return; }
  cancel();
  current();
  if (!addKey(request)) return;
  const before = [claim.value, proof.value];
  upload.disabled = true;
  ocr.textContent = "Reading your notes…";
  try {
    const res = await fetch("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(155000),
    });
    const reply = await res.json().catch(() => null);
    if (!res.ok || typeof reply?.proof !== "string") {
      ocr.textContent = reply?.error || `The photo could not be read (error ${res.status}). Try again.`;
    } else if (!reply.claim.trim() && !reply.proof.trim()) {
      ocr.textContent = "No maths could be read from that photo. Try a sharper, closer one.";
    } else if (claim.value !== before[0] || proof.value !== before[1]) {
      ocr.textContent = "You typed while the photo was being read, so nothing was replaced. Upload it again if you still want it.";
    } else {
      replaceText(reply.claim, reply.proof);
      writable();
      ocr.textContent = "Read from your photo. Compare it with your notes, then press Check proof.";
    }
  } catch {
    ocr.textContent = "Could not reach the checker. Check your connection and try again.";
  }
  upload.disabled = false;
};

form.addEventListener("submit", async e => {
  e.preventDefault();
  cancel();
  current();
  if (!claim.value.trim() || !proof.value.trim()) {
    problem("Missing text", "Enter both a claim and a proof.");
    writable();
    return (claim.value.trim() ? proof : claim).focus();
  }
  const sent = { claim: claim.value, proof: proof.value };
  const request = { ...sent };
  if (!addKey(request)) return;
  const mine = run, ctl = abort = new AbortController();
  timer = setTimeout(() => ctl.abort(), 155000);
  loading();
  reveal();
  let data, error;
  try {
    const res = await fetch("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: ctl.signal,
    });
    const reply = await res.json().catch(() => null);
    if (res.ok && ["sound", "flawed", "unsure"].includes(reply?.verdict)) data = reply;
    else error = reply?.error || `The checker did not answer properly (error ${res.status}). Try again, or open an example.`;
  } catch {
    error = "Could not reach the checker. Check your connection and try again.";
  }
  if (mine !== run) return;
  clearTimeout(timer);
  if (data) {
    show(data);
    record(sent.claim, sent.proof, data);
  } else problem("Not checked", error, true);
  reveal();
});

try {
  const saved = JSON.parse(sessionStorage.getItem(HISTORY));
  if (Array.isArray(saved)) checks = saved.filter(h => h?.result?.verdict);
} catch {}
paintHistory();
restore();
restoreText();
count();
empty();
fromHash();

if (window.EXAMPLES) {
  examples = window.EXAMPLES;
  paintLibrary();
  if (shown === null && !busy && !result.classList.contains("error")) empty();
}
});
