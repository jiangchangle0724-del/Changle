# Codex 卡：流程 · muse 每日建议

这里的卡来自 Muse 的建议（决定记在 `docs/muse/log.md`），由「流程 · muse 每日建议」写、审、合并。格式和总规矩照 `docs/codex-tasks/README.md`：一张卡、一个分支、一个 PR；卡上写明只改哪些文件、输入、测试命令、什么算做完。

| 卡 | 做什么 | 来自 | 状态 |
| --- | --- | --- | --- |
| [M1](M1-playthrough.md) | 每个一部手机的游戏在 CI 里自动玩几轮：手机尺寸上查报错和布局 | 12-17 OpenGame | 收起了：12-24 起有 `site/scripts/autopilot/`，不用再发 |

发给 Codex（GPT-6.3 Astra，Ultra 档），一次一张：

```
按 docs/codex-tasks/muse/M<n>-<名字>.md 做。先读 AGENTS.md 和卡上列的文件。
只改卡上写的文件，跑卡上的命令通过后再开 PR，分支名 codex/muse-m<n>-<名字>，PR 里贴测试输出和截图。不要合并。
```
