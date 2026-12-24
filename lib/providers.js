// One adapter per provider: (key, model, system, user, schema, signal, image?) -> reply text.
// image is {mime, data} with data in base64.
// Order here is the fallback order.

class ProviderError extends Error {
  constructor(kind, detail) {
    super(detail);
    this.kind = kind; // "key" | "model" | "busy" | "reply" | "down"
  }
}

async function request(url, init) {
  const res = await fetch(url, init).catch((e) => {
    throw new ProviderError("down", e.name);
  });
  if (res.ok) return res.json();
  const body = (await res.text()).slice(0, 500);
  const kind =
    res.status === 401 || res.status === 403 || /api.?key/i.test(body) ? "key"
    : res.status === 404 ? "model"
    : res.status === 402 || res.status === 429 || res.status === 529 ? "busy"
    : "down";
  throw new ProviderError(kind, `${res.status} ${body}`);
}

const post = (headers, body, signal) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
  signal,
});

async function gemini(key, model, system, user, schema, signal, image) {
  const data = await request(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    post({ "x-goog-api-key": key }, {
      model,
      system_instruction: system,
      input: image ? [{ type: "text", text: user }, { type: "image", data: image.data, mime_type: image.mime }] : user,
      store: false,
      response_format: { type: "text", mime_type: "application/json", schema },
    }, signal),
  );
  if (data.status !== "completed") throw new ProviderError("reply", `status ${data.status}`);
  return data.steps?.filter((s) => s.type === "model_output")
    .flatMap((s) => s.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
}

async function openrouter(key, model, system, user, schema, signal, image) {
  const content = image
    ? [{ type: "text", text: user }, { type: "image_url", image_url: { url: `data:${image.mime};base64,${image.data}` } }]
    : user;
  const data = await request(
    "https://openrouter.ai/api/v1/chat/completions",
    post({ authorization: `Bearer ${key}` }, {
      model,
      max_tokens: 8000,
      messages: [{ role: "system", content: system }, { role: "user", content }],
      response_format: { type: "json_schema", json_schema: { name: "verdict", strict: true, schema } },
    }, signal),
  );
  const choice = data.choices?.[0];
  if (!choice || choice.finish_reason === "length") throw new ProviderError("reply", "no complete choice");
  return choice.message?.content;
}

async function claude(key, model, system, user, schema, signal, image) {
  const content = image
    ? [{ type: "image", source: { type: "base64", media_type: image.mime, data: image.data } }, { type: "text", text: user }]
    : user;
  // Server-side refusal fallbacks only exist on the newer models.
  const fallbacks = /^claude-(opus-5|sonnet-5-[56]|fable)/.test(model);
  const data = await request(
    "https://api.anthropic.com/v1/messages",
    post(
      {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        ...(fallbacks && { "anthropic-beta": "server-side-fallback-2026-07-01" }),
      },
      {
        model,
        max_tokens: 8000,
        ...(fallbacks && { fallbacks: "default" }),
        system,
        output_config: { effort: "medium", format: { type: "json_schema", schema } },
        messages: [{ role: "user", content }],
      },
      signal,
    ),
  );
  if (data.stop_reason !== "end_turn") throw new ProviderError("reply", `stop ${data.stop_reason}`);
  return data.content?.find((b) => b.type === "text")?.text;
}

// Free OpenRouter catalogue, minus anything that is not a general reasoning chat model.
const NOT_A_TUTOR = /guard|safety|classif|moderat|embed|rerank|toolcall|translat|ocr|lyria|openrouter\/|^~/i;
const PREFERRED = ["nvidia/nemotron-3.5-super", "z-ai/glm", "prime-intellect/intellect", "nvidia/nemotron-3-ultra", "google/gemma-4-31b"];

function pickFreeModels(catalogue, image) {
  const rank = (id) => (PREFERRED.findIndex((p) => id.startsWith(p)) + 1 || PREFERRED.length + 1);
  return catalogue
    .filter((m) => {
      const out = m.architecture?.output_modalities || [];
      const params = m.supported_parameters || [];
      const size = /-(\d+(?:\.\d+)?)b\b/i.exec(m.id);
      return (
        m.pricing?.prompt === "0" && m.pricing?.completion === "0" &&
        out.length === 1 && out[0] === "text" &&
        (params.includes("structured_outputs") || params.includes("response_format")) &&
        !NOT_A_TUTOR.test(m.id) &&
        (!image || m.architecture?.input_modalities?.includes("image")) &&
        !(size && Number(size[1]) < 20) // too small to judge a proof
      );
    })
    .map((m) => m.id)
    .sort((a, b) => rank(a) - rank(b));
}

let cached = { at: 0, data: [] };
async function freeModels(signal, image) {
  // OPENROUTER_MODELS names text models, so photos always use the catalogue.
  if (!image && process.env.OPENROUTER_MODELS)
    return process.env.OPENROUTER_MODELS.split(",").map((s) => s.trim()).filter(Boolean);
  if (Date.now() - cached.at > 3600_000) {
    const { data } = await request("https://openrouter.ai/api/v1/models", { signal });
    cached = { at: Date.now(), data };
  }
  return pickFreeModels(cached.data, image).slice(0, 3);
}

const PROVIDERS = {
  gemini: { call: gemini, env: "GEMINI_API_KEY", // Flash-Lite first: fast, and scored on eval/cases.json. helium backs it up; its free quota runs out after a few checks.
  models: async () => [...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-helium"])] },
  openrouter: { call: openrouter, env: "OPENROUTER_API_KEY", models: freeModels },
  claude: { call: claude, env: "ANTHROPIC_API_KEY", models: async () => [process.env.CLAUDE_MODEL || "claude-opus-5-6"] },
};

module.exports = { PROVIDERS, ProviderError, pickFreeModels };
