import { ExternalLink, Hand, MessageCircleOff, Mic } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { GAME_BY_ID } from "../../../games/registry";
import { confetti } from "../../../lib/confetti";
import { askWhere, hereOffset } from "../../../lib/here";
import { haptic } from "../../../lib/sfx";
import { useMay } from "../../../online/may";
import { useRoom, useTicker } from "../../../online/RoomContext";
import { midnightSoon } from "../../../shared/dj/midnight";
import { sideOf } from "../../../shared/dj/relay";
import type { DjView, ReqView } from "../../../shared/protocol";
import { useStore } from "../../../store";
import { colorOf } from "../crowd/who";
import { useMeter } from "../meter";
import { PREVIEW_MS, useMidnight } from "../midnight/clock";
import { MidnightPhone } from "../midnight/PhoneMidnight";
import { useDjNames } from "../names";
import { nowOf } from "../now";
import { RelayCard } from "../relay/RelayCard";
import { RelayPad } from "../relay/RelayPad";
import { RelaySetup } from "../relay/RelaySetup";
import { L, RELAY_NAME, sideName } from "../relay/words";
import { useTint } from "../tint";
import { Toy } from "../toys";
import { AskedCard, SongSheet } from "./AskedCard";
import { useAsk } from "./ask";
import { useBeat, useBeatStyle } from "./beat";
import { Composer } from "./DanmuPad";
import { GiftSheet } from "./GiftFields";
import { NeedSheet } from "./NeedSheet";
import { PlanSheet } from "./PlanSheet";
import { NoTv } from "./NoTv";
import { PartySheet } from "./PartySheet";
import { DancerCard } from "./DancerCard";
import { Dock, NowSheet, type Tab } from "./Player";
import { QueueList } from "./QueueList";
import { SongBox } from "./SongBox";
import { SoundBoard } from "./SoundBoard";
import { canTeach, StepCard, StepSheet } from "./StepPad";
import { TossPad } from "./TossPad";
// the design tokens (docs/DESIGN.md) aren't loaded site-wide yet: the deck brings them (same values as global.css)
import "../../../styles/tokens.css";
import "../../../styles/dj-deck.css";
import "../../../styles/dj-remote.css";
import "../../../styles/dj-relay.css";

export type { G } from "./ask";

/** The TV gone this long, and the phones say so. */
const TV_GONE_MS = 5000;

/** True while `on`, and for `ms` after. */
function useStays(on: boolean, ms: number): boolean {
  const [stays, setStays] = useState(on);
  useEffect(() => {
    if (on) {
      setStays(true);
      return;
    }
    const t = window.setTimeout(() => setStays(false), ms);
    return () => window.clearTimeout(t);
  }, [on, ms]);
  return on || stays;
}

/**
 * 打碟 on a phone (Dec 21, made over; before, one page three screens long): three tabs at the thumb,
 * 点歌 (songs one tap away), 歌单 (what's coming) and 气氛 (faces, lines, photos and sounds onto the TV),
 * the player always over them. The page takes the colour of the song playing, with the TV.
 */
export function DeckPad({ v }: { v: DjView }) {
  const { g, me, room, isHost, code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const nameOf = useDjNames(zh);
  const { quiet } = useMay();
  const live = v.phase !== "wait" && v.phase !== "end";
  const gel = GAME_BY_ID.dj.gel;
  // (the 歌单's order: one player's two songs 10 minutes apart)
  useTicker(live, 4000);
  const ask = useAsk({ v, me, g, code });

  const [tab, setTab] = useState<Tab>("songs");
  // each tab keeps its place on the page
  const places = useRef<Record<Tab, number>>({ songs: 0, queue: 0, vibe: 0 });
  const go = (t: Tab) => {
    if (t === tab) {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      return;
    }
    places.current[tab] = window.scrollY;
    ask.dismiss();
    setTab(t);
  };
  useLayoutEffect(() => {
    window.scrollTo(0, places.current[tab]);
  }, [tab]);

  const [sheet, setSheet] = useState<"now" | "party" | "plan" | "relay" | "step" | null>(null);
  // DJ 配歌: a list just handed to the room, said here for a moment
  const [planned, setPlanned] = useState(0);
  useEffect(() => {
    if (!planned) return;
    const t = window.setTimeout(() => setPlanned(0), 6000);
    return () => window.clearTimeout(t);
  }, [planned]);
  const plan = v.deck.local ? undefined : () => setSheet("plan");
  const [pick, setPick] = useState<string | null>(null);
  const [gift, setGift] = useState<string | null>(null);
  const find = (id: string | null): ReqView | null => (id ? (ask.line.find((r) => r.id === id) ?? null) : null);

  // 甩表情: who throws what, and 全场沸腾 on every phone at once
  const [others, setOthers] = useState<{ id: number; name: string; k: number; n: number }[]>([]);
  const seq = useRef(0);
  const [boil, setBoil] = useState(0);
  const bits = useRef<HTMLCanvasElement>(null);
  const onThrow = useCallback(
    (e: { pid: string; k: number; n: number }) => {
      if (e.pid === me) return;
      const name = nameOf(e.pid);
      const id = ++seq.current;
      setOthers((l) => {
        const same = l.find((x) => x.name === name && x.k === e.k);
        return same ? l.map((x) => (x === same ? { ...x, n: x.n + e.n } : x)) : [...l.slice(-2), { id, name, k: e.k, n: e.n }];
      });
      window.setTimeout(() => setOthers((l) => l.filter((x) => x.id !== id)), 2600);
    },
    [me, nameOf],
  );
  const onBoil = useCallback(() => {
    setBoil((n) => n + 1);
    haptic([60, 50, 60, 50, 160]);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    window.setTimeout(() => {
      confetti(bits.current, { x: 0.1, y: 0.75, count: 90, angle: -62, spread: 44, power: 17 });
      confetti(bits.current, { x: 0.9, y: 0.75, count: 90, angle: -118, spread: 44, power: 17 });
    }, 40);
  }, []);
  const meter = useMeter(v, onThrow, onBoil);
  useEffect(() => {
    if (!boil) return;
    const t = window.setTimeout(() => setBoil(0), 2600);
    return () => window.clearTimeout(t);
  }, [boil]);

  // the page in the song's colour; its beat, for what pulses
  const now = nowOf(v, zh);
  const tint = useTint(now.yt);
  // (the sheets in the song's colour too, as the page under them)
  const lit = tint?.main ?? gel;
  const beat = useBeat(v);
  // (its beat known, and where it began for certain: on it from then on)
  const whole = v.deck.song;
  const { style: beatStyle } = useBeatStyle(beat, whole ? `${whole.id}${whole.step ? `:${whole.at}:${whole.step.first}` : ""}` : "dj");
  const style = useMemo(() => ({ ...(tint ? { "--tint": tint.main, "--tint-2": tint.second } : {}), ...beatStyle }) as CSSProperties, [tint, beatStyle]);

  // 跨年 and 春节 (Dec 21): the new year's first song, picked together; the last ten seconds on every phone
  const near = useMidnight(v.first?.on === false || v.phase === "end", v.first?.off);
  useEffect(() => {
    // (Dec 22: the table counts down on the phones' time: a TV's own may be years old, or another country's)
    if (midnightSoon(Date.now() + PREVIEW_MS)) void askWhere().then(() => g("here", { off: hereOffset(Date.now() + PREVIEW_MS) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const own = room?.seats.find((s) => s.id === me);

  // 禁词接歌 (Dec 24): while two teams sing, the phones of whoever plays are the game's; put aside, a line at the
  // bottom brings it back (someone in neither team has the line first)
  const relay = v.relay ?? null;
  const [aside, setAside] = useState<Record<string, boolean>>({});
  const playing = !!relay && !(aside[relay.id] ?? !sideOf(relay, me));
  const toGame = () => {
    if (!relay) return;
    setAside((a) => ({ ...a, [relay.id]: false }));
    window.scrollTo(0, 0);
  };
  useLayoutEffect(() => {
    if (playing) window.scrollTo(0, 0);
  }, [playing]);

  // (a TV that blinks off for a moment, its page refreshed or its Wi-Fi back at once, still counts)
  // (one that's on YouTube with a song only YouTube plays comes back after it: out.ts)
  const away = !!v.deck.song?.out && !v.deck.still;
  const noTv = !useStays((room?.screens ?? 0) > 0 || away, TV_GONE_MS);
  const singer = v.deck.song?.sing && !v.deck.paused ? v.deck.song : null;
  const aired = now.r;
  const bday = live && aired?.bday ? aired : null;

  return (
    <div className={`djr${tint ? " is-tinted" : ""}${playing ? " is-relay" : ""}`} style={style}>
      <div className="djr-sky" aria-hidden="true" />
      {noTv && <NoTv code={code} live={live} zh={zh} />}
      {playing && relay && <RelayPad r={relay} g={g} zh={zh} nameOf={nameOf} gel={gel} aside={() => setAside((a) => ({ ...a, [relay.id]: true }))} again={() => setSheet("relay")} />}
      <div id="djr-panel-songs" role="tabpanel" aria-labelledby="djr-tab-songs" className="djr-panel" hidden={playing || tab !== "songs"}>
        <SongBox v={v} g={g} zh={zh} ask={ask} near={near} plan={plan} />
      </div>
      <div id="djr-panel-queue" role="tabpanel" aria-labelledby="djr-tab-queue" className="djr-panel" hidden={playing || tab !== "queue"}>
        <QueueList v={v} me={me} g={g} zh={zh} ask={ask} host={isHost} open={(r) => setPick(r.id)} settings={() => setSheet("party")} go={() => go("songs")} plan={plan} />
      </div>
      <div id="djr-panel-vibe" role="tabpanel" aria-labelledby="djr-tab-vibe" className="djr-panel" hidden={playing || tab !== "vibe"}>
        {!relay && <DancerCard v={v} g={g} zh={zh} />}
        {!relay && <RelayCard zh={zh} open={() => setSheet("relay")} />}
        {quiet ? (
          <p className="djr-shh" role="status">
            <MessageCircleOff size={28} aria-hidden="true" />
            <span>
              {zh ? "主人让你先安静一下" : "The host has muted you"}
              <small>{zh ? "点歌照样行，别的先发不了" : "You can still ask for songs. Nothing else goes up for now"}</small>
            </span>
          </p>
        ) : (
          <TossPad v={v} g={g} zh={zh} nameOf={nameOf} me={me} meter={meter} others={others} />
        )}
        {!relay && canTeach(v) && !v.deck.song?.step && <StepCard zh={zh} open={() => setSheet("step")} />}
        {!quiet && (
          <>
            <Composer v={v} g={g} zh={zh} />
            <SoundBoard g={g} zh={zh} nameOf={nameOf} here={noTv} />
          </>
        )}
      </div>

      <div className="djr-bottom" hidden={playing}>
        {relay && !playing ? (
          <button type="button" className={`djr-nudge is-relay turn-${relay.turn}`} onClick={toGame}>
            <Toy name="duet" />
            {relay.at === "over" || relay.at === "out" ? (zh ? `${RELAY_NAME.zh}，回去看` : `${RELAY_NAME.en}: back to the game`) : relay.who === me ? L(zh, "轮到你唱了！", "Your turn to sing!") : zh ? `${RELAY_NAME.zh} · ${sideName(relay.turn, zh)}在唱` : `${RELAY_NAME.en} · ${sideName(relay.turn, zh)} is singing`}
          </button>
        ) : ask.last ? (
          <AskedCard ask={ask} g={g} zh={zh} gift={(r) => setGift(r.id)} />
        ) : live && away ? (
          <p className={`djr-nudge${v.deck.tap ? " is-warn" : ""}`} role="status">
            {v.deck.tap ? <Hand size={22} aria-hidden="true" /> : <ExternalLink size={22} aria-hidden="true" />}
            {v.deck.tap ? (zh ? "去电视上点一下，去 YouTube 放这首" : "Tap the TV to play this one on YouTube") : zh ? "在 YouTube 里放着，放完回到点歌的页面，自动下一首" : "It's playing on YouTube. Back on the booth's page, the next song starts"}
          </p>
        ) : live && v.deck.still && !noTv ? (
          <p className="djr-nudge is-warn" role="status">
            <Hand size={22} aria-hidden="true" />
            {zh ? "电视停了，去按一下「接着放」" : "The TV stopped. Press “Keep the music going” on it"}
          </p>
        ) : planned > 0 && v.plan?.by === me ? (
          <button type="button" className="djr-nudge" onClick={() => go("queue")}>
            <Toy name="crate" />
            {zh ? `接着放${v.plan.name ? `「${v.plan.name.zh}」` : "这些"}，谁点歌谁先` : `${v.plan.name ? `"${v.plan.name.en}"` : "Your list"} is on. Anyone's pick goes first`}
          </button>
        ) : live && v.deck.tap ? (
          <p className="djr-nudge is-warn" role="status">
            <Hand size={22} aria-hidden="true" />
            {zh ? "去点一下电视上的视频，才有声音" : "Tap the video on the TV to get its sound"}
          </p>
        ) : bday ? (
          <p className="djr-nudge is-bday" role="status">
            <Toy name="cake" />
            {zh ? `祝 ${bday.to ?? "寿星"} 生日快乐！` : `Happy birthday${bday.to ? `, ${bday.to}` : ""}!`}
          </p>
        ) : singer && tab !== "vibe" ? (
          <button type="button" className="djr-nudge" onClick={() => go("vibe")}>
            <Mic size={22} aria-hidden="true" />
            {singer.by === me ? (zh ? "你在唱！歌词在电视上" : "You're on! The lyrics are on the TV") : zh ? `${nameOf(singer.by)} 在唱，去喝彩` : `${nameOf(singer.by)} is singing. Cheer them on`}
            {(singer.cheers ?? 0) > 0 && (
              <b className="tabular">
                <Toy name="clap" /> {singer.cheers}
              </b>
            )}
          </button>
        ) : null}
        <Dock v={v} me={me} g={g} zh={zh} nameOf={nameOf} tab={tab} go={go} count={ask.line.length} open={() => setSheet("now")} />
      </div>

      <NowSheet v={v} me={me} g={g} zh={zh} nameOf={nameOf} gel={lit} on={sheet === "now"} close={() => setSheet(null)} teach={() => setSheet("step")} />
      <StepSheet v={v} g={g} zh={zh} gel={lit} on={sheet === "step"} close={() => setSheet(null)} />
      <PartySheet v={v} g={g} zh={zh} host={isHost} gel={lit} on={sheet === "party"} close={() => setSheet(null)} />
      <RelaySetup g={g} zh={zh} gel={gel} on={sheet === "relay"} close={() => setSheet(null)} was={relay?.teams} />
      <PlanSheet v={v} g={g} zh={zh} gel={lit} on={sheet === "plan"} close={() => setSheet(null)} sent={() => setPlanned((n) => n + 1)} />
      {near && <MidnightPhone near={near} v={v} zh={zh} gel={own ? colorOf(own) : gel} />}
      <SongSheet r={find(pick)} mine={find(pick)?.by === me} host={isHost} g={g} zh={zh} gel={lit} close={() => setPick(null)} gift={(r) => setGift(r.id)} />
      <GiftSheet r={find(gift)} g={g} zh={zh} gel={lit} close={() => setGift(null)} />
      <NeedSheet ask={ask} zh={zh} gel={lit} />

      <canvas ref={bits} className="djr-bits" aria-hidden="true" />
      {boil > 0 && (
        <div key={boil} className="djr-boil" role="status">
          <span>{zh ? "全场沸腾！" : "The room's on fire!"}</span>
        </div>
      )}
    </div>
  );
}
