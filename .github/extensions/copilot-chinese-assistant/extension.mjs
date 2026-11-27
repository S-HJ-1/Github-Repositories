import { createServer } from "node:http";
import { createCanvas, joinSession } from "@microsoft/copilot-sdk/extension";
import { buildPrompt } from "./prompt.mjs";

const servers = new Map();
const promptInputSchema = {
    type: "object",
    properties: {
        request: { type: "string", minLength: 1 },
        context: { type: "string" },
        constraints: { type: "string" },
        output: { type: "string" },
        style: { type: "string", enum: ["professional", "concise", "detailed"] },
    },
    required: ["request"],
    additionalProperties: false,
};

const page = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>Copilot 中文助手</title>
  <style>
    :root {
      color-scheme: light dark;
      --status-bar-color: var(--background-color-default, #ffffff);
      font: var(--text-body-medium, 14px)/1.5 var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      color: var(--text-color-default, #1f2328);
      background: var(--background-color-default, #ffffff);
    }
    main { max-width: 760px; margin: 0 auto; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    .intro, .hint { color: var(--text-color-muted, #656d76); }
    .intro { margin: 0 0 20px; }
    .field { display: grid; gap: 6px; margin: 14px 0; }
    label { font-weight: 600; }
    select, textarea, button {
      border: 1px solid var(--border-color-default, #d1d9e0);
      border-radius: 6px;
      color: inherit;
      background: var(--background-color-default, #ffffff);
      font: inherit;
    }
    select, textarea { width: 100%; padding: 9px 10px; }
    textarea { min-height: 76px; resize: vertical; }
    #request { min-height: 94px; }
    #result { min-height: 190px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0; }
    button { padding: 8px 13px; cursor: pointer; }
    button.primary { color: #fff; background: #0969da; border-color: #0969da; }
    button:focus-visible, select:focus-visible, textarea:focus-visible {
      outline: 2px solid var(--color-focus-outline, #0969da);
      outline-offset: 2px;
    }
    #status { min-height: 1.5em; color: var(--text-color-muted, #656d76); }
    .notice { border-top: 1px solid var(--border-color-default, #d1d9e0); padding-top: 12px; }
  </style>
</head>
<body>
  <main>
    <h1>Copilot 中文助手</h1>
    <p class="intro">把想法整理成清晰、可直接复制到 Copilot 对话中的提示词。</p>
    <div class="field">
      <label for="preset">任务模板</label>
      <select id="preset">
        <option value="">选择一个模板（可选）</option>
        <option value="explain">解释代码</option>
        <option value="debug">排查问题</option>
        <option value="review">审查代码</option>
        <option value="tests">编写测试</option>
      </select>
    </div>
    <div class="field">
      <label for="request">我希望 Copilot 做什么 <span aria-hidden="true">*</span></label>
      <textarea id="request" placeholder="例如：帮我找出购物车总价计算错误的原因，并修复它"></textarea>
    </div>
    <div class="field">
      <label for="context">背景信息（可选）</label>
      <textarea id="context" placeholder="相关文件、现状、错误信息或已尝试的方法"></textarea>
    </div>
    <div class="field">
      <label for="constraints">约束或偏好（可选）</label>
      <textarea id="constraints" placeholder="例如：保持现有 API，不新增依赖"></textarea>
    </div>
    <div class="field">
      <label for="output">期望交付（可选）</label>
      <textarea id="output" placeholder="例如：先解释原因，再给出最小代码改动"></textarea>
    </div>
    <div class="field">
      <label for="style">表达风格</label>
      <select id="style">
        <option value="professional">清晰专业</option>
        <option value="concise">简洁直接</option>
        <option value="detailed">详细解释</option>
      </select>
    </div>
    <div class="actions">
      <button class="primary" id="compose" type="button">生成提示词</button>
      <button id="copy" type="button">复制结果</button>
      <button id="clear" type="button">清空</button>
    </div>
    <div class="field">
      <label for="result">生成结果</label>
      <textarea id="result" readonly placeholder="生成的中文提示词会显示在这里"></textarea>
    </div>
    <p id="status" role="status" aria-live="polite"></p>
    <p class="hint notice">这是独立的 Canvas 助手面板，不会修改 Copilot 桌面应用的原生菜单或按钮。生成的内容由你决定是否复制并发送。</p>
  </main>
  <script>
    const fields = ["request", "context", "constraints", "output", "style"];
    const presets = {
      explain: { request: "请解释这段代码的作用和关键实现。", output: "按整体流程、关键逻辑和需要注意的边界情况说明。" },
      debug: { request: "请帮我定位并修复这个问题。", output: "先说明根因，再提出最小修复，并列出验证方式。" },
      review: { request: "请审查相关代码，找出可能的问题。", output: "优先列出有依据的缺陷，按严重程度排序并引用位置。" },
      tests: { request: "请为相关行为补充或完善测试。", output: "覆盖正常路径、边界情况和失败场景，遵循项目现有测试约定。" }
    };
    const byId = (id) => document.getElementById(id);
    byId("preset").addEventListener("change", (event) => {
      const preset = presets[event.target.value];
      if (!preset) return;
      for (const [key, value] of Object.entries(preset)) {
        if (!byId(key).value.trim()) byId(key).value = value;
      }
      byId("request").focus();
    });
    byId("compose").addEventListener("click", async () => {
      const status = byId("status");
      status.textContent = "";
      try {
        const values = Object.fromEntries(fields.map((key) => [key, byId(key).value]));
        const response = await fetch("/compose", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "生成失败");
        byId("result").value = data.prompt;
        status.textContent = "提示词已生成。";
      } catch (error) {
        status.textContent = error.message || "生成失败，请重试。";
      }
    });
    byId("copy").addEventListener("click", async () => {
      const result = byId("result");
      const status = byId("status");
      if (!result.value) {
        status.textContent = "请先生成提示词。";
        return;
      }
      try {
        await navigator.clipboard.writeText(result.value);
      } catch {
        result.focus();
        result.select();
        if (!document.execCommand("copy")) {
          status.textContent = "自动复制不可用，请手动复制选中的文本。";
          return;
        }
      }
      status.textContent = "已复制到剪贴板。";
    });
    byId("clear").addEventListener("click", () => {
      for (const key of fields) byId(key).value = key === "style" ? "professional" : "";
      byId("preset").value = "";
      byId("result").value = "";
      byId("status").textContent = "";
      byId("request").focus();
    });
  </script>
</body>
</html>`;

async function readJson(request) {
    let body = "";
    for await (const chunk of request) {
        body += chunk;
        if (Buffer.byteLength(body) > 65536) {
            throw new Error("请求内容过大。");
        }
    }
    return JSON.parse(body);
}

function sendJson(response, status, value) {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    response.end(JSON.stringify(value));
}

async function startServer() {
    const server = createServer(async (request, response) => {
        if (request.method === "GET" && request.url === "/") {
            response.writeHead(200, {
                "Content-Type": "text/html; charset=utf-8",
                "Cache-Control": "no-store",
            });
            response.end(page);
            return;
        }
        if (request.method === "POST" && request.url === "/compose") {
            try {
                const input = await readJson(request);
                const prompt = buildPrompt(input);
                sendJson(response, 200, { prompt });
            } catch (error) {
                sendJson(response, 400, { error: error.message || "无效的请求。" });
            }
            return;
        }
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Not found");
    });
    await new Promise((resolve, reject) => {
        const onError = (error) => {
            server.off("listening", onListening);
            reject(error);
        };
        const onListening = () => {
            server.off("error", onError);
            resolve();
        };
        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(0, "127.0.0.1");
    });
    return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

const canvas = createCanvas({
    id: "chinese-assistant",
    displayName: "Copilot 中文助手",
    description: "用中文整理代码解释、调试、审查和测试需求，并生成可复制到 Copilot 对话中的提示词。",
    actions: [
        {
            name: "compose_prompt",
            description: "根据用户需求和上下文生成结构清晰的中文 Copilot 提示词。",
            inputSchema: promptInputSchema,
            handler: async ({ input }) => ({ prompt: buildPrompt(input) }),
        },
    ],
    open: async ({ instanceId }) => {
        let entry = servers.get(instanceId);
        if (!entry) {
            entry = await startServer();
            servers.set(instanceId, entry);
        }
        return { title: "Copilot 中文助手", url: entry.url };
    },
    onClose: async ({ instanceId }) => {
        const entry = servers.get(instanceId);
        if (!entry) return;
        servers.delete(instanceId);
        await new Promise((resolve, reject) => {
            entry.server.close((error) => error ? reject(error) : resolve());
        });
    },
});

await joinSession({ canvases: { definitions: [canvas] } });
