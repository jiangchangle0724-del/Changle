import { CalendarClock, PenLine, X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { askWhere, hereOffset } from "../../lib/here";
import { isNye, lacks } from "../../shared/eve";
import { PREVIEW_MS, useMidnight } from "../../party/dj/midnight/clock";
import { leftText, midnightNear } from "../../shared/dj/midnight";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { filmFrom, useNye, type Nye } from "../eve/useNye";
import { onTv } from "../onTv";
import { useRoom } from "../RoomContext";
import type { Fire } from "./Fireworks";
import "./eve.css";

const LampSheet = lazy(() => import("../eve/EveSheets").then((m) => ({ default: m.LampSheet })));
const EveDesk = lazy(() => import("../eve/EveSheets").then((m) => ({ default: m.EveDesk })));

/**
 * 跨年 and 除夕 at any table (打碟 counts down by itself, with its first song). The table's midnight is
 * where its host is: their phone tells the room a few seconds before, so a guest's phone still on
 * another country's time, or an old TV's, turns the year with everyone else. A screen that has heard
 * nothing with eight seconds to go (the host's phone is asleep) goes by its own clock.
 * New Year's Eve has its last minute too (FireShow.tsx), and more after it (../eve): the host's phone says it that much
 * sooner, and when it hasn't, the big screen does.
 */
const TELL_S = 12;
const MINUTE_S = 61;
const TV_S = 52;
const ALONE_S = 8;
/** the evening's line in the lobby, from eight o'clock */
const EVENING_S = 4 * 3600;

/** `on`: shows the countdown on this screen. `told`: the key of the last one it has shown. */
export function useEve(screen: boolean, told: { current: string }, on: (fire: Fire) => void, warm: () => void) {
  const { room, me, now, act } = useRoom();
  const near = useMidnight(room?.game?.id === "dj");
  const key = near?.on.key ?? "";
  const left = near?.left ?? 0;
  const host = !screen && room?.host === me;
  useEffect(() => {
    if (key && screen) void askWhere();
  }, [key, screen]);
  const said = useRef("");
  useEffect(() => {
    if (!key || left < 1 || left > 70) return;
    warm();
    const nye = isNye(key);
    if (left > (nye ? MINUTE_S : TELL_S) || left < 3 || told.current === key) return;
    const t = now() + PREVIEW_MS;
    const at = midnightNear(t, hereOffset(t));
    if (!at) return;
    const moment = Math.round(at.at - PREVIEW_MS);
    if (host && said.current !== key) {
      said.current = key;
      act({ a: "eve", key, at: moment });
    } else if (screen && nye && left <= TV_S && said.current !== key) {
      said.current = key;
      act({ a: "tv", key, at: moment });
    } else if (left <= ALONE_S) {
      told.current = key;
      on({ say: "newyear", at: moment, by: "", eve: key });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, left, host]);
}

/** The evening before, in the lobby: how long is left, and that everyone does it together. Null on any other day. */
export function useEvening() {
  const near = useMidnight();
  const { lang } = useStore();
  if (!near || near.left <= 0 || near.left > EVENING_S) return null;
  const zh = lang === "zh";
  const left = leftText(near.left);
  const nye = near.on.kind === "nye";
  return {
    kind: near.on.kind,
    left,
    title: zh ? "零点一起倒数" : "Midnight together",
    how: zh ? "每台手机和电视一起放烟花" : "Fireworks on every phone and the TV",
    // the big screen's, one line for both
    line: zh ? `离${nye ? ` ${near.on.word.zh} ` : near.on.word.zh}还有 ${left}，零点大家一起放烟花` : `${left} to ${nye ? near.on.word.en : `the ${near.on.word.en}`}. Fireworks together at midnight`,
  };
}

export function EveCard() {
  const tonight = useEvening();
  const nye = useNye();
  if (nye) return <NyeCard nye={nye} />;
  if (!tonight) return null;
  return (
    <section className="eve-card">
      <Art name={tonight.kind} />
      <span>
        <strong>{tonight.title}</strong>
        <small>{tonight.how}</small>
      </span>
      <b className="tabular" role="timer">{tonight.left}</b>
    </section>
  );
}

/** In the last half hour, on the host's phone, in a game too: what the big screen hasn't got yet for midnight, and where to give it. */
export function EveLacks() {
  const nye = useNye();
  const { room, me } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [enough, setEnough] = useState(false);
  if (!nye || enough || !room || room.host !== me || room.eve?.show || !onTv(room)) return null;
  const lack = lacks(room.eve?.has, nye.left);
  if (!lack.length) return null;
  const film = lack.includes("film");
  const what = lack.length > 1 ? (zh ? "短片和合唱的歌" : "the film and the song") : film ? (zh ? "短片" : "the film") : zh ? "合唱的歌" : "the song";
  return (
    <p className="eve-lacks" role="status">
      <span>
        <b>{zh ? `零点节目还差${what}` : `Midnight still needs ${what}`}</b>
        {zh ? "在大屏左下角点「零点节目」" : "On the big screen, bottom left: Midnight program"}
      </span>
      <button type="button" aria-label={zh ? "知道了" : "Got it"} onClick={() => setEnough(true)}>
        <X size={20} aria-hidden="true" />
      </button>
    </p>
  );
}

/** New Year's Eve in the lobby: how long is left, this phone's wish for the year, and, the host's, what happens tonight (../eve). */
function NyeCard({ nye }: { nye: Nye }) {
  const { room, me } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [sheet, setSheet] = useState<"lamp" | "desk" | null>(null);
  const [had, setHad] = useState<{ lamp?: true; desk?: true }>({});
  const open = (s: "lamp" | "desk") => {
    setHad((h) => ({ ...h, [s]: true }));
    setSheet(s);
  };
  const mine = room?.eve?.lamps.find((l) => l.id === me);
  const before = nye.left > 0;
  // (the big screen has the film of the year ready: when to be in front of it)
  const film = before && onTv(room) ? room?.eve?.has?.film : undefined;
  // (here well before it is needed: a new version of the site in between takes the old files away)
  useEffect(() => void import("../eve/EvePhone").catch(() => {}), []);
  return (
    <section className="eve-card">
      <Art name="nye" />
      <span>
        <strong>{before ? (zh ? "零点一起跨年" : "Midnight together") : zh ? "新年快乐" : "Happy New Year"}</strong>
        <small>{film ? (zh ? `${filmFrom(film)} 放短片，零点倒数、干杯、大合唱` : `Film at ${filmFrom(film)}, then the countdown, a toast and a song`) : before ? (zh ? "倒数、烟花、干杯、大合唱、放天灯" : "Countdown, fireworks, a toast, a song, lanterns") : zh ? "想再来一段，主人的手机上能放" : "The host's phone can play any part again"}</small>
      </span>
      {before && <b className="tabular" role="timer">{leftText(nye.left)}</b>}
      <div className="eve-acts">
        {!mine?.up && (
          <button type="button" className={mine ? "" : "is-first"} onClick={() => open("lamp")}>
            <PenLine size={18} aria-hidden="true" />
            {mine ? (zh ? "愿望写好了" : "Your wish is in") : zh ? `写 ${nye.y} 的愿望` : `Your ${nye.y} wish`}
          </button>
        )}
        {room?.host === me && (
          <button type="button" onClick={() => open("desk")}>
            <CalendarClock size={18} aria-hidden="true" />
            {zh ? "今晚的安排" : "Tonight's plan"}
          </button>
        )}
      </div>
      <Suspense fallback={null}>
        {had.lamp && <LampSheet open={sheet === "lamp"} onClose={() => setSheet(null)} year={String(nye.y)} />}
        {had.desk && <EveDesk open={sheet === "desk"} onClose={() => setSheet(null)} />}
      </Suspense>
    </section>
  );
}
