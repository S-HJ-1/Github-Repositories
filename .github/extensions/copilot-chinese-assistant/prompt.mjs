const styles = {
    professional: "请使用清晰、专业的中文表达。",
    concise: "请使用简洁直接的中文表达，避免不必要的铺陈。",
    detailed: "请用中文详细解释关键推理、实现细节和注意事项。",
};

export function buildPrompt(input) {
    if (!input || typeof input.request !== "string" || !input.request.trim()) {
        throw new TypeError("请先填写你希望 Copilot 完成的任务。");
    }

    const sections = [
        `## 任务\n${input.request.trim()}`,
        typeof input.context === "string" && input.context.trim()
            ? `## 背景\n${input.context.trim()}`
            : "",
        typeof input.constraints === "string" && input.constraints.trim()
            ? `## 约束\n${input.constraints.trim()}`
            : "",
        typeof input.output === "string" && input.output.trim()
            ? `## 期望交付\n${input.output.trim()}`
            : "",
        styles[input.style] || styles.professional,
    ];

    return sections.filter(Boolean).join("\n\n");
}
