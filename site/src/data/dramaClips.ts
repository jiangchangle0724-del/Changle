/**
 * 看原片 (Steve on Dec 22: 影视名场面能不能也找到 youtube 的链接可以给所有人看): where each famous scene's
 * original is. The one to play, then a spare for when it won't. YouTube's ids are 11 letters; Bilibili's start with
 * BV, for the few that have no good one on YouTube.
 *
 * `secs`: how long the upload runs. `from`, `to`: where in it the scene starts and where it's over, for one with a
 * trailer's titles, another scene or somebody's music around it, or a whole episode (none: from the top, to the
 * end). All seconds.
 *
 * All of them other people's uploads, played in the site's own player (never downloaded). Looked through on 2026-12-30,
 * in Vancouver, a picture every few seconds: that very scene and not one like it, no storyteller over it (but the plum
 * garden's spare), and it plays outside its own site. When one goes away the back office's list of trouble says which
 * (FilmPlayer.tsx): put another here.
 */
export type Clip = [id: string, secs?: number, from?: number, to?: number];
export const CLIPS: Record<string, Clip[]> = {
  "zh-dahua-ten-thousand-years": [["el6SfBM9A7g", 129], ["TPoasFOJTjc", 144, 100]],
  "zh-king-of-comedy-seaside": [["-hGo-AkFmnk", 105], ["3wmR2uK4Wak", 102, 0, 66]],
  "zh-infernal-affairs-rooftop": [["U14reeYLYBc", 417, 88, 205], ["Z-h5xubawRg", 241, 0, 45]],
  "zh-wulin-landlady-regrets": [["hUfBytqOsEo", 329, 30, 41]],
  "zh-gala-selling-crutches": [["a-nxGjAVceg", 656, 345, 450], ["IaVB_Y3WSFA", 751, 418, 482]],
  "zh-gala-white-cloud-black-earth": [["DnLC1O2Uxsk", 613, 50, 228], ["_8-FvTj3XKY", 736, 0, 215]],
  "zh-let-the-bullets-fly": [["Qgkvqb7rhh4", 362, 36, 136]],
  "zh-journey-west-queen": [["1WJFidXlCPw", 524, 84, 262], ["peby6By2HGw", 267]],
  "zh-white-snake-umbrella": [["BV1Ni4y157gr", 56]],
  "zh-drawing-sword-cannon": [["9SIOTL70YNM", 63], ["7nBBDe9RT9g", 425, 230]],
  "zh-flirting-scholar-couplets": [["omdPN3P0zkg", 181], ["H3F_iJEoaDI", 294, 0, 175]],
  "zh-empresses-plum-garden": [["f47kYHyHzSg", 2709, 1590, 1768], ["rxAKShdHwxc", 167, 118, 163]],
  "zh-romance-rain-open-the-door": [["BV1LM4m1m7qa", 394, 0, 110], ["BV1ap42117rv", 402, 0, 116]],
  "zh-wandering-earth-safety-first": [["ylZVWRlyDLk", 32, 0, 21], ["mg5qk4AQ5vc", 32, 0, 22]],
  "zh-zhenhuan-blood-test": [["bPEJo6q0Jpo", 728, 215, 485]],
  "zh-home-temptation-wardrobe": [["BV1TA411h7xM", 37]],
  "zh-mood-for-love-rehearsal": [["xQS8ZPjQxGY", 91]],
  "zh-love-not-blind-mall": [["Jsb67u5UdyY", 6567, 186, 275]],
  "zh-romance-in-the-rain-quarrel": [["o1bdKj0B5ds", 301, 20, 262]],
  "zh-goodbye-mr-loser-wedding": [["BV1mZ4y1R7rb", 199]],
  "zh-first-half-divorce": [["3N010XjE-pw", 1199, 830, 1064]],
  "zh-nothing-but-thirty-showdown": [["z6aiOxDAbHQ", 279, 160]],
  "zh-lurk-fake-couple": [["Rasuxrk3e6g", 2702, 225, 470]],
  "en-titanic-flying": [["sRkrvgy-feU", 258, 58, 212], ["9KQm_7Lpt5E", 146]],
  "en-empire-your-father": [["GLheiLGZ1k8", 209, 66], ["bv20ZoBcdO8", 205, 66]],
  "en-friends-pivot": [["8w3wmQAMoxQ", 139, 56], ["L_PWbnHABsM", 146, 60, 133]],
  "en-few-good-men-truth": [["9FnO3igOkOk", 159, 0, 128], ["7bVg5R5oq0g", 298, 0, 130]],
  "en-jerry-maguire-money": [["FFrag8ll85w", 153, 0, 122], ["IpwSXWq1wwU", 106, 0, 88]],
  "en-forrest-gump-run": [["bSMxl1V8FSg", 143, 0, 134], ["9p7ts1r6irI", 369, 38, 135]],
  "en-home-alone-disappear": [["izS1AVNd9Kk", 103], ["RoQzgiWwifY", 241, 0, 85]],
  "en-lion-king-pride-rock": [["GibiNy4d4gc", 247, 120, 236], ["FvWapeNNphA", 244, 120, 205]],
  "en-mean-girls-pink": [["fkfwrXgfRr4", 186, 0, 98], ["re5veV2F7eY", 107, 0, 78]],
  "en-harry-potter-wizard": [["z9GwIeh5FIY", 151], ["XXvlqsSeJ7Q", 159, 0, 144]],
  "en-love-actually-cards": [["G8qHfSLDX3k", 150, 0, 139]],
  "en-back-to-the-future-gigawatts": [["BDuZqYeNiOA", 177, 0, 167], ["gw5Ejh-SyEE", 460, 250, 396]],
  "en-et-phone-home": [["6xZif3WmG7I", 200, 0, 168], ["l-69HTc-ZHU", 336, 150, 322]],
  "en-schitts-creek-cheese": [["fCVKCUB5w50", 101, 0, 87], ["MVaxIwIFsow", 100, 0, 88]],
  "en-princess-bride-inigo": [["I73sP93-0xA", 137, 0, 101], ["KihMflRu_q4", 356, 238, 331]],
  "en-graduate-mrs-robinson": [["CjuPkYiDTzw", 275, 88], ["-3lKbMBab18", 88]],
  "en-friends-on-a-break": [["6OHTvBhwHdo", 138, 55], ["-T9BYBkWqMk", 82, 0, 70]],
  "en-fatal-attraction-ignored": [["MV9BGVY_nIE", 220, 0, 150], ["KYKDX-egZjk", 359, 240, 312]],
  "en-crazy-stupid-love-photoshopped": [["gkCofLQ_BZ8", 157, 0, 140], ["-fykQD7M1EU", 31]],
  "en-mamma-mia-three-dads": [["vyHHTTBctak", 62], ["1RQ8Xh59iaI", 311, 0, 296]],
  "en-sex-and-the-city-jilted": [["DZpN0gYHxSc", 296, 92], ["QuHlDY0vnDk", 445, 295, 428]],
  "en-bridget-jones-fight": [["6gxOffgz6VI", 234, 6], ["qsrlkWfohFE", 309, 0, 200]],
  "en-notebook-rain": [["EemLsTG5fX8", 146, 0, 115]],
  "en-pretty-woman-big-mistake": [["HyQPUuGVXwM", 155, 118, 150], ["UgeiZY2H7zc", 43, 14]],
  "en-the-proposal-ask-nicely": [["H-wdYsiJGFY", 281, 146, 265], ["ig6uQWjkYLo", 82]],
};

/** Where in the upload the scene starts, seconds: everything else (how far in it is, where it ends) counts from there. */
export const clipFrom = (c: Clip): number => c[2] ?? 0;
/** How long the scene runs, seconds (none: nobody has timed it). */
export const clipRuns = (c: Clip | undefined): number | undefined => {
  const end = c?.[3] ?? c?.[1];
  return c && end ? end - clipFrom(c) : undefined;
};

/** 不 NG 挑战 learns it by heart: the first unless it runs longer than `most` seconds; then the shortest there is (one nobody has timed goes last). */
export function clipsBriefly(id: string, most: number): Clip[] {
  const all = CLIPS[id] ?? [];
  const runs = (c: Clip) => clipRuns(c) ?? 9999;
  return all.length && runs(all[0]) <= most ? all : [...all].sort((a, b) => runs(a) - runs(b));
}
