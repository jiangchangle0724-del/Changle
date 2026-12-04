# drama-C15: 新手 scripts for the 8 easy 辣 scenes of Dec 3

The same job as [drama-C9](C9-scripts-all-ages.md) and [drama-C10](C10-scripts-spicy.md), for the
easy scenes of `site/src/data/dramaHot.ts` (the 辣 scenes written on Dec 3, which a 辣 table plays
first). Follow every rule on C9. What 辣 allows is in the notes at the top of `drama.ts` and
`dramaHot.ts`: grown-up soap-opera scandal, the morning after implied, double meanings with a wink;
never sex or bodies described, nothing mean about anyone's body, nobody under 18 in anything
romantic.

## Files

- Add one entry to `SCRIPTS` in `site/src/data/dramaScripts.ts` for each scene below, after the
  existing ones, in the table's order. Nothing else.

## Scenes (8 scenes, 25 roles)

| id | 剧本 | Roles |
| --- | --- | --- |
| `family-paternity-at-the-party` | 满月酒上的亲子鉴定 | 2 |
| `love-knock-on-the-brides-door` | 婚礼前夜的敲门声 | 3 |
| `palace-left-handed-consort` | 左撇子贵妃 | 3 |
| `love-two-boyfriends-one-birthday` | 生日派对来了两个男朋友 | 4 |
| `family-two-lost-heiresses` | 认亲来了两个真千金 | 6 (at least 4) |
| `show-the-top-tipper` | 直播间的榜一大哥 | 5 (at least 4) |
| `solo-paternity-results` | 当众念亲子鉴定 | 1 |
| `solo-ceo-surprise-wedding` | 霸总宣布闪婚 | 1 |

Read each scene and its guide (`dramaHotGuides.ts`) first: the script follows the guide's steps and
opens with the guide's line for each role.

## Check and done

As on C9: the checks pass, and the PR lists the 8 scenes and the checks' results.

## Send

```
先把本机的 Changle 仓库更新到最新的 main，再从 main 开分支 codex/drama-c15-scripts-hot。按 docs/codex-tasks/drama/C15-scripts-hot.md 做，规矩全照 C9-scripts-all-ages.md：先读 site/src/data/dramaScripts.ts 里已经写好的台词本，再读 dramaHot.ts 里这 8 个剧本和 dramaHotGuides.ts 里它们的演法，照同样的写法给这 8 个剧本写台词本。只改 site/src/data/dramaScripts.ts，跑卡上的检查，通过后推分支，用文字告诉我改了哪些剧本和检查结果。不用开浏览器。不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥。
```
