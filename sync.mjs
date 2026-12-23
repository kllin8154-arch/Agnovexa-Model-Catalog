import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

// 账号、地域与转发渠道有独立命名空间。未列出的服务依赖其目录声明。
const routes = {
  ai302: "302ai",
  aihubmix: "aihubmix",
  anthropic: "anthropic",
  azure: "azure",
  bailiancodingplan: "alibaba-coding-plan-cn",
  bedrock: "amazon-bedrock",
  cerebras: "cerebras",
  cloudflare: "cloudflare-workers-ai",
  cohere: "cohere",
  deepseek: "deepseek",
  fireworksai: "fireworks-ai",
  githubcopilot: "github-copilot",
  glmcodingplan: "zhipuai-coding-plan",
  google: "google",
  groq: "groq",
  huggingface: "huggingface",
  hunyuan: "tencent-tokenhub",
  kimicodingplan: "kimi-code-plan-cn",
  longcat: "longcat",
  minimax: "minimax-cn",
  minimaxcodingplan: "minimax-cn-coding-plan",
  mistral: "mistral",
  modelscope: "modelscope",
  moonshot: "moonshotai-cn",
  nebius: "nebius",
  novita: "novita-ai",
  nvidia: "nvidia",
  ollamacloud: "ollama-cloud",
  openai: "openai",
  opencodecodingplan: "opencode-go",
  opencodezen: "opencode",
  openrouter: "openrouter",
  perplexity: "perplexity",
  qiniu: "qiniu-ai",
  qwen: "alibaba-cn",
  sambanova: "sambanova",
  sensenova: "sensenova",
  siliconcloud: "siliconflow-cn",
  stepfun: "stepfun",
  togetherai: "togetherai",
  upstage: "upstage",
  vercelaigateway: "vercel",
  vertexai: "google-vertex",
  volcengine: "volcengine",
  volcenginecodingplan: "volcengine-coding-plan",
  xai: "xai",
  xiaomimimo: "xiaomi",
  zenmux: "zenmux",
  zhipu: "zhipuai",
};
const other = {
  ai21: "ai21",
  azure_ai: "azureai",
  streamlake: "streamlake",
  v0: "v0",
  replicate: "replicate",
  tencent: "tencentcloud",
  github_copilot: "githubcopilot",
  fireworks_ai: "fireworksai",
  nvidia_nim: "nvidia",
  together_ai: "togetherai",
  vercel_ai_gateway: "vercelaigateway",
  gemini: "google",
  dashscope: "qwen",
  bigmodel: "zhipu",
};
const source = "https://models.dev/api.json";
const secondary =
  "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";
const valid = (id) =>
  typeof id === "string" &&
  /^(?:@cf\/)?[A-Za-z0-9][\w./:@+~-]{0,239}$/.test(id) &&
  !["prototype", "constructor"].includes(id);
const flag = (v) => (typeof v === "boolean" ? v : undefined);
const tokens = (v) =>
  Number.isSafeInteger(v) && v > 0 && v <= 100000000 ? v : undefined;
const subset = (o) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
function has(modes, mode) {
  if (
    Array.isArray(modes) &&
    modes.length &&
    modes.every((m) => typeof m === "string")
  )
    return modes.includes(mode);
}

export function compile(dev, lite) {
  const result = {};
  for (const [provider, key] of Object.entries(routes)) {
    const rows = Object.create(null);
    for (const [id, m] of Object.entries(dev[key]?.models ?? {})) {
      if (
        !valid(id) ||
        id !== m?.id ||
        (m.type && m.type !== "chat") ||
        has(m.modalities?.output, "text") === false
      )
        continue;
      const opts = Array.isArray(m.reasoning_options)
        ? m.reasoning_options
        : [];
      const levels = opts.find((o) => o?.type === "effort")?.values;
      const abilities = subset({
        audio: has(m.modalities?.input, "audio"),
        vision: has(m.modalities?.input, "image"),
        video: has(m.modalities?.input, "video"),
        functionCall: flag(m.tool_call),
        reasoning: flag(m.reasoning),
        imageOutput: has(m.modalities?.output, "image"),
        structuredOutput: flag(m.structured_output),
      });
      // 档位和开关是两个不同的声明。只有明确枚举的值才能下发。
      const effort =
        m.reasoning === true &&
        Array.isArray(levels) &&
        levels.length >= 2 &&
        levels.length <= 8 &&
        levels.every(
          (v) => typeof v === "string" && /^[a-z_]{1,24}$/.test(v),
        ) &&
        new Set(levels).size === levels.length;
      const context = tokens(m.limit?.context);
      if (!context && !Object.keys(abilities).length) continue;
      rows[id] = subset({
        source: "models.dev",
        updated: /^\d{4}-\d{2}-\d{2}$/.test(m.last_updated)
          ? m.last_updated
          : undefined,
        context,
        output: tokens(m.limit?.output),
        abilities,
        levels: effort ? levels : undefined,
        toggle:
          opts.some((o) => o?.type === "toggle") && m.reasoning === true
            ? true
            : undefined,
      });
    }
    if (Object.keys(rows).length) result[provider] = rows;
  }
  for (const [raw, m] of Object.entries(lite)) {
    if (m?.mode !== "chat") continue;
    const key = m.litellm_provider;
    const p = Object.hasOwn(other, key)
      ? other[key]
      : Object.hasOwn(routes, key) && routes[key] === key
        ? key
        : null;
    if (!p) continue;
    const id = raw.startsWith(key + "/") ? raw.slice(key.length + 1) : raw;
    if (!valid(id) || result[p]?.[id]) continue;
    const abilities = subset({
      audio: flag(m.supports_audio_input),
      vision: flag(m.supports_vision),
      functionCall: flag(m.supports_function_calling),
      reasoning: flag(m.supports_reasoning),
      video: flag(m.supports_video_input),
    });
    // 最大输入量不能代替上下文总量。
    if (Object.keys(abilities).length)
      (result[p] ??= Object.create(null))[id] = subset({
        source: "LiteLLM",
        abilities,
        output: tokens(m.max_output_tokens),
      });
  }
  // 官方已公布规格但并非所有账号开放。仅在聚合源缺项时补充，不向账号添加模型。
  // https://platform.kimi.com/docs/guide/kimi-k3-2-flash-quickstart
  // https://platform.kimi.com/docs/pricing/chat
  (result.moonshot ??= Object.create(null))["kimi-k3.2-flash"] ??= {
    source: "official",
    context: 1048576,
    output: 1048576,
    abilities: { vision: true, functionCall: true, reasoning: true },
    levels: ["low", "medium", "high", "xhigh", "max"],
  };
  return Object.fromEntries(
    Object.entries(result)
      .sort(([a], [b]) => a.localeCompare(b, "en"))
      .map(([key, rows]) => [
        key,
        Object.fromEntries(
          Object.keys(rows)
            .sort()
            .map((id) => [id, rows[id]]),
        ),
      ]),
  );
}
export function verify(providers, previous = {}) {
  for (const key of [
    "openai",
    "deepseek",
    "anthropic",
    "google",
    "xai",
    "qwen",
    "openrouter",
  ])
    assert(Object.keys(providers[key] ?? {}).length, "缺少主要服务 " + key);
  const count = (m) =>
    Object.values(m).reduce((n, v) => n + Object.keys(v).length, 0);
  assert(
    Object.keys(providers).length >= 35 && count(providers) >= 700,
    "模型源不完整",
  );
  for (const [id, models] of Object.entries(previous))
    assert(
      Object.keys(providers[id] ?? {}).length >=
        Object.keys(models).length * 0.65,
      "目录数量骤减 " + id,
    );
  console.log(
    "服务商",
    Object.keys(providers).length,
    "模型",
    count(providers),
  );
}
async function get(url) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  assert(response.ok, "上游状态异常 " + response.status);
  const body = await response.text();
  assert(body.length < 30000000, "目录过大");
  return JSON.parse(body);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const prev = await readFile("catalog.json", "utf8")
    .then(JSON.parse)
    .catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
  const providers = compile(
    ...(await Promise.all([get(source), get(secondary)])),
  );
  verify(providers, prev?.providers);
  if (JSON.stringify(prev?.providers) !== JSON.stringify(providers)) {
    const body =
      JSON.stringify({
        schema: 1,
        publishedAt: new Date().toISOString(),
        providers,
      }) + "\n";
    assert(Buffer.byteLength(body) < 6000000, "超过客户端上限");
    await writeFile("catalog.json", body);
  }
}
