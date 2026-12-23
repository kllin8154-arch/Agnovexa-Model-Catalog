# Agnovexa Model Catalog

[模型元数据](./catalog.json)按服务商和原始模型 ID 查询，每三小时检查一次。内容有变化时才发布新清单。账号是否可用以对应服务商的实际响应为准。

## 来源

- [Models.dev](https://github.com/anomalyco/models.dev) 提供上下文、输出限制、输入输出模态、工具、推理选项等。保留上游更新日期和[许可声明](./LICENSE.models.dev)。
- [LiteLLM](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 补充缺失型号的明确能力声明及输出上限，保留[许可声明](./LICENSE.LiteLLM)。
- 对聚合源尚缺的型号，根据[厂商规格](https://platform.kimi.com/docs/guide/kimi-k3-2-flash-quickstart)和[窗口说明](https://platform.kimi.com/docs/pricing/chat)补录 Kimi K3.2 Flash。账号实际返回该 ID 后才适用。上游补齐该型号时，自动退出补录。

## 数据约定

`schema` 为格式版本，`publishedAt` 是清单发布时间。`providers[服务商][模型 ID]` 中的 `context` 表示总窗口，`output` 是最大输出，`abilities` 为能力声明，`levels` 为上游明确列出的推理档位，`toggle` 表示支持开关。缺失字段表示未知。客户端结合原厂接口声明、手动校正及支持的协议决定可用控件。

清单只收录公开规格，聚合资料可能滞后。源数据缺失或数量异常下降时保留上次发布。可通过 Git 记录查看差异或还原版本。使用 Node.js 22 或更高版本运行 `node --test catalog.test.mjs` 和 `node sync.mjs`。
