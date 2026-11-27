# Copilot 中文助手

这是一个项目级 Copilot Canvas 扩展：以中文整理代码解释、调试、审查和测试需求，生成可复制到 Copilot 对话中的提示词。它是独立面板，不会翻译或修改 Copilot 桌面应用的原生菜单、按钮或其他界面，也不会自动发送提示词。

## 在 Copilot 环境中使用

将本目录随仓库提交并在目标 Copilot 环境中检出仓库后，确保该环境从此仓库加载项目扩展，然后重新加载扩展提供程序。面板名为“Copilot 中文助手”；在支持 Canvas 的会话中打开 `chinese-assistant` Canvas。若仓库尚未在目标环境中检出或信任，需先在该环境中打开并信任仓库。

扩展通过 `@microsoft/copilot-sdk/extension` 注册 Canvas，并只在本机回环地址提供面板页面；不需要额外 npm 依赖。
