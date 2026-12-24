import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, AV_COLORS } from "../../../account/Avatar";
import type { PunchMatch, PunchView } from "../../../shared/protocol";
import { headToHeadPoints } from "../../../shared/punchline";
import { useStore } from "../../../store";
import { Stage } from "./Stage";

/**
 * Development only (#/dev/show?scene=result&mode=tv&t=5): the show with made-up data, frozen at
 * a moment, for looking at each scene without playing a whole game.
 */

const NAMES = ["Steve", "Mia", "小林", "Jay", "Kev", "Ann", "Bo", "陈晨"];
const IDS = NAMES.map((_, i) => `p${i}`);

function view(scene: string, phaseAt: number): PunchView {
  const base: PunchView = {
    id: "punchline",
    phase: "write",
    round: 1,
    rounds: 3,
    phaseAt,
    endsAt: phaseAt + 90_000,
    step: 1,
    players: IDS.slice(0, 6),
    audience: IDS.slice(6),
    mine: [],
    writing: ["p2", "p4"],
    match: null,
    scores: { p0: 1350, p1: 600, p2: 2100, p3: 950, p4: 0, p5: 1200 },
    before: { p0: 700, p1: 600, p2: 1100, p3: 500, p4: 0, p5: 1200 },
    winners: null,
    last: null,
  };
  const h2h = (phase: "present" | "vote" | "result", sweep: boolean): PunchMatch => {
    const votes = sweep ? [6, 0] : [4, 2];
    const pts = headToHeadPoints(votes, 1, [false, sweep ? false : true]).points;
    const shown = phase === "result";
    return {
      k: 2,
      n: 3,
      of: 6,
      final: false,
      prompt: { zh: "外星人来到地球后发的第一条朋友圈", en: "The first post aliens make after landing on Earth" },
      answers: [
        { text: "这里的人类会自己给自己拍照，还加滤镜", by: shown ? "p2" : null, votes: shown ? votes[0] : null, voters: shown ? ["p0", "p1", "p3", "p5", "p6", "p7"].slice(0, votes[0]) : null, points: shown ? pts[0] : null, safety: shown ? false : null },
        { text: "Wi-Fi 密码到底是多少", by: shown ? "p4" : null, votes: shown ? votes[1] : null, voters: shown ? ["p6", "p7"].slice(0, votes[1]) : null, points: shown ? pts[1] : null, safety: shown ? !sweep : null },
      ],
      canVote: phase === "vote",
      maxVotes: 1,
      myVotes: phase === "vote" ? [0] : [],
      mine: null,
      voted: phase === "vote" ? ["p0", "p1", "p3", "p6"] : [],
      voters: 6,
      sweep: shown && sweep ? 0 : null,
      forfeit: false,
    };
  };
  const finalMatch = (phase: "present" | "vote" | "result"): PunchMatch => {
    const texts = ["今晚没人喝醉，除了那盆绿萝", "我们又一次成功地没聊工作", "披萨比人先到", "Steve 的歌声，邻居的投诉", "一半的人在找手机", "最后一个走的人负责关灯"];
    const votes = [5, 2, 7, 1, 3, 0];
    const shown = phase === "result";
    return {
      k: 0,
      n: 1,
      of: 1,
      final: true,
      prompt: { zh: "如果今晚上新闻，标题是", en: "If tonight made the news, the headline would be" },
      answers: texts.map((text, i) => ({
        text,
        by: shown ? IDS[i] : null,
        votes: shown ? votes[i] : null,
        voters: shown ? IDS.filter((_, j) => j !== i).slice(0, votes[i]) : null,
        points: shown ? Math.round((4000 * votes[i]) / 18) : null,
        safety: shown ? false : null,
      })),
      canVote: phase === "vote",
      maxVotes: 3,
      myVotes: phase === "vote" ? [1, 4] : [],
      mine: 0,
      voted: phase === "vote" ? ["p1", "p2", "p5"] : [],
      voters: 8,
      sweep: null,
      forfeit: false,
    };
  };
  switch (scene) {
    case "write":
      return base;
    case "write2":
      return { ...base, round: 3, players: IDS.slice(0, 8), audience: [] };
    case "present":
      return { ...base, phase: "present", match: h2h("present", false), endsAt: 0 };
    case "vote":
      return { ...base, phase: "vote", match: h2h("vote", false), endsAt: phaseAt + 20_000 };
    case "result":
      return { ...base, phase: "result", match: h2h("result", false), endsAt: 0 };
    case "sweep":
      return { ...base, phase: "result", match: h2h("result", true), endsAt: 0 };
    case "fpresent":
      return { ...base, round: 3, phase: "present", match: finalMatch("present"), endsAt: 0 };
    case "fvote":
      return { ...base, round: 3, phase: "vote", match: finalMatch("vote"), endsAt: phaseAt + 40_000 };
    case "fresult":
      return { ...base, round: 3, phase: "result", match: finalMatch("result"), endsAt: 0 };
    case "scores":
      return { ...base, phase: "scores", endsAt: 0 };
    case "end":
      return {
        ...base,
        round: 3,
        phase: "end",
        endsAt: 0,
        winners: ["p2"],
        last: ["p4"],
        best: [
          { round: 1, final: false, prompt: { zh: "外星人来到地球后发的第一条朋友圈", en: "The first post aliens make after landing on Earth" }, text: "这里的人类会自己给自己拍照，还加滤镜", by: "p2", votes: 6, of: 6, sweep: true },
          { round: 2, final: false, prompt: { zh: "「在路上了」其实在哪", en: "Where \"on my way\" really is" }, text: "床上，但是坐起来了", by: "p1", votes: 5, of: 6, sweep: false },
        ],
        titles: { p2: "king", p1: "sweep", p0: "short", p3: "novel", p4: "crickets", p5: "stock" },
      };
    default:
      return base;
  }
}

const LONG = [
  "这是一个特别特别长的答案，因为有人就是不听劝，非要把八十个字全部写满才肯交给下一个人，写到最后连他自己都忘了题目是什么，真的很长",
  "Honestly I would rather walk home in the rain than explain this to my landlord",
  "哈",
  "Supercalifragilisticexpialidocious-donaudampfschifffahrtsgesellschaft",
  "🦆🦆🦆 鸭子，全是鸭子！！！",
  "No",
  "一句话说不清楚，两句话又太多，所以我决定用三句话，来回答这个其实根本没有人在乎答案的问题",
  "It's not a phase, Mom, it's a well-diversified portfolio of poor decisions",
];
/** The worst a table can do: the longest answers, names that don't fit, everyone writing. */
function worst(v: PunchView): PunchView {
  const text = (i: number) => LONG[i % LONG.length];
  const prompt = { zh: "半夜两点，亚历山德拉·冯·洪堡最想删掉的一段记忆，以及她为什么每次都偏偏在这个时候想起来", en: "At 2 a.m., the memory Alexandra von Humboldt would pay to delete, and why it only ever comes back right now" };
  const m = v.match && {
    ...v.match,
    prompt,
    answers: (v.match.final ? IDS : IDS.slice(0, 2)).map((id, i) => ({ ...(v.match!.answers[i] ?? v.match!.answers[0]), text: text(v.match!.final ? i : i + 6), ...(v.match!.answers[0].by ? { by: id } : {}) })),
  };
  return { ...v, players: IDS, audience: [], writing: IDS.slice(3), match: m, scores: Object.fromEntries(IDS.map((id, i) => [id, 12_850 - i * 1500])), before: Object.fromEntries(IDS.map((id, i) => [id, i * 900])), winners: IDS.slice(0, 3), last: ["p7"], best: v.best && [{ ...v.best[0], prompt, text: text(0) }], titles: v.titles && { p0: "king", p1: "sweep", p2: "crickets", p3: "novel", p4: "stock", p5: "support", p6: "steady", p7: "brief" } };
}
/** `votes=4,4,3,1,1,1`: the last round's hands (`votes=2,2` between two), for a look at a tie. */
function cast(v: PunchView, votes: number[]): PunchView {
  if (!v.match || v.phase !== "result") return v;
  return { ...v, match: { ...v.match, sweep: null, answers: v.match.answers.map((a, i) => ({ ...a, votes: votes[i] ?? 0, voters: IDS.filter((_, j) => j !== i).slice(0, votes[i] ?? 0) })) } };
}
/** `blank=1`: the second of the two left it blank. */
const blank = (v: PunchView): PunchView => (v.match && v.phase === "result" ? { ...v, match: { ...v.match, forfeit: true, sweep: null, answers: v.match.answers.map((a, i) => ({ ...a, text: i ? "" : a.text, votes: 0, voters: [], points: i ? 0 : 500 })) } } : v);
/** `gloss=1`: what the answers say in the other language. */
const GLOSS: Record<string, string> = {
  "这里的人类会自己给自己拍照，还加滤镜": "The humans here take photos of themselves. Then add filters",
  "Wi-Fi 密码到底是多少": "Seriously, what's the Wi-Fi password",
  "今晚没人喝醉，除了那盆绿萝": "Nobody got drunk tonight, except the houseplant",
  "我们又一次成功地没聊工作": "Once again, nobody talked about work",
  "披萨比人先到": "The pizza got here before the people",
  "Steve 的歌声，邻居的投诉": "Steve's singing, the neighbors' complaint",
  "一半的人在找手机": "Half of us were looking for our phones",
  "最后一个走的人负责关灯": "Last one out gets the lights",
  "床上，但是坐起来了": "In bed, but sitting up",
};
const glossed = (v: PunchView): PunchView => ({ ...v, match: v.match && { ...v.match, answers: v.match.answers.map((a) => ({ ...a, gloss: GLOSS[a.text] ?? (/[\u4e00-\u9fff]/.test(a.text) ? "What it says in English, and it goes on for as long as the answer itself does" : "它的中文意思，写得跟原来那句一样长") })) }, best: v.best?.map((b) => ({ ...b, gloss: GLOSS[b.text] })) });
/** `say=[["加钱","That'll cost extra"],["h h"]]`: these answers in place of the made-up ones, each with what it says in the other language. */
type Said = [text: string, gloss?: string][];
const saying = (v: PunchView, said: Said): PunchView => ({
  ...v,
  match: v.match && { ...v.match, answers: said.slice(0, v.match.final ? 8 : 2).map(([text, gloss], i) => ({ ...(v.match!.answers[i] ?? { ...v.match!.answers[0], ...(v.match!.answers[0].by ? { by: IDS[i] } : {}) }), text, gloss })) },
  best: v.best && said[0] ? [{ ...v.best[0], text: said[0][0], gloss: said[0][1] }] : v.best,
});
const HUGE = ["亚历山德拉·冯·洪堡", "Bartholomew J.", "小", "WWWWWWWWWWWW", "李", "🦄🦄🦄🦄", "Maximiliane", "阿不都热合曼·买买提"];

export function ShowPreview() {
  const { lang } = useStore();
  const params = new URLSearchParams(window.location.search);
  const scene = params.get("scene") ?? "present";
  const mode = (params.get("mode") as "tv" | "phone") ?? "tv";
  const t = Number(params.get("t") ?? 6);
  // `t`: seconds into the scene; `hold`: the clock stands still there (a picture of that moment)
  const [phaseAt] = useState(() => Date.now() - t * 1000);
  const hold = params.has("hold");
  const now = useCallback(() => (hold ? phaseAt + t * 1000 : Date.now()), [hold, phaseAt, t]);
  const bad = params.has("worst");
  const hands = params.get("votes");
  const none = params.has("blank");
  const both = params.has("gloss");
  const said = params.get("say");
  const v = useMemo(() => {
    const plain = bad ? worst(view(scene, phaseAt)) : view(scene, phaseAt);
    const it = said ? saying(plain, JSON.parse(said) as Said) : both ? glossed(plain) : plain;
    if (none) return blank(it);
    return hands ? cast(it, hands.split(",").map(Number)) : it;
  }, [scene, phaseAt, bad, hands, none, both, said]);
  const [counts, setCounts] = useState<number[]>(() => v.match?.answers.map(() => 0) ?? []);
  const [k, setK] = useState(1);
  useEffect(() => {
    if (mode !== "tv") return;
    const fit = () => setK(Math.min(window.innerWidth / 1600, window.innerHeight / 900));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [mode]);
  const who = (pid: string) => {
    const i = IDS.indexOf(pid);
    const name = (bad ? HUGE : NAMES)[i] ?? "?";
    return { name, face: (size: number) => <Avatar name={name} ac={i * 3} size={size} />, color: AV_COLORS[(i * 3) % AV_COLORS.length] };
  };
  const stage = <Stage v={v} who={who} now={now} mode={mode} sound={false} lang={lang} me={params.has("hands") ? null : "p0"} onVote={() => {}} tally={params.has("hands") && v.match ? { counts, of: v.match.final ? 5 : 4, set: setCounts } : undefined} />;
  if (mode === "phone") return <div className="screen">{stage}</div>;
  return (
    <div style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", background: "#07040a", overflow: "hidden" }}>
      <div style={{ width: 1600, height: 900, transform: `scale(${k})`, flex: "none" }}>{stage}</div>
    </div>
  );
}
