// node eval/check.test.js — provider chain and input handling, no network.
const assert = require("node:assert");
const handler = require("../api/check.js");

console.error = () => {};
for (const k of ["GEMINI_API_KEY", "OPENROUTER_API_KEY", "ANTHROPIC_API_KEY"]) delete process.env[k];
process.env.OPENROUTER_MODELS = "a:free,b:free";

const post = async (body, method = "POST") => {
  const out = {};
  await handler({ method, body }, { status(s) { out.s = s; return this; }, json(j) { out.j = j; } });
  return out;
};
const good = JSON.stringify({ verdict: "flawed", steps: ["a", "b"], step: 2, mistake: "converse error", hint: "h", revise: "r" });
const ok = (j) => ({ ok: true, json: async () => j });
const err = (status, text = "") => ({ ok: false, status, text: async () => text });
const replies = {
  gemini: (t) => ok({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: t }] }] }),
  openrouter: (t) => ok({ choices: [{ finish_reason: "stop", message: { content: t } }] }),
  claude: (t) => ok({ stop_reason: "end_turn", content: [{ type: "text", text: t }] }),
};
const which = (url) => (url.includes("google") ? "gemini" : url.includes("openrouter") ? "openrouter" : "claude");
let calls;
const serve = (byProvider) => {
  calls = [];
  global.fetch = async (url, init) => {
    const name = which(url);
    calls.push({ name, headers: init.headers, body: JSON.parse(init.body) });
    return byProvider[name](name);
  };
};
const input = { claim: "c", proof: "p" };

(async () => {
  assert.equal((await post(undefined, "GET")).s, 405);
  assert.equal((await post({})).s, 400);
  assert.equal((await post({ claim: "c", proof: "p".repeat(4001) })).s, 413);
  assert.equal((await post(input)).s, 503);
  assert.equal((await post({ ...input, model: "x" })).s, 400);
  assert.equal((await post({ ...input, apiKey: "userkey123", provider: "__proto__" })).s, 400);

  Object.assign(process.env, { GEMINI_API_KEY: "server-g", OPENROUTER_API_KEY: "server-o", ANTHROPIC_API_KEY: "server-c" });

  serve({ gemini: (n) => replies[n](good) });
  let r = await post(input);
  assert.deepEqual([r.s, r.j.provider, r.j.step], [200, "gemini", 2]);

  // Gemini out of quota, first free model talks nonsense, second answers.
  let n = 0;
  serve({ gemini: () => err(429), openrouter: () => replies.openrouter(n++ ? "```json\n" + good + "\n```" : "Sure! Looks fine.") });
  r = await post(input);
  assert.deepEqual([r.j.provider, r.j.model], ["openrouter", "b:free"]);

  // A step number past the end is rejected, so Claude gets it.
  const bad = good.replace('"step":2', '"step":9');
  serve({ gemini: () => replies.gemini(bad), openrouter: () => replies.openrouter(bad), claude: () => replies.claude(good) });
  r = await post(input);
  assert.equal(r.j.provider, "claude");

  // A visitor's key is the only key used, and a rejected one never falls back to ours.
  serve({ openrouter: () => err(401) });
  r = await post({ ...input, apiKey: "userkey123", provider: "openrouter" });
  assert.equal(r.s, 401);
  assert.deepEqual(calls.map((c) => c.headers.authorization), ["Bearer userkey123"]);

  // Every server provider failing does not leak details.
  serve({ gemini: () => err(400, "API key not valid"), openrouter: () => err(401), claude: () => err(401, "secret detail") });
  r = await post(input);
  assert.equal(r.s, 503);
  assert.ok(!r.j.error.includes("secret"));

  // A photo goes to the provider as an image, under the same key rules.
  const read = JSON.stringify({ claim: "c", proof: "$x$" });
  const photo = { image: "aGk=", mime: "image/jpeg" };
  assert.equal((await post({ ...photo, mime: "text/html" })).s, 400);
  assert.equal((await post({ image: "<script>", mime: "image/png" })).s, 400);
  assert.equal((await post({ ...photo, image: "a".repeat(3_000_001) })).s, 413);

  serve({ gemini: () => replies.gemini(read) });
  r = await post(photo);
  assert.deepEqual([r.s, r.j.claim, r.j.proof, r.j.provider], [200, "c", "$x$", "gemini"]);
  assert.deepEqual(calls[0].body.input[1], { type: "image", data: "aGk=", mime_type: "image/jpeg" });

  serve({ claude: () => replies.claude(read) });
  r = await post({ ...photo, apiKey: "userkey123", provider: "claude" });
  assert.equal(calls[0].body.messages[0].content[0].source.data, "aGk=");
  assert.deepEqual(calls.map((c) => c.headers["x-api-key"]), ["userkey123"]);

  const { pickFreeModels } = require("../lib/providers.js");
  const free = (id, input) => ({ id, pricing: { prompt: "0", completion: "0" }, supported_parameters: ["response_format"],
    architecture: { input_modalities: input, output_modalities: ["text"] } });
  assert.deepEqual(pickFreeModels([free("a", ["text"]), free("b", ["text", "image"])], true), ["b"]);

  process.stdout.write("all passed\n");
})().catch((e) => {
  process.stdout.write(`${e.stack}\n`);
  process.exit(1);
});
