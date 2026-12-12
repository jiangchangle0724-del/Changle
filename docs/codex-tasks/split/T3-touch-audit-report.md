# 两清：touch read-through report（T3）

审查基线：`940e8aa72638ee64a62e2ed2417fb39afb26c4c4`（本分支创建时最新的 `origin/main`），2026-12-12。下面的行号均指这份基线；只提出修复，不在本卡实现。通读了 `site/src/split/` 的全部 22 个 TSX 文件、`split.css`、`words.ts`，以及所用共享组件和相关全局样式。这里是源码审查；没有把桌面浏览器当作真机键盘测试。W1、W2 另用仓库原样 CSS 和 Figtree 字体在 320 CSS px 的隔离 Chrome 页面核算过布局，没有访问线上账本。尺寸按默认字号计算，`--tap` 为 44px、`--tap-crowded` 为 48px、`--space-2` 为 8px（`site/src/styles/tokens.css:108`、`site/src/styles/tokens.css:146`）。

按卡片要求，不报告弹层跟手、账目左滑、照片缩放、iPhone 按键触感、长按连发或页面进出动画；也不把有实际数据损失的删除、清理照片、换邀请密钥确认当作多余确认。表内编号用于最后的优先顺序。

## 1. 按下没有回答（Things that are pressed and don't answer）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/AddExpense.tsx:494`, `site/src/split/Sheets.tsx:124`, `site/src/split/split.css:1832` | **A1** 谁付的、分给谁、详情及菜单入口都是 `button.split-field`，整组没有 `:active` 规则。 | 手指落下时整行静止，只等松手后弹层出现；与已有按压反馈的账目行不一致。 | 给 `button.split-field:active:not(:disabled)` 加覆盖整行的 `var(--color-raised)` 背景和 token 时长；不要影响输入框的 `label.split-field`。 | S |
| `site/src/split/Join.tsx:203`, `site/src/split/AddExpense.tsx:968`, `site/src/split/Sheets.tsx:363`, `site/src/split/split.css:2447` | **A2** 认领身份、选择付款人、成员编辑用的 `button.split-person` 没有按下态；复选分摊也只有提交后的勾选态。 | 点人名的当下没有反馈；尤其选付款人后立即关闭，缺少“按中了这一位”的连续感。 | 给 `button.split-person:active` 增加整行背景及圆角，保留 `aria-checked` 的最终选择样式。 | S |
| `site/src/split/LedgerPage.tsx:249`, `site/src/split/Ledgers.tsx:282`, `site/src/ui/Tabs.css:6`, `site/src/ui/Pill.css:23`, `site/src/components/TopBar.tsx:10`, `site/src/styles/global.css:641` | **A3** `.ui-tab`、`.ui-pill-toggle` 和语言切换的 `.lang-tab button` 都只有最终选中态，没有 `:active`；再按当前选项尤其没有变化。 | 账目／结清、货币、分类及语言按住时不回应，容易重复点。 | 为三类可用按钮加明显的整块按压背景或 inset 边框；选中态也应有暂态，减弱动态效果时保留非位移反馈。 | S |
| `site/src/split/LedgerPage.tsx:476`, `site/src/split/LedgerPage.tsx:551`, `site/src/split/Photos.tsx:89`, `site/src/split/split.css:528`, `site/src/split/split.css:1333`, `site/src/split/split.css:1926` | **A4** 成员头像入口、搜索清空、详情末尾相机按钮都没有 `:active`；全局按钮还关闭了系统 tap 高亮（`site/src/styles/global.css:167`）。 | 这些小入口被拇指遮住后，没有边缘反馈证明已按中。 | 为三种 class 加整块背景／轮廓的按压态；头像入口排除 `.is-still`，反馈覆盖按钮边缘。 | S |
| `site/src/ui/Button.css:66`, `site/src/ui/Button.css:113`, `site/src/split/AddExpense.tsx:533` | **A5** 共享 Button 唯一的按下态是缩放；开启 reduced motion 后被设为 `transform: none`，主按钮和 quiet 按钮没有替代的按下视觉态。 | 使用减弱动态效果的人按保存、邀请等常用按钮时，松手前没有视觉回应。 | 给 `.ui-button:active:not(:disabled)` 增加非位移的 inset 轮廓／背景变化，reduced-motion 规则只移除缩放。 | S |

## 2. 太小或太近（Things too small or too close）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/LedgerPage.tsx:249`, `site/src/split/ViewLink.tsx:227`, `site/src/ui/Tabs.css:3`, `site/src/ui/Tabs.css:9`, `site/src/split/Ledgers.tsx:90`, `site/src/styles/global.css:634`, `site/src/styles/global.css:641` | **B1** 两项主页签高 44px、间距 4px；语言切换的两个按钮可为 44×44px且没有 gap，两处都未达到拥挤目标 48px。 | 切账目／结清或中英文都要点紧邻的小目标。 | 将 `.ui-tab` 最小高度设为 `var(--tap-crowded)`；语言按钮的 min-width 与 height 也设为 `var(--tap-crowded)`，在 split 内覆盖即可。 | S |
| `site/src/split/AddExpense.tsx:414`, `site/src/split/AddExpense.tsx:421`, `site/src/split/split.css:28`, `site/src/split/split.css:33`, `site/src/ui/Button.css:47`, `site/src/ui/Button.css:56` | **B2** 编辑账目时右上角货币按钮与删除按钮同在无 `gap` 的 flex 行里，高度均可为 44px，边缘间距为 0。 | 换币种的旁边就是删除，拇指稍偏会触发相邻操作。 | 给 `.split-add .split-bar-right` 加 `gap: var(--space-2)`；检查标题仍能省略，两个目标不挤压。 | S |
| `site/src/split/Ledgers.tsx:264`, `site/src/split/split.css:2365`, `site/src/ui/RosterChip.tsx:63`, `site/src/ui/Button.css:47`, `site/src/ui/Button.css:56` | **B3** 新账本姓名 chip 换行时，行间距为 4px；每个移除按钮是 44×44px，可能上下仅隔 4px。 | 多加几个人后，删除相邻行的姓名容易点偏。 | 把 `.split-chips` 的 row-gap 从 `var(--space-1)` 改为 `var(--space-2)`。 | S |

## 3. 一次点击变两次（Taps that take two）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/SettleView.tsx:133`, `site/src/split/SettleView.tsx:218`, `site/src/split/SettleView.tsx:224` | **C1** 标成已转只能先点转账行开弹层，再点底部按钮；它本身是可撤销的 `transfer` 操作。 | 已经在银行转完，回列表逐笔标记时，每一笔都要打开再关闭一个弹层。 | 在未锁定、非查看模式的未付行提供独立“标成已转”按钮，复用 `paidId` 和现有 `record`，完成后 toast 提供撤销；行的其余区域仍开明细。 | M |

## 4. 输入与键盘（Typing）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/Ledgers.tsx:230`, `site/src/split/Ledgers.tsx:236`, `site/src/split/Ledgers.tsx:240` | **K1** 账本名、你的名字显示 `enterKeyHint="next"`，却不在提交表单内，也没有 Enter/focus-next 处理；只有“还有谁”的表单处理了提交。 | 键盘显示下一项，但代码没有把焦点移到下一项，用户还得伸手点下一个框。 | 给前两框加 ref 和 Enter 跳转（账本名→你的名字→还有谁），跳过 IME composition；保留“还有谁”的现有提交。 | M |
| `site/src/split/AddExpense.tsx:815`, `site/src/split/AddExpense.tsx:819`, `site/src/split/AddExpense.tsx:825` | **K2** 详情中的备注及名称／地点／支付方式都标 `next`，所在 `div.split-details` 没有表单或键盘跳转处理。 | 连续补几项详情只能反复点屏幕，键帽承诺的下一项没有落实。 | 给这些文本框接统一的、跳过 composition 的 Enter-next；按可见字段顺序移动，最后一项用 done 并 blur。 | M |
| `site/src/split/AddExpense.tsx:854`, `site/src/split/AddExpense.tsx:858`, `site/src/split/AddExpense.tsx:990` | **K3** 小费／税显示 done，但没有 `onKeyDown`；同文件付款与分摊金额已经接了 `doneLeaves`。 | 输入完小费或税后，完成键没有像相邻金额输入那样主动收起键盘。 | 给这两个金额输入接处理 Enter 的 blur handler，并让 handler 忽略 composition。 | S |
| `site/src/split/Receipts.tsx:209`, `site/src/split/Receipts.tsx:213`, `site/src/split/Receipts.tsx:227` | **K4** 批量小票金额也显示 done，却既不在表单里，也没有 Enter 处理。 | 改完金额后仍要另点屏幕收键盘，才能回到下面的“记上”操作。 | 给金额框加 composition-safe Enter→blur；无小数的币种把 `inputMode` 改为 numeric，其余保持 decimal。 | S |
| `site/src/split/SettleView.tsx:351`, `site/src/split/SettleView.tsx:355` | **K5** 提醒的电话／邮箱都有正确 type 与 inputMode，但没有 `enterKeyHint`，也没有表单提交或 Enter 行为。 | 填完联系方式后不能通过代码定义的下一项／完成动作走到发提醒，得继续点屏幕。 | 电话加 next 并 Enter 聚焦邮箱；邮箱加 done 并 Enter blur，不自动发送邮件；两处忽略 composition。 | S |

逐个检查了其余输入：搜索的 search 键会 blur；成员／账本重命名、加人、收款方式有表单提交；汇率、多付款人、按金额分摊有 done→blur；一句话输入有 maxlength、句首大写和 composition-safe Enter→填上。姓名、备注、明细、联系方式的长度限制都在 JSX；金额和汇率虽没设 `maxLength`，分别由 `asAmountText`、`asRateText` 限位，未当作无限输入误报。两个隐藏 file input 只负责选择文件，无文本键盘问题。收款方式允许电话和邮箱，现有 email 键盘／自动填充的取舍没有当成确定缺陷。键盘可见性另外核过 Sheet 的 visualViewport 锚定、可滚动 body、独立 footer，以及转账内的 `keepInSight`／键盘升起隐藏 footer；未做真机复现的遮挡推测不列入发现。

## 5. 滚动（Scrolling）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/LedgerPage.tsx:198`, `site/src/split/LedgerPage.tsx:207`, `site/src/split/LedgerPage.tsx:263`, `site/src/split/LedgerPage.tsx:273`, `site/src/split/LedgerPage.tsx:581` | **S1** 长账目列表被短编辑页或另一页签条件替换；没有保存／恢复各自滚动位置，唯一列表滚动 effect 只管新账落地。 | 列表滚到底再打开编辑并取消，文档会因短内容收缩而钳住 scrollY；回列表不能回到刚才那笔，长短页签往返也一样。 | 按账本和页签保存 scrollY／首个可见 entry 与偏移，在 DOM 恢复后的 layout effect 还原；新建成功时保留现有 landed 滚动优先级。 | M |

## 6. 等待（Waiting）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/Ledgers.tsx:95`, `site/src/split/Ledgers.tsx:105`, `site/src/split/SplitApp.tsx:41`, `site/src/split/syncing.ts:423`, `site/src/split/syncing.ts:424` | **N1** 新手机登录后读取账号账本没有向列表暴露 loading/error；本地为空就立即显示“还没有账本”，读取失败也维持这个空态。 | 已有账本的人会先以为账丢了；慢网和真空账号看起来一样。 | 给 `syncMine` 暴露读取状态；无本地账本且首读未完成时显示 skeleton／正在找账本，失败显示重试；有本地数据时继续展示。 | M |
| `site/src/split/Receipts.tsx:128`, `site/src/split/Receipts.tsx:132`, `site/src/split/Receipts.tsx:228` | **N2** 任一照片还在发送／识别时，所有已就绪小票也不能保存，界面没有逐张取消等待的入口。 | 十张里一张慢，九张读好的也必须陪等；按钮一直是“正在读小票”。 | 给等待行增加取消／跳过，至少能排除这张后保存 ready 行；被取消请求的迟到结果应清理照片，复用现有卸载清理逻辑。 | M |
| `site/src/split/Sheets.tsx:94`, `site/src/split/Sheets.tsx:208`, `site/src/split/Sheets.tsx:214`, `site/src/split/split.css:1832` | **N3** 锁上／打开账本等待网络只设原生 disabled；该自定义行没有 disabled 外观、`aria-busy` 或进行中文字，status 只播失败。 | 点了以后仍是原来的文字和样子，慢网时难以分清没点中还是在等。 | 行上加 `aria-busy`，等待时显示双语“正在锁上／打开”与静态忙碌标记，禁用时保留清晰可读的状态。 | S |
| `site/src/split/Sheets.tsx:81`, `site/src/split/Sheets.tsx:86`, `site/src/split/Sheets.tsx:236`, `site/src/split/Sheets.tsx:285`, `site/src/ui/Button.tsx:12` | **N4** 移除及彻底删除等待网络时传的是 `disabled`，不是组件的 `busy`，没有进行中提示。 | 确认后按钮变灰，仍写原动作，弱网时不知道是否已开始处理。 | 两个确认按钮传 `busy={对应状态 === "busy"}`，复用共享 spinner／减弱动态时的三点与 `aria-busy`；不要取消必要的确认。 | S |

## 7. 动效（Motion）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/Claim.tsx:64`, `site/src/split/Claim.tsx:94`, `site/src/split/split.css:1116`, `site/src/split/split.css:1122`, `site/src/split/split.css:1141` | **M1** 首次认领会把 who 区最小高度从 32px 突变为 48px并立即插入计数器；同一处的人脸却有 pop 动画。 | 点一行后卡片至少长高 16px，把后面的小票项突然推下，连续点选的目标在移动。 | 为可编辑的所有认领行预留 `--tap-crowded` 的 who 区和计数器空间，只对计数器显隐加 token 淡入；reduced motion 时直接显示。 | M |

## 8. 拇指下面的字（Words under a thumb）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/AddExpense.tsx:1097`, `site/src/split/words.ts:590`, `site/src/ui/Tabs.css:3`, `site/src/ui/Tabs.css:10`, `site/src/ui/Tabs.css:17`, `site/src/ui/Tabs.css:49` | **W1** 有照片时出现四项分账方式；320px 下 sheet 内容宽 288px，segmented 扣内边距及 gap 后每项 67px、文字净宽 51px，英文 `Amounts` 在 `overflow-wrap:anywhere` 下断成两行（实测文字高 48px）。 | 一个完整词被折断，整排从 44px 撑到 64px，挤掉下面能看到的成员。 | 仅在窄屏分账方式上把 tab 字号设 `var(--text-sm)`、横向 padding 设 `var(--space-1)`，保留至少 48px 触摸高度；核四项中英均一行。 | S |
| `site/src/split/PaymentCode.tsx:141`, `site/src/split/words.ts:428`, `site/src/ui/Button.css:8`, `site/src/ui/Button.css:20` | **W2** “放上你的收款码，别人扫了就能付你”／`Add your payment code, so a scan pays you` 被整句放在带图标的 sm 按钮里，320px 下英文实测两行，按钮高约 51px。 | 同一张转账弹层的其它按钮是短动词，这一个像段说明，扫读和点按节奏不一致。 | `invite` 按钮复用现有短 `codeAdd`；把“别人扫了就能付你”的双语说明移到按钮外的 `.split-note`。 | S |

## 9. 其它第一分钟能感到的差异（Anything else）

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/AddExpense.tsx:79`, `site/src/split/AddExpense.tsx:408`, `site/src/split/LedgerPage.tsx:115`, `site/src/split/LedgerPage.tsx:207` | **O1** 未保存的金额、详情、分摊都只在 AddExpense 的 state；✕ 或手机返回直接关闭并卸载，重新打开从空稿／原账目重建。 | 多填几项后误触返回，刚输入的东西全部丢失；照片还可能要重新上传。 | 在 LedgerPage 按编辑 entry 保存当前草稿并在重新打开时恢复，保存成功后清掉；照片草稿与现有未保存文件清理生命周期一起处理。 | L |

## 最先修的十项

1. **O1**：误退后的草稿恢复，避免重新输入／上传。
2. **N1**：账号账本首次加载与失败状态，避免把等待显示成没有账本。
3. **S1**：编辑返回及页签往返恢复滚动位置。
4. **A1**：最常按的详情和菜单行增加按下反馈。
5. **A2**：身份、付款人、成员行增加按下反馈。
6. **B2**：分开货币与删除按钮。
7. **K1**：新账本键盘的下一项动作。
8. **N2**：允许跳过批量上传中拖慢整组的照片。
9. **W1**：窄屏四项分账页签不拆词。
10. **N3**：锁上／打开账本给出进行中反馈。

已检查但未找到可确定报告的其它问题：共享 Sheet 的滚动 body 和回顾页内部滚动都有 `overscroll-behavior: contain`，Sheet 的滚动锁按打开数量计数且恢复焦点；没有据此报背景滚动或弹层关闭必然丢位置。逐条核过 `split.css` 的 animation／transition：时长使用 token 或 token 计算，扫描等使用有意的 linear／steps；全局 reduced-motion 规则会把动画和过渡缩为 0.001ms，split 另覆盖了印章、扫描、认领、回顾及按压位移，没有误报漏关动画。邀请、查看链接、好友加载、上传／识别、历史、照片空间、制图都有文字、skeleton 或忙碌标记；离线记账也不是必须等网络才能保存。中英文长标签对照后，窄屏底栏已有隐藏辅助文字的规则，配对的“复制链接／发给朋友”等没有在本次 CSS 核算中拆行；其余依赖真机键盘或微信实现才能确认的推测没有列为发现。
