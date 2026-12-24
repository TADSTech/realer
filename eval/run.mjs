// node eval/run.mjs [--provider gemini|openrouter|claude] [--url https://site] [--split tune|holdout] | --selftest
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import assert from "node:assert";

// results: cases plus either {out} or {error}. An error is never a pass.
function score(results) {
  const flawed = results.filter((r) => r.verdict === "flawed");
  const sound = results.filter((r) => r.verdict === "sound");
  const answered = sound.filter((r) => !r.error);
  const caught = flawed.filter((r) => r.out?.verdict === "flawed");
  const flagged = answered.filter((r) => r.out.verdict === "flawed");
  return {
    caught: [caught.length, flawed.length],
    mistake: [caught.filter((r) => r.out.mistake === r.mistake).length, flawed.length],
    flagged: [flagged.length, answered.length],
    step: [caught.filter((r) => r.out.step === r.step).length, flawed.length],
    missed: [...flawed.filter((r) => !r.error && !caught.includes(r)), ...flagged],
    errors: results.filter((r) => r.error),
  };
}

function selftest() {
  const f = { verdict: "flawed", step: 2, mistake: "converse error" };
  const s = { verdict: "sound", step: null, mistake: null };
  const r = score([
    { ...f, out: f },
    { ...f, out: { verdict: "flawed", step: 3, mistake: "false claim" } },
    { ...f, out: { verdict: "unsure", step: null, mistake: null } },
    { ...f, error: "x" },
    { ...s, out: s },
    { ...s, out: f },
    { ...s, error: "x" },
  ]);
  assert.deepStrictEqual([r.caught, r.mistake, r.flagged, r.step], [[2, 4], [1, 4], [1, 2], [1, 4]]);
  assert.equal(r.missed.length, 2);
  assert.equal(r.errors.length, 2);
  console.log("selftest ok");
}

const { values: args } = parseArgs({
  options: { url: { type: "string" }, split: { type: "string" }, selftest: { type: "boolean" }, provider: { type: "string" } },
});
const die = (message) => {
  console.error(message);
  process.exit(1);
};

if (args.selftest) {
  selftest();
} else {
  if (args.split && !["tune", "holdout"].includes(args.split)) die("--split must be tune or holdout.");
  const keys = { gemini: "GEMINI_API_KEY", openrouter: "OPENROUTER_API_KEY", claude: "ANTHROPIC_API_KEY" };
  if (args.provider && !keys[args.provider]) die("--provider must be gemini, openrouter or claude.");
  const needed = args.provider ? [keys[args.provider]] : Object.values(keys);
  if (!args.url && !needed.some((k) => process.env[k]))
    die(`Set ${needed.join(" or ")}, or pass --url https://your-site to test a deployment.`);

  let check;
  if (args.url) {
    const endpoint = args.url.replace(/\/+$/, "") + "/api/check";
    check = async (claim, proof) => {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ claim, proof, provider: args.provider }),
        signal: AbortSignal.timeout(150000),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.verdict) throw new Error(`HTTP ${res.status} ${body.error || ""}`);
      return body;
    };
  } else {
    const local = (await import("../api/check.js")).default.check;
    check = (claim, proof) => local(claim, proof, { provider: args.provider });
  }

  const all = JSON.parse(readFileSync(new URL("cases.json", import.meta.url), "utf8"));
  const queue = all.filter((c) => !args.split || c.split === args.split);
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (next < queue.length) {
        const c = queue[next++];
        try {
          results.push({ ...c, out: await check(c.claim, c.proof) });
        } catch (e) {
          results.push({ ...c, error: e.message });
        }
        process.stderr.write(`\r${results.length}/${queue.length}`);
      }
    }),
  );
  process.stderr.write("\n");

  const by = {};
  for (const r of results) if (r.out?.provider) by[`${r.out.provider} ${r.out.model}`] = (by[`${r.out.provider} ${r.out.model}`] || 0) + 1;
  console.log("Answered by:", by);

  for (const split of args.split ? [args.split] : ["tune", "holdout"]) {
    const r = score(results.filter((x) => x.split === split));
    console.log(`\n== ${split} ==`);
    console.log(`Flawed proofs caught:          ${r.caught.join("/")}`);
    console.log(`Mistake type correct:          ${r.mistake.join("/")}`);
    console.log(`Correct proofs wrongly flagged: ${r.flagged.join("/")}`);
    console.log(`Step correct (extra):          ${r.step.join("/")}`);
    for (const m of r.missed)
      console.log(`  missed ${m.id}: expected ${m.verdict}, got ${m.out.verdict}${m.out.step ? ` at step ${m.out.step}` : ""}`);
    for (const x of results.filter((x) => x.split === split && x.verdict === "flawed" && x.out?.verdict === "flawed" && x.out.mistake !== x.mistake))
      console.log(`  type ${x.id}: expected ${x.mistake}, got ${x.out.mistake}`);
    console.log(`Errors: ${r.errors.length}`);
    for (const e of r.errors) console.log(`  error ${e.id}: ${e.error}`);
  }
  if (results.some((r) => r.error)) process.exitCode = 1;
}
