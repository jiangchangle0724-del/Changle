/**
 * 禁词接歌: the two teams, picked on one phone. Everyone at the table is dealt into one already; a tap moves a name to
 * the next: red, blue, watching. Then how fast, how many rounds, and which language they sing in.
 */
import { EyeOff, Mic, Shuffle, Users, Wine } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { haptic } from "../../../lib/sfx";
import { track } from "../../../lib/track";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import { RELAY, type RelayPace, type RelayView, type Side } from "../../../shared/dj/relay";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { Sheet } from "../../../ui/Sheet";
import { Tabs } from "../../../ui/Tabs";
import type { G } from "../phone/ask";
import { L, RELAY_NAME, sideName } from "./words";

type Where = Side | "-";
const KEEP = "lazysusan.dj.relay";
type Kept = { pace: RelayPace; win: number; deck: "zh" | "en" };

/** What this phone picked last time. */
function kept(zh: boolean): Kept {
  const is: Kept = { pace: "usual", win: 2, deck: zh ? "zh" : "en" };
  try {
    const k = JSON.parse(localStorage.getItem(KEEP) ?? "{}") as Partial<Kept>;
    if (k.pace && k.pace in RELAY.paces) is.pace = k.pace;
    if (RELAY.wins.some((w) => w === k.win)) is.win = k.win!;
    if (k.deck === "zh" || k.deck === "en") is.deck = k.deck;
  } catch {
    /* nothing kept */
  }
  return is;
}

const mixed = <X,>(a: X[]): X[] => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

export function RelaySetup({ g, zh, gel, on, close, was }: { g: G; zh: boolean; gel?: string; on: boolean; close: () => void; /** the teams of the game before */ was?: RelayView["teams"] | null }) {
  const { lang } = useStore();
  const { room } = useRoom();
  const seats = useMemo(() => (room?.seats ?? []).filter((s) => !s.watch), [room?.seats]);
  const [where, setWhere] = useState<Record<string, Where>>({});
  const [how, setHow] = useState<Kept>(() => kept(zh));
  const deal = () => {
    const next: Record<string, Where> = {};
    mixed(seats.map((s) => s.id)).forEach((id, i) => (next[id] = i % 2 ? "b" : "a"));
    setWhere(next);
  };
  useEffect(() => {
    if (!on) return;
    if (was && seats.some((s) => was.a.includes(s.id)) && seats.some((s) => was.b.includes(s.id))) setWhere(Object.fromEntries(seats.map((s) => [s.id, was.a.includes(s.id) ? "a" : was.b.includes(s.id) ? "b" : "-"])));
    else deal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  // (someone who sat down since: into the smaller team)
  const at = (id: string): Where => where[id] ?? (Object.values(where).filter((w) => w === "a").length <= Object.values(where).filter((w) => w === "b").length ? "a" : "b");
  const team = (w: Where) => seats.filter((s) => at(s.id) === w);
  const fair = team("a").length > 0 && team("b").length > 0;
  const move = (id: string) => {
    haptic(6);
    setWhere((m) => ({ ...Object.fromEntries(seats.map((s) => [s.id, at(s.id)])), ...m, [id]: at(id) === "a" ? "b" : at(id) === "b" ? "-" : "a" }));
  };
  const pick = (p: Partial<Kept>) => {
    haptic(6);
    const next = { ...how, ...p };
    setHow(next);
    try {
      localStorage.setItem(KEEP, JSON.stringify(next));
    } catch {
      /* not kept */
    }
  };
  const go = () => {
    haptic(20);
    g("relay", { do: "start", a: team("a").map((s) => s.id), b: team("b").map((s) => s.id), ...how });
    track("start", "dj-relay", "net");
    close();
  };
  const steps = [
    { icon: Mic, zh: "两队轮流，每次唱一句带「主题字」的歌", en: "Teams take turns. Every line has to have the round's word in it" },
    { icon: EyeOff, zh: "每队有一个不能唱的词，只有对面知道", en: "Each team has a word it mustn't sing. Only the other team is told" },
    { icon: Wine, zh: "唱到了，或者接不上，这一局就输，整队受罚", en: "Sing it, or run out of songs, and the round's lost. The whole team pays" },
  ];
  return (
    <Sheet open={on} onClose={close} lang={lang} title={zh ? RELAY_NAME.zh : RELAY_NAME.en} gel={gel}>
      <div className="rl-setup">
        <ol className="rl-how">
          {steps.map((s) => (
            <li key={s.en}>
              <s.icon size={20} aria-hidden="true" />
              {zh ? s.zh : s.en}
            </li>
          ))}
        </ol>
        {seats.length < 2 ? (
          <p className="rl-few" role="status">
            <Users size={22} aria-hidden="true" />
            {L(zh, "至少两个人。让朋友扫电视上的码进来", "It takes two. Have a friend scan the code on the TV")}
          </p>
        ) : (
          <>
            <div className="rl-sides">
              {(["a", "b"] as const).map((side) => (
                <section key={side} className={`rl-side is-${side}`} aria-label={sideName(side, zh)}>
                  <h3>
                    {sideName(side, zh)}
                    <b className="tabular">{team(side).length}</b>
                  </h3>
                  {team(side).map((s) => (
                    <button key={s.id} type="button" className="rl-chip" onClick={() => move(s.id)} aria-label={L(zh, `${s.name}，在${sideName(side, zh)}，点一下换`, `${s.name}, ${sideName(side, zh)}. Tap to move`)}>
                      <SeatFace seat={s} size={30} />
                      <span>{s.name}</span>
                    </button>
                  ))}
                </section>
              ))}
            </div>
            {team("-").length > 0 && (
              <section className="rl-side is-out" aria-label={L(zh, "看戏的", "Watching")}>
                <h3>{L(zh, "看戏的：两个词都知道，帮忙抓", "Watching: they know both words, and can call them")}</h3>
                {team("-").map((s) => (
                  <button key={s.id} type="button" className="rl-chip" onClick={() => move(s.id)} aria-label={L(zh, `${s.name}，在看戏，点一下换`, `${s.name}, watching. Tap to move`)}>
                    <SeatFace seat={s} size={30} />
                    <span>{s.name}</span>
                  </button>
                ))}
              </section>
            )}
            <p className="rl-tip">
              {L(zh, "点名字换队", "Tap a name to move it")}
              <button type="button" onClick={() => (haptic(8), deal())}>
                <Shuffle size={17} aria-hidden="true" />
                {L(zh, "打乱", "Shuffle")}
              </button>
            </p>
          </>
        )}
        <Row label={L(zh, "唱哪种歌", "Songs in")}>
          <Tabs variant="segmented" label={L(zh, "唱哪种歌", "Songs in")} value={how.deck} onChange={(deck) => pick({ deck })} items={[{ key: "zh", label: L(zh, "中文", "Chinese") }, { key: "en", label: L(zh, "英文", "English") }]} />
        </Row>
        <Row label={L(zh, "每句多久", "Time a line")}>
          <Tabs variant="segmented" label={L(zh, "每句多久", "Time a line")} value={how.pace} onChange={(pace) => pick({ pace })} items={(["slow", "usual", "quick"] as const).map((p) => ({ key: p, label: L(zh, `${RELAY.paces[p]} 秒`, `${RELAY.paces[p]} s`) }))} />
        </Row>
        <Row label={L(zh, "先赢几局", "First to")}>
          <Tabs variant="segmented" label={L(zh, "先赢几局", "First to")} value={String(how.win)} onChange={(w) => pick({ win: Number(w) })} items={RELAY.wins.map((w) => ({ key: String(w), label: L(zh, `${w} 局`, String(w)) }))} />
        </Row>
        <Button tone="primary" size="lg" block icon={Mic} disabled={!fair} onClick={go}>
          {fair || seats.length < 2 ? L(zh, "开始", "Start") : L(zh, "每队至少一个人", "One a team, at least")}
        </Button>
      </div>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rl-row">
      <span>{label}</span>
      {children}
    </div>
  );
}
