import test from "node:test";
import assert from "node:assert/strict";
import { buildPrompt } from "./prompt.mjs";

test("builds a Chinese prompt with trimmed optional sections", () => {
    assert.equal(
        buildPrompt({
            request: "  修复错误  ",
            context: "  文件是 cart.ts  ",
            constraints: "",
            output: "  补充回归测试  ",
            style: "concise",
        }),
        "## 任务\n修复错误\n\n## 背景\n文件是 cart.ts\n\n## 期望交付\n补充回归测试\n\n请使用简洁直接的中文表达，避免不必要的铺陈。",
    );
});

test("uses the professional style for unknown style values", () => {
    assert.match(buildPrompt({ request: "解释代码", style: "unknown" }), /清晰、专业的中文表达/);
});

test("rejects a missing or blank task", () => {
    assert.throws(() => buildPrompt({ request: "   " }), /请先填写/);
});
