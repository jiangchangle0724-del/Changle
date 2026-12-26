# 平台 · 安防 · 状态

- 现状（12-26）：陷阱十四个地址、四个看不见的格子（登录、投稿、开店申请、新账本），碰了记在后台「安全 · 陷阱」，自动拉黑；温村好物、两清、玩什么认同一份名单。温村好物修了四处（#2584、#2585、#2594）。
- 决定：只防守，不发信，不反攻击；没修好的只写在 Claude 的 Project 文档里，不进仓库。
- 每周：复查一次，修完一处记一处。
- 测试（在 CI）：`site` 的 `traps`、`guard`、`passkeys`；`tools/tuan` 的 `traps`、`tries`、`whose`、`paid`；`tools/split` 的 `test:server`；`tools/events` 的 `submit`。
