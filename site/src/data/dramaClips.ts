/**
 * 看原片 (Steve on Dec 22: 影视名场面能不能也找到 youtube 的链接可以给所有人看): where each famous scene's
 * original is, and how long it runs (seconds). The one to play, then a spare for when it won't. YouTube's ids
 * are 11 letters; Bilibili's start with BV, for the five that have no good one on YouTube.
 *
 * All of them other people's uploads, played in the site's own player (never downloaded). Looked at on 2026-12-22:
 * the right scene, and YouTube's play outside YouTube in Vancouver. One that goes away: put another here.
 */
export type Clip = [id: string, seconds?: number];
export const CLIPS: Record<string, Clip[]> = {
  "zh-dahua-ten-thousand-years": [["el6SfBM9A7g", 129], ["TPoasFOJTjc", 144]],
  "zh-king-of-comedy-seaside": [["-hGo-AkFmnk", 105], ["3wmR2uK4Wak", 102]],
  "zh-infernal-affairs-rooftop": [["U14reeYLYBc", 417], ["Z-h5xubawRg", 241]],
  "zh-wulin-landlady-regrets": [["hUfBytqOsEo", 329], ["BV14E8n61EiK", 35]],
  "zh-gala-selling-crutches": [["a-nxGjAVceg", 656], ["IaVB_Y3WSFA", 751]],
  "zh-gala-white-cloud-black-earth": [["DnLC1O2Uxsk", 613], ["_8-FvTj3XKY", 736]],
  "zh-let-the-bullets-fly": [["Qgkvqb7rhh4", 362], ["hgpZhnZ-ptc", 104]],
  "zh-journey-west-queen": [["1WJFidXlCPw", 524], ["peby6By2HGw", 267]],
  "zh-white-snake-umbrella": [["BV1Ni4y157gr", 56], ["BV1DyJX6SEiL"]],
  "zh-drawing-sword-cannon": [["9SIOTL70YNM", 63], ["7nBBDe9RT9g", 425]],
  "zh-flirting-scholar-couplets": [["omdPN3P0zkg", 181], ["H3F_iJEoaDI", 294]],
  "zh-empresses-plum-garden": [["eUvrZsGzHyI"], ["rxAKShdHwxc", 167]],
  "zh-romance-rain-open-the-door": [["BV1LM4m1m7qa", 394], ["BV1ap42117rv", 402]],
  "zh-wandering-earth-safety-first": [["ylZVWRlyDLk", 32], ["mg5qk4AQ5vc", 32]],
  "zh-zhenhuan-blood-test": [["HpZw_yEYBSA", 240], ["bPEJo6q0Jpo", 728]],
  "zh-home-temptation-wardrobe": [["BV1TA411h7xM", 37], ["e-hCU_G9jIc"]],
  "zh-mood-for-love-rehearsal": [["xQS8ZPjQxGY", 91], ["Ol7NIUjAPhQ", 58]],
  "zh-love-not-blind-mall": [["wOchwa43NV0", 203], ["c9cW2rI3GLs", 113]],
  "zh-romance-in-the-rain-quarrel": [["o1bdKj0B5ds", 301], ["kQ1lSXyVnv4", 32]],
  "zh-goodbye-mr-loser-wedding": [["BV1mZ4y1R7rb", 199], ["kbxPr76DLfA", 154]],
  "zh-first-half-divorce": [["BV1uxdSYvE8b", 275], ["6lvPbTiQJ8Q", 594]],
  "zh-nothing-but-thirty-showdown": [["z6aiOxDAbHQ", 279], ["8jxPUCdtz-c", 221]],
  "zh-lurk-fake-couple": [["SG_QmB48VJk"], ["BV1GrjszJEdH", 147]],
  "en-titanic-flying": [["sRkrvgy-feU", 258], ["9KQm_7Lpt5E", 146]],
  "en-empire-your-father": [["GLheiLGZ1k8", 209], ["bv20ZoBcdO8", 205]],
  "en-friends-pivot": [["8w3wmQAMoxQ", 139], ["L_PWbnHABsM", 146]],
  "en-few-good-men-truth": [["9FnO3igOkOk", 159], ["7bVg5R5oq0g", 298]],
  "en-jerry-maguire-money": [["FFrag8ll85w", 153], ["IpwSXWq1wwU", 106]],
  "en-forrest-gump-run": [["bSMxl1V8FSg", 143], ["9p7ts1r6irI", 369]],
  "en-home-alone-disappear": [["izS1AVNd9Kk", 103], ["RoQzgiWwifY", 241]],
  "en-lion-king-pride-rock": [["GibiNy4d4gc", 247], ["FvWapeNNphA", 244]],
  "en-mean-girls-pink": [["fkfwrXgfRr4", 186], ["re5veV2F7eY", 107]],
  "en-harry-potter-wizard": [["XXvlqsSeJ7Q", 159], ["z9GwIeh5FIY", 151]],
  "en-love-actually-cards": [["G8qHfSLDX3k", 150], ["YOtiqykOyQs", 270]],
  "en-back-to-the-future-gigawatts": [["BDuZqYeNiOA", 177], ["gw5Ejh-SyEE", 460]],
  "en-et-phone-home": [["6xZif3WmG7I", 200], ["l-69HTc-ZHU", 336]],
  "en-schitts-creek-cheese": [["fCVKCUB5w50", 101], ["MVaxIwIFsow", 100]],
  "en-princess-bride-inigo": [["I73sP93-0xA", 137], ["KihMflRu_q4", 356]],
  "en-graduate-mrs-robinson": [["CjuPkYiDTzw", 275], ["-3lKbMBab18", 88]],
  "en-friends-on-a-break": [["6OHTvBhwHdo", 138], ["-T9BYBkWqMk", 82]],
  "en-fatal-attraction-ignored": [["MV9BGVY_nIE", 220], ["KYKDX-egZjk", 359]],
  "en-crazy-stupid-love-photoshopped": [["gkCofLQ_BZ8", 157], ["-fykQD7M1EU", 31]],
  "en-mamma-mia-three-dads": [["1RQ8Xh59iaI", 311], ["vyHHTTBctak", 62]],
  "en-sex-and-the-city-jilted": [["DZpN0gYHxSc", 296], ["QuHlDY0vnDk", 445]],
  "en-bridget-jones-fight": [["6gxOffgz6VI", 234], ["qsrlkWfohFE", 309]],
  "en-notebook-rain": [["EemLsTG5fX8", 146], ["0asnjdf69U0", 120]],
  "en-pretty-woman-big-mistake": [["HyQPUuGVXwM", 155], ["UgeiZY2H7zc", 43]],
  "en-the-proposal-ask-nicely": [["H-wdYsiJGFY", 281], ["ig6uQWjkYLo", 82]],
};

/** 不 NG 挑战 learns it by heart: the shortest there is first (one nobody has timed goes last). */
export const clipsBriefly = (id: string): Clip[] => [...(CLIPS[id] ?? [])].sort((a, b) => (a[1] ?? 9999) - (b[1] ?? 9999));
