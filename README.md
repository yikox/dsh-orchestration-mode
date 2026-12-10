# 编排模式 · Orchestration mode

编排模式是 DeepSeek Harness 的第三方预设。主 Agent 保留标准预设的完整工具，包括 Bash、文件编辑和原生子 Agent；讨论收敛后主动提交计划，你确认后再统筹实施和验收。

## 安装

需要 **macOS 上的 DeepSeek Harness Desktop `0.2.2-rc.5`**。在「插件 → 添加插件」输入 [`dsh-orchestration-mode`](https://www.npmjs.com/package/dsh-orchestration-mode)，启用后新建会话并选择「编排模式」。

从源码试用时，克隆本仓库，再在「添加插件」输入克隆目录的绝对路径。源码版使用 `@local/dsh-orchestration-mode`，与 npm 版共用同一个预设 ID，不能同时启用。切换前先停用旧版；若提示重启，完全退出并重开 DSH。

## 使用

像平时一样讨论。主 Agent 会把结论整理成包含范围、实施和验收的计划；你确认整份计划后，它会推进行动并汇报结果，不需要你逐步催办。只想审阅时，可以明确告诉它暂不实施。

在「插件 → 已安装插件 → 编排模式 → 执行 Agent 设置」选择模型、思考强度和预设。这些选项只影响通过 `delegate_execution` 新派发的执行 Agent。默认使用标准预设，模型和思考强度跟随主 Agent。所选模型的提供方会收到委派上下文，也可能收到后续发送给模型的文件内容或工具结果。

编排不改变 DSH 的沙箱、权限和审批规则。普通聊天中的计划确认由提示词引导，不是权限校验。原生 `/plan` 下工具仍可见，不实施计划；专用委派和人工运行卡在计划模式生效或待切换时不能启动。需要在原会话审阅并亲自运行命令时，可另行安装并启用 [`dsh-user-run-card@0.2.21`](https://www.npmjs.com/package/dsh-user-run-card/v/0.2.21)。

## 发版

提高 [`package.json`](package.json) 的稳定版本号并推送 `main`，[GitHub Actions](.github/workflows/publish.yml) 会发布新的 npm 版本；已发布的版本不会重发。Actions 中手动运行只检查打包，不发布。

首次自动发版前，在 npm 的 [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) 中授权仓库 `yikox/dsh-orchestration-mode` 的 `publish.yml`，环境填 `npm-publish`，权限选 `npm publish`。在新版本准备好后再建立连接，并及时完成第一次发布。不需要保存 npm 令牌。

MIT 许可，见 [LICENSE](LICENSE)。
