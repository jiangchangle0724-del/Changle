import { Crown, Eye, EyeOff, Flag, ImageDown, Layers, PenLine, Shuffle, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { seatColor } from "../../account/Avatar";
import { heatOf, packsFor, proveOf, type Pack } from "../../data/superlatives";
import { GameToy } from "../../games/GameToy";
import { GAME_BY_ID } from "../../games/registry";
import { Choice, Toggle } from "../../games/Setup";
import type { T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import { NetFrame } from "../../online/NetFrame";
import { useMay } from "../../online/may";
import { useCue, useRoom, useRoomEvent, useTicker } from "../../online/RoomContext";
import { Waiting } from "../../online/games/common";
import { usePlayers, useWatching } from "../../online/players";
import { HIDDEN, TOTALS } from "../../shared/engine/games/superlatives";
import type { Hat } from "../../shared/looks";
import type { SuperView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { tokenMs } from "../../ui/tokenTime";
import { piece, seatArt, warm, warmNight } from "./art";
import { hostTalks, letHostTalk, useNightHost } from "./host";
import { bestOf, lastTitles, type Won } from "./last";
import { meet, metLately } from "./met";
import { useFreshTapGuard, useTopOfMoment } from "./moment";
import { Cast } from "./night/Cast";
import { Envelope, SlipBack, type EnvelopeHandle } from "./night/Envelope";
import { hatArt } from "./night/Hat";
import { House, KINDS, type HouseHandle } from "./night/House";
import { Sign } from "./night/Sign";
import { SlipTitle, SlipWinner } from "./night/Slip";
import { Theatre, type Scene } from "./night/Theatre";
import type { WinnerHandle, WinnerStar } from "./night/Winner";
import { OursPill, OursRow, OursSheet } from "./Ours";
import { useOursAi } from "./oursAi";
import { Packs, packsSay } from "./Packs";
import { PosterSheet } from "./PosterSheet";
import { Offer, ProveScene, proveWords } from "./Prove";
import { Retune, samePacks, type Taste } from "./Retune";
import { modeName, modeNote, Rules } from "./Rules";
import { useSeatMemory } from "./seats";
import { play } from "./sounds";
import { askLine, drinksFor, FinaleScene, hitBy, Named, payLine, Said, tellTitle, Told, WinScene } from "./parts";
import { onward, Parting, WrapRow } from "./Wrap";
import "../../games/GameShell.css";
import "../../styles/party.css";

/** ms between two places of the presenter's finger sent to the others */
const PULL_EVERY = 80;
/** a presenter who hasn't touched the envelope by now has put the phone down: the host may open it */
const HELP_AFTER = 7000;

/** Whole seconds to a moment on the room's clock; null when there is none. */
function useLeft(endsAt: number, on: boolean): number | null {
  const { now } = useRoom();
  useTicker(on && endsAt > 0, 250);
  return on && endsAt > 0 ? Math.max(0, Math.ceil((endsAt - now()) / 1000)) : null;
}

/**
 * Everyone on their own phone. The vote is theirs alone; then one of them, a different one each time, pulls
 * the winner out of the envelope and the card comes up on every phone as it does under that finger; the
 * winner stands there and the rest throw things at them by tapping. The host's phone has the show's buttons.
 */
export function NetSuper({ v, onLeave }: { v: SuperView; onLeave: () => void }) {
  const { me, isHost, g, now, room } = useRoom();
  const { quiet: shh } = useMay();
  const { lang, family, sound } = useStore();
  const zh = lang === "zh";
  const tr = (t: T) => (zh ? t.zh : t.en);
  const pen = usePenaltyText();
  // who votes and who can win: the players (someone just watching does neither)
  const players = usePlayers();
  const watching = useWatching();
  // (a seat that left mid-award keeps its name and colour: the room alone would say "?")
  const { seat, name, gone } = useSeatMemory();
  const star = (id: string): WinnerStar => {
    const s = seat(id);
    return { id, name: name(id), color: s ? seatColor(s) : 0, hat: s?.h, seat: s };
  };
  const cast = players.map((p) => star(p.id));
  const you = { id: me, label: zh ? "你" : "You" };
  const and = (ids: string[]) => ids.map((id) => (id === me ? you.label : name(id))).join(zh ? "、" : " & ");
  // (the big screen plays the show when there is one: a room full of phones doesn't play it again)
  const tv = (room?.screens ?? 0) > 0;

  const [settings, setSettings] = useState(false);
  /** the host's packs and way to play, in the middle of the night or at its end */
  const [retune, setRetune] = useState(false);
  /** AI 写你们的奖: the host says a line about each of them, and what comes of it goes to the table */
  const ai = useOursAi(isHost);
  const [asking, setAsking] = useState(false);
  /** the host has tapped 收场 once: their foot asks whether the photograph really is next */
  const [sure, setSure] = useState(false);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  /** paranoia: the name about to be said out loud */
  const [saying, setSaying] = useState<string | null>(null);
  /** whose picture the sheet shows; "" is everyone's */
  const [poster, setPoster] = useState<string | null>(null);

  const body = useRef<HTMLDivElement>(null);
  const moment = `${v.phase}:${v.ballot}`;
  useTopOfMoment(moment, body);
  // (what comes next stands where the finger just was: a quick second tap must not cast a vote or skip an award)
  const { fresh, guard } = useFreshTapGuard(`${moment}:${v.stampAt ? 1 : 0}${sure ? "?" : ""}${v.real === "on" ? "!" : ""}`);
  useEffect(() => {
    setWriting(false);
    setSaying(null);
    setSure(false);
  }, [moment]);
  useCue(v.phase === "vote", () => sfx.pop());

  // the host's family mode goes with the table: no 18+ pack, no titles about drinking
  useEffect(() => {
    if (isHost && v.phase === "setup" && v.family !== undefined && v.family !== family) g("config", { family });
  }, [isHost, v.phase, v.family, family, g]);
  // (so does the host's switch for the voice: the big screen is told too)
  const [talks, setTalks] = useState(hostTalks);
  useEffect(() => {
    if (isHost && v.quiet !== undefined && v.quiet === talks) g("config", { quiet: !talks });
  }, [isHost, v.quiet, talks, g]);

  // the pictures of the next moment are asked for in this one
  const colors = cast.map((s) => s.color).join();
  useEffect(() => {
    ["stage-tall", "sign", "sign-0", "sign-1", "drape"].forEach((n) => warm(piece(n)));
    colors.split(",").forEach((c) => (["idle", "wow", "cheer"] as const).forEach((m) => warm(seatArt(Number(c), m))));
  }, [colors]);
  const hats = cast.map((s) => s.hat ?? "").join();
  useEffect(() => hats.split(",").forEach((h) => h && warm(hatArt(h as Hat))), [hats]);
  useEffect(() => {
    if (v.phase !== "setup" && colors) warmNight(colors.split(",").map(Number));
  }, [v.phase, colors]);

  /* ---------------------------------------------------------------- the envelope, and what flies */
  const envelope = useRef<EnvelopeHandle>(null);
  const winner = useRef<WinnerHandle>(null);
  const house = useRef<HouseHandle>(null);
  const opens = v.phase === "open" && v.opener === me;
  const pulled = useRef(0);
  /** how far tonight's envelope is: its seal broken, its card out (the presenter reads it to the table) */
  const [step, setStep] = useState<"" | "seal" | "card">("");
  // (one voice in the room: the big screen's, or else this phone's when it is the host's)
  const mc = useNightHost(v, isHost && !tv && sound && talks, lang, step !== "");
  const pull = (p: number) => {
    const t = performance.now();
    if (p < 1 && t - pulled.current < PULL_EVERY) return;
    pulled.current = t;
    g("pull", { p: Math.round(p * 100) / 100 });
  };
  useRoomEvent((e) => {
    if (e.k !== "fx" || !e.pid || e.pid === me || !e.data) return;
    if (e.fx === "pull") {
      pulled.current = performance.now();
      envelope.current?.follow(e.data[0] / 100);
      if (e.data[0] > 0) setStep((s) => s || "seal");
    }
    if (e.fx === "throw") house.current?.toss(e.pid, KINDS[e.data[0]] ?? "rose");
  });
  const [help, setHelp] = useState(false);
  useEffect(() => {
    setHelp(false);
    setStep("");
    if (v.phase !== "open" || !isHost || v.opener === me) return;
    // (counted from the last time their finger moved: a presenter teasing the table isn't one who has gone)
    pulled.current = performance.now();
    const t = window.setInterval(() => setHelp(performance.now() - pulled.current > HELP_AFTER), 500);
    return () => window.clearInterval(t);
  }, [v.phase, v.opener, isHost, me]);

  /* ---------------------------------------------------------------- the clock and the stamp */
  // The host moves on once the moment's stamp has landed (the rooms server turns an earlier tap away):
  // until then the button calls the stamp.
  const [due, setDue] = useState(false);
  useEffect(() => {
    const left = v.stampAt ? v.stampAt - now() : 0;
    setDue(left > 0);
    if (left <= 0) return;
    const t = window.setTimeout(() => setDue(false), left + 150);
    return () => window.clearTimeout(t);
  }, [v.stampAt, now]);
  const left = useLeft(v.endsAt, v.phase === "vote" || v.phase === "ask" || v.phase === "dare");
  const voted = v.voted.filter((id) => players.some((p) => p.id === id));
  const hurry = v.phase === "vote" && !v.myVote && !watching && left !== null && left > 0 && left <= 5;
  useEffect(() => {
    if (hurry && left) sfx.countdown(left);
  }, [hurry, left]);

  /* ---------------------------------------------------------------- the scene */
  const reads = v.asker === me && (v.phase === "ask" || v.phase === "dare" || v.phase === "peek");
  const shut = v.phase === "setup";
  const wasShut = useRef(shut);
  const late = wasShut.current ? 0.3 : 0;
  useEffect(() => {
    wasShut.current = shut;
  });
  const peeks = v.phase === "peek" && !!v.seen && v.named === me;
  const scene: Scene = shut ? "wait" : v.phase === "vote" || (v.phase === "ask" && reads) ? "ballot" : v.phase === "open" || peeks ? "open" : v.phase === "reveal" ? "win" : v.phase === "ceremony" ? "photo" : "hush";
  const canChange = (v.phase === "vote" && isHost) || (v.phase === "ask" && (reads || isHost) && reads);
  const second = v.custom || v.title.zh === HIDDEN.zh ? undefined : zh ? v.title.en : v.title.zh;

  // (this phone has met these titles: the next night it hosts starts with others. 偷偷问 gives its own away at the end)
  const met = v.phase === "setup" ? "" : v.title.zh;
  useEffect(() => {
    if (met) meet(v.title);
    if (v.phase === "ceremony") Object.values(v.awards).flat().forEach(meet);
  }, [met, v.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // the photograph: everyone at the table, and whoever left with a trophy
  const ids = [...players.map((p) => p.id), ...gone(Object.keys(v.awards).filter((id) => v.awards[id].length > 0))];
  const awards: Record<string, Won[]> = useMemo(() => Object.fromEntries(Object.entries(v.awards).map(([id, list]) => [id, list.map((a) => ({ ...a, by: a.by ? name(a.by) : undefined }))])), [v.awards]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = v.phase === "ceremony" ? lastTitles({ ids, awards, hits: v.hits, nods: v.nods ?? {}, threw: v.threw ?? {}, proved: v.proved, rounds: v.round }) : {};
  const best = bestOf({ ids, awards });

  /* ---------------------------------------------------------------- the foot: this phone's one or two buttons, or who everyone waits for */
  const btn = (label: ReactNode, run: () => void, o: { off?: boolean; ghost?: boolean; cls?: string } = {}) => (
    <button type="button" className={`btn ${o.ghost ? "btn-ghost" : "btn-primary"} btn-lg ${o.cls ?? ""}`} disabled={o.off} aria-disabled={fresh} onClick={guard(() => afterTap(run))}>
      {label}
      <Tick />
    </button>
  );
  const crowned = (label: ReactNode) => (
    <>
      <Crown size={18} strokeWidth={2.4} aria-hidden="true" /> {label}
    </>
  );
  // (between two awards: the next one can come from other packs, or be chosen another way)
  const tune = btn(<SlidersHorizontal size={20} aria-label={zh ? "题库和玩法" : "Packs and mode"} />, () => setRetune(true), { ghost: true, cls: "aw-step-back" });
  const on: Taste = { packs: v.packs.length ? (v.packs as Pack[]) : packsFor(!!v.family), mode: v.mode === "whisper" ? "whisper" : "secret" };
  const spoken = (to: Taste) => ({ packs: to.packs, mode: to.mode === "whisper" ? "whisper" : "vote" });
  const missing = players.filter((p) => !voted.includes(p.id));
  /** 来真的: what whoever won this title can do about it, and whether that is still open */
  const dare = v.phase === "reveal" && !v.custom && !v.ours ? proveOf(v.title) : null;
  const real = dare && (v.real === "asked" || v.real === "on") ? v.real : null;
  /** AI 写你们的奖: who the award on the stage was written about, once it has been told; `riddle`: it hasn't yet */
  const about = v.phase === "reveal" ? (v.about ?? null) : null;
  const riddle = v.phase === "reveal" && v.ours === "one" && !about && due;
  const drinks = drinksFor(v.winners, about);
  const lastOne = v.round >= v.total;
  // 收场: the photograph before the last award, from the host's phone, once there is an award to show for it
  const given = v.phase === "vote" || v.phase === "ask" ? v.round - 1 : v.round;
  const wrap = () => {
    setRetune(false);
    g("photo");
  };
  const wrapping = isHost && v.phase !== "setup" && v.phase !== "ceremony" && given > 0 && given < v.total ? { zh, given, left: v.total - given, go: wrap } : null;
  /** between two awards, on the host's phone: other packs, 收场, or on */
  const between = (go: ReactNode) => onward({ btn, zh, sure, ask: () => setSure(true), go: crowned(go), next: () => g("next"), off: due, wrap, before: tune });
  const foot: { line?: ReactNode; actions?: ReactNode } = (() => {
    switch (v.phase) {
      case "setup":
        return isHost ? { actions: btn(zh ? "开始颁奖" : "Start the show", () => g("start", { met: metLately() })) } : { line: <Waiting>{zh ? "主人在后台准备，马上开场" : "The host is backstage. It starts in a moment"}</Waiting> };
      case "vote":
        return {
          line:
            isHost && voted.length > 0 && missing.length > 0 && (v.myVote || watching) ? undefined : v.myVote || watching ? (
              <Waiting>
                {missing.length === 0 ? (zh ? "投完了" : "All in") : missing.length <= 3 ? (zh ? `就等 ${missing.map((p) => (p.id === me ? "你" : p.name)).join("、")}` : `Waiting for ${missing.map((p) => (p.id === me ? "you" : p.name)).join(", ")}`) : zh ? `投了 ${voted.length} / ${players.length}` : `${voted.length} of ${players.length} voted`}
              </Waiting>
            ) : (
              <p className="aw-foot-note">{zh ? "只有你自己知道投了谁" : "Nobody will know who you picked"}</p>
            ),
          actions: isHost && voted.length > 0 && missing.length > 0 && (v.myVote || watching) ? btn(crowned(zh ? `投了 ${voted.length}/${players.length}，不等了，开奖` : `${voted.length} of ${players.length} in. Open it now`), () => g("reveal"), { ghost: true }) : undefined,
        };
      case "open":
        if (opens && !step) return { actions: btn(zh ? "拆开" : "Open it", () => envelope.current?.open(), { ghost: true }) };
        if (opens && step === "card") return { line: <p className="aw-foot-note is-loud">{zh ? "大声念出来！" : "Read it out loud!"}</p> };
        if (help) return { actions: btn(crowned(zh ? `帮 ${name(v.opener ?? "")} 拆开` : `Open it for ${name(v.opener ?? "")}`), () => g("open"), { ghost: true }) };
        return { line: step ? <p className="aw-foot-note is-loud">{zh ? "得奖的是……" : "And the award goes to…"}</p> : <Waiting>{zh ? `${name(v.opener ?? "")} 正在开奖` : `${name(v.opener ?? "")} has the envelope`}</Waiting> };
      case "reveal":
        if (real && (isHost || v.winners.includes(me))) {
          const say = proveWords(zh, pen.isCustom, v.winners.includes(me));
          return {
            actions: (
              <>
                {btn(real === "on" ? say.failed : say.no, () => g("real", { yes: false }), { ghost: true })}
                {btn(real === "on" ? say.done : say.yes, () => g("real", { yes: true }))}
              </>
            ),
          };
        }
        if (real) return { line: <Waiting>{real === "on" ? (zh ? `看 ${and(v.winners)} 的！` : `Over to ${and(v.winners)}!`) : zh ? `${and(v.winners)} 敢不敢来真的？` : `Will ${and(v.winners)} prove it?`}</Waiting> };
        if (isHost)
          return {
            actions: riddle ? (
              btn(crowned(zh ? "写的到底是谁？" : "Who was it about?"), () => g("tell"))
            ) : due ? (
              btn(crowned(payLine(and(drinks), drinks.length, zh, pen.isCustom)), () => g("toast"))
            ) : lastOne ? (
              btn(crowned(zh ? "全场大合照" : "The group photo"), () => g("next"))
            ) : (
              between(zh ? "下一个奖" : "Next award")
            ),
          };
        return { line: v.winners.includes(me) ? <p className="aw-foot-note is-loud">{zh ? "轮到你说两句" : "The floor is yours"}</p> : <Waiting>{watching ? (zh ? "等主人颁下一个奖" : "Waiting for the host") : zh ? "点屏幕，往台上扔东西" : "Tap the screen to throw things"}</Waiting> };
      case "ask":
        return reads
          ? { actions: btn(saying ? (zh ? `说出来了：${name(saying)}！` : `Said it: ${name(saying)}!`) : zh ? "先点一个人" : "Pick someone first", () => saying && g("name", { target: saying }), { off: !saying }) }
          : { line: <Waiting>{zh ? `等 ${name(v.asker ?? "")} 大声点名` : `Waiting for ${name(v.asker ?? "")} to name someone`}</Waiting> };
      case "dare":
        return v.named === me
          ? {
              actions: (
                <>
                  {btn(
                    <>
                      <EyeOff size={18} aria-hidden="true" /> {zh ? "不看" : "Pass"}
                    </>,
                    () => g("peek", { yes: false }),
                    { ghost: true },
                  )}
                  {btn(
                    <>
                      <Eye size={18} aria-hidden="true" /> {pen.line({ zh: "喝一口看题", en: "I'll drink" }, { zh: "受罚看题", en: "I'll pay" })}
                    </>,
                    () => g("peek", { yes: true }),
                  )}
                </>
              ),
            }
          : { line: <Waiting>{zh ? `看 ${name(v.named ?? "")} 敢不敢` : `Will ${name(v.named ?? "")} dare?`}</Waiting> };
      case "peek":
        if (!isHost) return { line: <Waiting>{zh ? "等主人翻到下一题" : "Waiting for the host"}</Waiting> };
        if (lastOne) return { actions: btn(crowned(zh ? "全场大合照" : "The group photo"), () => g("next"), { off: due }) };
        return { actions: between(askLine(name(v.named ?? ""), zh, v.named === me)) };
      default: {
        const photo = btn(
          <>
            <ImageDown size={18} aria-hidden="true" /> {zh ? "存合照" : "Photo"}
          </>,
          () => setPoster(""),
          { ghost: isHost },
        );
        if (!isHost) return { actions: photo };
        return {
          actions: (
            <>
              {photo}
              {due ? btn(pen.line({ zh: "全场干杯", en: "Cheers, all" }, { zh: "全场一起来", en: "All together" }), () => g("toast")) : btn(zh ? "再来几个奖" : "More awards", () => setRetune(true))}
            </>
          ),
        };
      }
    }
  })();

  /** (from another sheet, which goes first) */
  const askAbout = (leave: () => void) => {
    leave();
    window.setTimeout(() => setAsking(true), tokenMs("--dur-exit") + 20);
  };
  // (who it was about is out: heard where the show is heard)
  useCue(!!about, () => tellTitle(hitBy(v.winners, about), tv));

  const says = [modeName(v.mode === "whisper" ? "whisper" : "secret", zh), zh ? `${v.total} 个奖` : `${v.total} awards`, packsSay(v.packs, !!v.family, zh)].join(" · ");
  const status =
    v.phase === "setup" ? null : zh ? (
      `第 ${v.round} / ${v.total} 个奖`
    ) : (
      <>
        <span className="aw-head-word">Award </span>
        {`${v.round} of ${v.total}`}
      </>
    );

  const announcer = (
    <Toggle
      label={zh ? "主持人念称号" : "Announcer"}
      note={[
        tv ? (zh ? "从大屏幕出声，" : "On the big screen: ") : zh ? "从你这部手机出声，" : "From this phone: ",
        heatOf(v.packs) ? (zh ? "18+ 的称号也大声念" : "reads the 18+ titles out loud too") : zh ? "念给大家听" : "reads every title out",
      ].join("")}
      on={talks}
      onChange={(on) => (letHostTalk(on), setTalks(on))}
    />
  );

  return (
    <NetFrame
      title={GAME_BY_ID.superlatives.name}
      center={
        <span className={`aw-head ${zh ? "" : "is-en"}`}>
          <strong>{tr(GAME_BY_ID.superlatives.name)}</strong>
          <small className="tabular">
            {status ?? (zh ? GAME_BY_ID.superlatives.name.en : GAME_BY_ID.superlatives.name.zh)}
            {left !== null && <b className={left <= 5 ? "is-late" : ""}>{zh ? `${left} 秒` : `${left}s`}</b>}
          </small>
        </span>
      }
      rules={<Rules zh={zh} custom={pen.isCustom} net real={v.packs.includes("extreme")} ours={!!v.made || !!v.ours} />}
      onLeave={onLeave}
      dock={false}
      follow={false}
      parting={wrapping ? (close) => <Parting {...wrapping} go={() => (close(), wrap())} /> : undefined}
    >
      <Theatre scene={scene} heat={heatOf(v.packs)} shut={shut} inner={body} quiet={tv}>
        {v.phase === "setup" && (
          <div className="aw-wait">
            <GameToy id="superlatives">{v.mode === "whisper" ? modeNote("whisper", zh, pen.isCustom) : zh ? "在自己手机上偷偷投票，再轮流上台拆信封颁奖" : "Vote in secret on your own phone, then take turns opening the envelopes"}</GameToy>
            {isHost && <OursPill ai={ai} zh={zh} waiting={v.made ?? 0} onOpen={() => setAsking(true)} />}
          </div>
        )}

        {(v.phase === "vote" || v.phase === "open" || (v.phase === "ask" && reads) || v.phase === "dare" || (v.phase === "peek" && !peeks) || (v.phase === "ask" && !reads)) && (
          <Sign
            className={v.phase === "open" ? "is-small" : ""}
            late={late}
            main={tr(v.title)}
            second={second}
            onDown={() => (!tv && play("sign"), mc.announce())}
            under={
              canChange && (
                <div className="aw-tags">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => g("skip")}>
                    <Shuffle size={15} aria-hidden="true" />
                    {zh ? "换一个" : "Another"}
                    <Tick />
                  </button>
                  {v.ours ? (
                    // (not one to play: it goes, and we hear about it. Only its words do)
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => (ai.report(v.title), g("skip"))}>
                      <Flag size={15} aria-hidden="true" />
                      {zh ? "不合适" : "Not OK"}
                      <Tick />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" aria-expanded={writing} onClick={() => setWriting((w) => !w)}>
                      <PenLine size={15} aria-hidden="true" />
                      {zh ? "自己出" : "Write one"}
                      <Tick />
                    </button>
                  )}
                  {isHost && (
                    <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="dialog" onClick={() => setRetune(true)}>
                      <Layers size={15} aria-hidden="true" />
                      {zh ? "换题库" : "Packs"}
                      <Tick />
                    </button>
                  )}
                </div>
              )
            }
          />
        )}
        {canChange && writing && (
          <form
            className="field aw-write"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              g("custom", { text: text.trim() });
              setText("");
              setWriting(false);
            }}
          >
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={30} aria-label={zh ? "自己出一个称号" : "Your own title"} placeholder={zh ? "比如：今晚最会点歌" : "e.g. Best playlist tonight"} autoFocus />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>
              {zh ? "用这个" : "Use it"}
            </button>
          </form>
        )}

        {v.phase === "vote" && (
          <>
            <p className="aw-ask">{watching ? (zh ? "大家在自己手机上投票" : "Everyone is voting on their own phone") : v.myVote ? (zh ? `投给了 ${name(v.myVote)}，开奖前还能改` : `You picked ${name(v.myVote)}. You can still change it`) : v.ours === "one" ? (zh ? "写的是你们当中一个人，是谁？" : "It was written about one of you. Who?") : zh ? "这个奖给谁？" : "Who gets it?"}</p>
            <div className="aw-gap" />
            <Cast
              people={cast}
              you={you}
              done={voted}
              picked={v.myVote ? [v.myVote] : []}
              off={me}
              label={zh ? "投给谁" : "Your vote"}
              onPick={
                watching
                  ? undefined
                  : (id) =>
                      guard(() => {
                        // (the ballot's number goes with it: a vote on an older ballot is dropped)
                        g("vote", { target: id, ballot: v.ballot });
                        sfx.tap();
                        haptic(10);
                      })()
              }
            />
          </>
        )}

        {v.phase === "open" && (
          <Envelope
            key={`${v.round}:${v.opener}`}
            ref={envelope}
            held={!opens}
            quiet={tv || !opens}
            label={zh ? "装着得奖人的信封" : "The winner's envelope"}
            hint={opens ? (zh ? "你来开奖！往上拉" : "It's yours to open. Pull it up") : undefined}
            card={opens && v.winners.length ? <SlipWinner stars={v.winners.map(star)} names={and(v.winners)} title={tr(v.title)} /> : <SlipBack />}
            // (only the presenter has the name yet: time to say it, before it is on every phone)
            hold={2200}
            onPull={pull}
            onStep={setStep}
            onOut={opens ? () => g("open") : undefined}
          />
        )}

        {real === "on" && dare && (
          <ProveScene stars={v.winners.map(star)} names={and(v.winners)} dare={dare} zh={zh} handle={winner}>
            <House
              key={v.round}
              ref={house}
              people={cast.filter((s) => !v.winners.includes(s.id))}
              target={winner}
              only={watching || v.winners.includes(me) ? "" : me}
              label={zh ? "往台上扔东西" : "Throw something at the stage"}
              quiet={tv}
              shh={shh}
              onToss={(_, kind) => g("throw", { kind: KINDS.indexOf(kind) })}
            />
          </ProveScene>
        )}
        {v.phase === "reveal" && v.counts && real !== "on" && (
          <WinScene
            winners={v.winners.map(star)}
            names={v.winners.length === 1 && v.winners[0] === me ? (zh ? "就是你！" : "It's you!") : and(v.winners)}
            title={tr(v.title)}
            handle={winner}
            quiet={tv}
            again={about ?? ""}
            said={
              <>
                {about ? <Told zh={zh} name={name(about)} hit={hitBy(v.winners, about)} you={about === me} /> : <Said zh={zh} winners={v.winners} counts={v.counts} voted={v.voted} streak={v.streak} name={name} />}
                {real === "asked" && dare && <Offer dare={dare} zh={zh} />}
              </>
            }
          >
            <House
              key={v.round}
              ref={house}
              people={cast.filter((s) => !v.winners.includes(s.id))}
              target={winner}
              only={watching || v.winners.includes(me) ? "" : me}
              pad={!watching && !v.winners.includes(me)}
              caught={about}
              label={zh ? "往台上扔东西" : "Throw something at the stage"}
              quiet={tv}
              shh={shh}
              onToss={(_, kind) => g("throw", { kind: KINDS.indexOf(kind) })}
            />
          </WinScene>
        )}

        {v.phase === "ask" && reads && (
          <>
            <p className="aw-ask">{saying ? (zh ? `大声说出来：${name(saying)}！` : `Say it out loud: ${name(saying)}!`) : zh ? "只有你看得到。最像谁？" : "Only you can see this. Who does it fit?"}</p>
            <div className="aw-gap" />
            <Cast people={cast} you={you} picked={saying ? [saying] : []} off={me} label={zh ? "点谁的名" : "Who do you name"} onPick={(id) => (sfx.tap(), haptic(8), setSaying(id))} />
          </>
        )}
        {v.phase === "ask" && !reads && v.asker && <Named star={star(v.asker)} lead={zh ? "正在偷偷看题的是" : "Reading the title alone:"} name={name(v.asker)} />}
        {(v.phase === "dare" || (v.phase === "peek" && !peeks)) && v.named && (
          <Named
            star={star(v.named)}
            mood="wow"
            lead={zh ? `${v.asker === me ? "你" : name(v.asker ?? "")} 说的是` : `${v.asker === me ? "You said" : `${name(v.asker ?? "")} says`}`}
            name={zh ? `${and([v.named])}！` : `${and([v.named])}!`}
            line={
              v.phase === "dare"
                ? v.named === me
                  ? pen.line({ zh: "想知道题目吗？喝一口就给你看", en: "Want to know the title? Drink and it's yours" }, { zh: "想知道题目吗？受罚就给你看", en: "Want to know the title? Pay up and it's yours" })
                  : reads
                    ? zh
                      ? "题目只有你知道，先别说"
                      : "Only you know the title. Keep it to yourself"
                    : undefined
                : v.seen
                  ? reads
                    ? zh
                      ? "TA看过题了，你们俩知道就行"
                      : "They saw it. Now it's the two of you"
                    : zh
                      ? "TA看过题了。想知道？问TA"
                      : "They saw it. Want to know? Ask them"
                  : zh
                    ? "不想知道也行，最后大合照时揭晓"
                    : "Fair enough. It comes out with the group photo"
            }
          />
        )}
        {peeks && <Envelope key={`peek-${v.round}`} label={zh ? "装着题目的信封，往上拉开" : "The title's envelope: pull the card up"} hint={zh ? "往上拉，偷偷看" : "Pull it up and peek"} card={<SlipTitle main={tr(v.title)} second={second} />} />}

        {v.phase === "ceremony" && <FinaleScene people={ids.map(star)} last={last} awards={awards} best={best} tr={tr} zh={zh} onPick={setPoster} quiet={tv} />}
        {v.phase === "ceremony" && <PosterSheet open={poster !== null} who={poster || null} onWho={(id) => setPoster(id ?? "")} onClose={() => setPoster(null)} night={{ year: v.packs.includes("year"), lang: zh ? "zh" : "en", people: ids.map(star), titles: last, awards, best }} mode="net" />}
      </Theatre>

      <div className="game-foot aw-foot">
        {v.phase === "setup" &&
          (isHost ? (
            <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSettings(true)}>
              <SlidersHorizontal aria-hidden="true" />
              <span className="game-setup-says">{says}</span>
              <span className="game-setup-change">{zh ? "换" : "Change"}</span>
            </button>
          ) : (
            <p className="aw-foot-note">{says}</p>
          ))}
        {foot.line}
        {foot.actions && <div className="game-actions">{foot.actions}</div>}
      </div>
      <Sheet
        open={settings && isHost && v.phase === "setup"}
        onClose={() => setSettings(false)}
        lang={lang}
        gel={GAME_BY_ID.superlatives.gel}
        title={zh ? "这局怎么玩" : "This game"}
        footer={
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setSettings(false)}>
            {zh ? "好了" : "Done"}
          </button>
        }
      >
        <div className="game-setup-body">
          <Choice
            label={zh ? "怎么评" : "How to choose"}
            value={v.mode === "whisper" ? "whisper" : "secret"}
            onPick={(m) => g("config", { mode: m === "whisper" ? "whisper" : "vote" })}
            note={modeNote(v.mode === "whisper" ? "whisper" : "secret", zh, pen.isCustom, true)}
            options={(["secret", "whisper"] as const).map((m) => ({ value: m, label: modeName(m, zh) }))}
          />
          <Choice label={zh ? "几个奖" : "How many awards"} value={v.total} onPick={(n) => g("config", { total: n })} options={TOTALS.map((n) => ({ value: n, label: n }))} />
          <Packs family={!!v.family} picked={v.packs as Pack[]} onChange={(packs) => g("config", { packs })} />
          <OursRow ai={ai} zh={zh} waiting={v.made ?? 0} onOpen={() => askAbout(() => setSettings(false))} />
          {announcer}
        </div>
      </Sheet>
      <Retune
        open={retune && isHost && v.phase !== "setup"}
        now={on}
        modes={["secret", "whisper"]}
        net
        family={!!v.family}
        when={v.phase === "ceremony" ? undefined : v.phase === "ask" || (v.phase === "vote" && !v.voted.length) ? (zh ? "这个奖还没评，换了马上生效" : "Nobody has picked yet. It takes over right away") : zh ? "从下一个奖开始换" : "From the next award on"}
        more={
          v.phase === "ceremony"
            ? (to, n) => {
                setRetune(false);
                track("again", "superlatives", tv ? "tv" : "net");
                g("more", { n, ...spoken(to) });
              }
            : undefined
        }
        onDone={(to) => {
          setRetune(false);
          if (to.mode !== on.mode || !samePacks(to.packs, on.packs)) g("config", spoken(to));
        }}
        onClose={() => setRetune(false)}
        ours={(leave) => <OursRow ai={ai} zh={zh} waiting={v.made ?? 0} onOpen={() => askAbout(leave)} />}
      >
        {announcer}
        {wrapping && <WrapRow {...wrapping} />}
      </Retune>
      <OursSheet
        open={asking && isHost}
        onClose={() => {
          setAsking(false);
          // (at the end of the night: back to how many more)
          if (v.phase === "ceremony" && v.made) window.setTimeout(() => setRetune(true), tokenMs("--dur-exit") + 20);
        }}
        ai={ai}
        people={cast}
        zh={zh}
        family={!!v.family}
        spicy={heatOf(v.packs) > 0}
        onTitles={(made, spoken) => {
          g("made", { titles: made });
          // (before the show: everybody who was spoken of gets one)
          const enough = TOTALS.find((n) => n >= spoken) ?? v.total;
          if (v.phase !== "setup" || enough <= v.total) return;
          g("config", { total: enough });
          return enough;
        }}
        go={v.phase === "setup" && players.length >= 3 ? () => g("start", { met: metLately() }) : undefined}
      />
    </NetFrame>
  );
}
