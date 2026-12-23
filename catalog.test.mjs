import { test } from "node:test";
import assert from "node:assert/strict";
import { compile, verify } from "./sync.mjs";

const entry = {
  id: "new",
  limit: { context: 123456, output: 2048 },
  modalities: { input: ["image", "text"], output: ["text"] },
  reasoning: true,
  reasoning_options: [{ type: "effort", values: ["low", "high"] }],
};
test("限定服务商与精确型号，保留两档，不猜测未声明的值", () => {
  const result = compile(
    {
      openai: { models: { new: entry } },
      google: {
        models: {
          new: { ...entry, limit: { input: 8192 }, reasoning_options: [] },
        },
      },
    },
    {},
  );
  assert.deepEqual(result.openai.new.levels, ["low", "high"]);
  assert.equal(result.openai.new.context, 123456);
  assert.equal(result.openai.new.abilities.vision, true);
  assert.equal(result.google.new.levels, undefined);
  assert.equal(result.google.new.context, undefined);
  assert.equal(result.google.new.abilities.functionCall, undefined);
});
test("跳过非法键、重复强度、非对话模型和不完整响应", () => {
  const result = compile(
    {
      openai: {
        models: {
          constructor: entry,
          dup: {
            ...entry,
            id: "dup",
            reasoning_options: [{ type: "effort", values: ["low", "low"] }],
          },
          image: { ...entry, id: "image", type: "image" },
        },
      },
    },
    {},
  );
  assert.deepEqual(Object.keys(result.openai), ["dup"]);
  assert.equal(result.openai.dup.levels, undefined);
  assert.throws(() => verify(result));
});

test("供应商独立的模型 ID、音频输入和有来源的补充记录", () => {
  const id = "@cf/vendor/card";
  const result = compile({
    "cloudflare-workers-ai": { models: {
      [id]: { ...entry, id, modalities: { input: ["text", "audio"], output: ["text"] } },
    } },
    "tencent-tokenhub": { models: { new: entry } },
    upstage: { models: { new: entry } },
  }, {});
  assert.equal(result.cloudflare[id].abilities.audio, true);
  assert.equal(result.cloudflare[id].abilities.vision, false);
  assert.equal(result.hunyuan.new.context, 123456);
  assert.equal(result.upstage.new.context, 123456);
  assert.equal(result.moonshot["kimi-k3.2-flash"].source, "official");
  assert.equal(result.moonshot["kimi-k3.2-flash"].levels.length, 5);
  assert.equal(result.upstage["kimi-k3.2-flash"], undefined);
});
