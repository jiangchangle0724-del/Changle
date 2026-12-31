import { ChevronLeft, Hand, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { Clauses } from "../../home/wish/Clauses";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { awards, burn, cardOf, deal, face, letterAt, light, newTable, next, object, OBJECTIONS, other, pass, rule, SIDES, winner, type Side, type Table } from "../../shared/saynext/rules";
import { usePenaltyText, useStore } from "../../store";
import { useWakeLock } from "../sensors";
import { Fuse, leftOf, type Burning } from "./Fuse";
import { Answers, AwardList, awardLines, CardFace, LookUp, SettingsRows, settingsSay, SharePoster, Wins, type Settings } from "./Parts";
import { Stand, standers, Stands, Teaming, type Stander } from "../stand/Stand";
import { rulesText, kindName, SIDE_COLOR, sideName } from "./say";
import { boomSound, burning as hiss, lightSound, passSound, ruledSound, waitSound } from "./sound";
import { Out, Team, useHot } from "./Team";

type Teams = Record<Side, string[]>;
type Kept = { set: Settings; teams: Teams | null; table: Table };
const split = (ids: string[]): Teams => ({ left: ids.filter((_, i) => i % 2 === 0), right: ids.filter((_, i) => i % 2) });
const int = (n: number) => Math.floor(Math.random() * n);
/** 预备: the phone goes down in the middle before anything burns */
const READY_MS = 1200;

/* the cards of the last games on this phone, so that the next has others */
const SEEN = "changle.saynext.seen";
const seen = (): string[] => {
  try {
    const a: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
function keepSeen(t: Table) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...seen(), ...t.cards.map((c) => `${c.kind}:${c.i}`)].slice(-60)));
  } catch {
    /* private browsing: a card may come round again */
  }
}
/** nothing burns while the game is put away: that round is lit again from the start */
const asleep = (t: Table): Table => (t.phase === "burn" || t.phase === "vote" ? { ...t, phase: "ready", n: 0, deal: 0, called: null, log: t.log.filter((p) => p.round !== t.round) } : t);

/** 接得上 on one phone, in the middle of the table (rules: shared/saynext/rules.ts, the same as online). */
export function SayNext({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="saynext" version={1}>
      {(saved) => <SayNextGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function SayNextGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  useEffect(() => holdBackground(), []);

  const [set, setSet] = useState<Settings>(saved?.set ?? { lang, kind: "mix", sound: true });
  const [teams, setTeams] = useState<Teams | null>(() => saved?.teams ?? (players.length >= 2 ? split(shuffle(players).map((p) => p.id)) : null));
  const [table, setTable] = useState<Table | null>(saved ? asleep(saved.table) : null);
  useKeepProgress<Kept>({ set, teams, table: table! }, !!table && table.phase !== "end");
  useWakeLock(!!table && table.phase !== "end");
  const phase = table?.phase ?? "setup";
  useEffect(() => void window.scrollTo(0, 0), [phase]);

  const nameOf = (id: string | null) => players.find((p) => p.id === id)?.name ?? "";
  /** the people of a side, as they stand */
  const all = standers(players);
  const here = (s: Side): Stander[] => teams?.[s].flatMap((id) => all.find((p) => p.id === id) ?? []) ?? [];

  /* ---- the fuse ---- */
  const live = useRef(table);
  live.current = table;
  useEffect(() => {
    if (phase !== "burn") return;
    const quiet = sound ? hiss(() => (live.current?.phase === "burn" && performance.now() >= live.current.at ? (live.current.until - performance.now()) / live.current.span : null)) : () => {};
    const id = window.setInterval(() => {
      const t = live.current;
      if (!t) return;
      const b = burn(t, performance.now());
      if (b === t) return;
      if (sound) boomSound();
      haptic([260, 50, 160]);
      setTable(b);
    }, 40);
    const hide = () => {
      if (document.visibilityState === "hidden" && live.current) setTable(asleep(live.current));
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      quiet();
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [phase, sound]);

  const start = () => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    if (phase === "end") track("again", "saynext", "one");
    const t = newTable(deal(set.lang, set.kind, int, seen()), phase === "end" && table ? other(winner(table)!) : SIDES[int(2)], set.sound);
    keepSeen(t);
    setTable(t);
  };
  const go = () => {
    unlockAudio();
    void refreshAudio();
    haptic([20, 40, 60]);
    if (sound) lightSound();
    setTable((t) => t && light(t, performance.now() + READY_MS));
  };
  const act = (f: (t: Table, now: number) => Table, then?: () => void) => {
    const t = live.current;
    if (!t) return;
    const b = f(t, performance.now());
    if (b === t) return;
    live.current = b;
    setTable(b);
    then?.();
  };
  const hand = (side: Side, called: string | null) =>
    act(
      (t, now) => pass(t, side, now, called),
      () => {
        haptic(25);
        if (sound) passSound(side === "left", live.current!.n);
      },
    );
  const no = (side: Side) => act((t, now) => object(t, side, now), () => (haptic([30, 40, 30]), sound && waitSound()));
  const decide = (counts: boolean) => act((t, now) => rule(t, counts, now + 700), () => sound && ruledSound(counts));

  /* ---- the end ---- */
  const win = table && phase === "end" ? winner(table) : null;
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!win) return;
    const lost = here(other(win)).map((p) => p.name);
    const a = window.setTimeout(() => {
      if (sound) sfx.win();
      if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.45, angle: -90, spread: 100, count: 130 });
    }, 700);
    const b = window.setTimeout(() => penalty.show({ who: lost.length ? lost : [sideName(other(win), zh)], kind: "sip", note: zh ? "没接上" : "Nothing came to mind" }), 2200);
    return () => [a, b].forEach((x) => window.clearTimeout(x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win]);

  const shell = { title: GAME_BY_ID.saynext.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onBack, penalty: penalty.call, onPenaltyDone: penalty.done };

  if (!table)
    return (
      <GameShell
        {...shell}
        setup={{ says: settingsSay(set, zh), children: <SettingsRows zh={zh} value={set} onChange={(s) => setSet({ ...set, ...s })} /> }}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            {zh ? "开始" : "Start"}
          </button>
        }
      >
        <div className="stand-lobby">
          <p className="stand-line"><Clauses>{zh ? "分两队坐两边，手机放中间。接上一句，拍过去，别让引线烧完" : "A team on each side, the phone in the middle. Say what comes next and slap it over before the fuse runs out"}</Clauses></p>
          <Stands hero="/art/v1/saynext/lit.webp">
            {teams &&
              SIDES.map((side) => (
                <Stand
                  key={side}
                  color={SIDE_COLOR[side]}
                  name={sideName(side, zh)}
                  people={here(side)}
                  label={(p) => (teams[side].length < 2 ? undefined : zh ? `${p.name}换到${sideName(other(side), true)}` : `Move ${p.name} to ${sideName(other(side), false)}`)}
                  onPerson={(id) => {
                    sfx.tap();
                    setTeams({ ...teams, [side]: teams[side].filter((x) => x !== id), [other(side)]: [...teams[other(side)], id] });
                  }}
                />
              ))}
          </Stands>
          {teams && (
            <Teaming zh={zh} onMix={() => setTeams(split(shuffle(players).map((p) => p.id)))} />
          )}
        </div>
      </GameShell>
    );

  const kind = cardOf(table).kind;
  if (phase === "end" && win) {
    const a = awards(table);
    const lines = awardLines(a, (id, s) => nameOf(id) || (s ? sideName(s, zh) : ""), zh);
    const f = face(cardOf(table), letterAt(table));
    return (
      <GameShell
        {...shell}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
          </button>
        }
      >
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="sn-over" data-side={win}>
          {here(win).length ? <Team side={win} people={here(win)} t={table} won={win} zh={zh} /> : <img src="/art/v1/saynext/lit.webp" alt="" width={560} height={560} draggable={false} />}
          <h2>{zh ? `${sideName(win, true)}赢了` : `${sideName(win, false)} wins`}</h2>
          <Wins wins={table.wins} zh={zh} />
          <AwardList lines={lines} />
          <Answers t={table} zh={zh} />
          <SharePoster zh={zh} make={() => ({ lang, title: zh ? `${sideName(win, true)}赢了` : `${sideName(win, false)} wins`, sub: `${table.wins.left} : ${table.wins.right}`, kind: kindName(kind, zh), card: f.big, said: zh ? `一共接了 ${a.said} 个` : `${a.said} said in all`, win, lines })} />
        </div>
        {run && <NextUp after="saynext" onStart={run.next} onAll={onBack} />}
      </GameShell>
    );
  }
  if (phase === "boom" || phase === "ready")
    return (
      <GameShell
        {...shell}
        status={{ kind: "round", current: table.round + 1, total: 3 }}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={phase === "boom" ? () => setTable(next(table)) : go}>
            {phase === "boom" ? (zh ? "下一局" : "Next round") : zh ? "点火" : "Light it"}
          </button>
        }
      >
        <div className="sn-over" data-side={table.turn}>
          {phase === "boom" ? (
            <>
              {here(table.turn).length ? <Out side={table.turn} people={here(table.turn)} t={table} zh={zh} /> : <img src="/art/v1/saynext/boom.webp" alt="" width={560} height={560} draggable={false} />}
              <h2>{zh ? `${sideName(table.turn, true)}没接上` : `${sideName(table.turn, false)} ran out`}</h2>
              <Wins wins={table.wins} zh={zh} />
              <Answers t={table} zh={zh} />
            </>
          ) : (
            <>
              <Wins wins={table.wins} zh={zh} now={table.turn} />
              <h2>
                {kindName(kind, zh)}
                <i>{zh ? `${sideName(table.turn, true)}先来` : `${sideName(table.turn, false)} starts`}</i>
              </h2>
              <Fuse burning={{ span: 1 }} side={table.turn}>
                <CardFace t={table} zh={zh} />
              </Fuse>
              <p className="sp-note"><Clauses>{zh ? "手机放中间，橙队坐这头，紫队坐对面。大声说，再拍自己这边" : "Phone in the middle: Orange at this end, Violet across. Say it out loud, then slap your own side"}</Clauses></p>
            </>
          )}
        </div>
      </GameShell>
    );
  return (
    <GameShell {...shell} status={{ kind: "round", current: table.round + 1, total: 3 }}>
      <Middle table={table} zh={zh} names={here} nameOf={nameOf} onPass={hand} onNo={no} onRule={decide} onStop={() => setTable(asleep(table))} />
    </GameShell>
  );
}

/** The whole screen while it burns: a side for each team, the far one upside down, and the card between them. */
function Middle({ table: t, zh, names, nameOf, onPass, onNo, onRule, onStop }: { table: Table; zh: boolean; names: (s: Side) => Stander[]; nameOf: (id: string | null) => string; onPass: (s: Side, called: string | null) => void; onNo: (s: Side) => void; onRule: (counts: boolean) => void; onStop: () => void }) {
  const vote = t.phase === "vote";
  const burning: Burning = vote ? { span: t.span, left: t.left } : { span: t.span, until: t.until };
  const box = useRef<HTMLDivElement>(null);
  const hot = useHot(burning);
  // the last stretch, for the whole screen
  useEffect(() => {
    if (vote) return;
    const id = window.setInterval(() => box.current?.toggleAttribute("data-hot", leftOf({ span: t.span, until: t.until }) < 0.35), 80);
    return () => window.clearInterval(id);
  }, [vote, t.span, t.until]);
  const half = (side: Side): ReactNode => {
    const mine = t.turn === side;
    const them = names(other(side));
    return (
      <section className="sn-half" data-side={side} data-on={mine || undefined}>
        {vote ? (
          <div className="sn-wait">
            <p>{mine ? (zh ? "你们说不算" : "You say it doesn't count") : zh ? "你们说的，算不算？" : "Does yours count?"}</p>
          </div>
        ) : mine ? (
          <>
            <button type="button" className="sn-slap" onPointerDown={() => onPass(side, null)} onClick={(e) => e.detail === 0 && onPass(side, null)}>
              <Hand size={40} aria-hidden="true" />
              <b>{t.called ? (zh ? `${nameOf(t.called)}来接！` : `${nameOf(t.called)}, you!`) : zh ? "说完拍这里" : "Say it, slap here"}</b>
            </button>
            <div className="sn-row">
              {t.n > 0 && t.no[side] < OBJECTIONS && (
                <button type="button" className="sn-no" onClick={() => onNo(side)}>
                  {zh ? "不算！" : "Doesn't count"}
                </button>
              )}
              {them.length > 1 &&
                them.map((p) => (
                  <button key={p.id} type="button" className="sn-name" data-side={other(side)} onPointerDown={() => onPass(side, p.id)} onClick={(e) => e.detail === 0 && onPass(side, p.id)}>
                    {zh ? `点 ${p.name}` : p.name}
                  </button>
                ))}
            </div>
          </>
        ) : (
          <div className="sn-wait">
            <p>{zh ? "等对面接" : "Their turn"}</p>
            {them.length > 0 && <Team side={other(side)} people={them} t={t} hot={hot} zh={zh} />}
          </div>
        )}
      </section>
    );
  };
  return createPortal(
    <div className="sn-middle" ref={box} data-turn={t.turn} data-vote={vote || undefined}>
      <button type="button" className="sn-stop" onClick={onStop} aria-label={zh ? "先停一下" : "Stop for now"}>
        <ChevronLeft size={24} aria-hidden="true" />
      </button>
      {half("right")}
      <Fuse burning={burning} turned={t.turn === "right"} side={t.turn}>
        <CardFace t={t} zh={zh} />
      </Fuse>
      {half("left")}
      {vote && (
        <div className="sn-vote" role="dialog" aria-label={zh ? "算不算" : "Does it count?"}>
          <h2>{zh ? "刚才那个，算吗？" : "Does that one count?"}</h2>
          {cardOf(t).kind === "idiom" && <LookUp />}
          <div>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => onRule(false)}>
              {zh ? "不算，重说" : "No, say another"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onRule(true)}>
              {zh ? "算" : "It counts"}
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
