import { ChevronRight, Crown, Vibrate } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { haptic } from "../../lib/sfx";
import { POT_MAX, sipsOf } from "../../shared/engine/games/dice";
import type { DiceView } from "../../shared/protocol";
import { enableSensors, upOf, useSensorStatus } from "../../party/sensors";
import { useStore } from "../../store";
import { useShakeToShuffle } from "../rogueShake";
import { DiceStage, follow, tossed } from "./Stage";
import type { Table } from "./table";
import { useTable, type Sip } from "./useTable";
import { LEGEND, saysOf, TONE } from "./words";
import "./table.css";
import { useUpright } from "../../party/straightface/upright";

/**
 * 七八九's screen, the same on one phone and on everyone's: whose throw it is, the table (Stage.tsx),
 * what the dice said, the strip of what each throw does, and one button. The dice go back and forth
 * under the finger, the bottle runs as long as it is held; what moves by itself needs no tap.
 */

const HAND_KEY = "changle:dice-hand";
/** whether these thumbs have already found out that the dice can be picked up */
const knowsHand = () => {
  try {
    return localStorage.getItem(HAND_KEY) === "1";
  } catch {
    return true;
  }
};
const learnHand = () => {
  try {
    localStorage.setItem(HAND_KEY, "1");
  } catch {
    /* (it will be shown again) */
  }
};

export type DiceOptions = {
  v: DiceView;
  at: (t: number) => number;
  send: (x: string, rest?: Record<string, unknown>) => void;
  name: (id: string) => string;
  custom: boolean;
  /** this phone throws, pours and picks now */
  mine: boolean;
  /** everyone has their own phone, and this one's person is up */
  me?: boolean;
  /** not its turn, but it may do it for them (online: the host) */
  forThem?: { throwIt: () => void; skip: () => void };
  /** how many are at the table */
  many: number;
  sip: Sip | null;
  /** and who that is, when it isn't this phone's own person */
  drinker?: string;
  /** online: how far this phone's own person has got with their glass, for everyone else's screens */
  onSip?: (k: number, tip: number) => void;
  /** the people to pick from, for double ones */
  picker: (onPick: (id: string) => void) => ReactNode;
};

export function useDice({ v, at, send, name, custom, mine, me = false, forThem, many, sip, drinker, onSip, picker }: DiceOptions) {
  // held upright the table is at its biggest, and turning the phone is how one drinks: no card that says to turn it, and to switch the orientation lock off
  useUpright();
  const { lang, tr, sound } = useStore();
  const zh = lang === "zh";
  const two = many < 3;
  const letGo = useRef(() => {});
  const t = useTable({ v, at, custom, sound, vol: mine ? 1 : 0.8, feel: mine, sip, onBrim: () => letGo.current(), onSip });
  const { table, landed, rolling } = t;
  const mayThrow = mine && v.phase === "roll" && !rolling;
  const mayPour = mine && v.phase === "pour" && landed;
  const picking = v.phase === "assign" && landed;
  const tag = useRef<HTMLDivElement>(null);

  /* the finger on the dice: shown once, until it has been done */
  const [taught, setTaught] = useState(knowsHand);

  const throwIt = (f = tossed(), byHand = false) => {
    if (!mayThrow) return;
    if (byHand && !taught) {
      learnHand();
      setTaught(true);
    }
    // (from the button: the dice leave the bowl at once, whatever the line to the room takes)
    if (!byHand && table.grab(0, 0.3, performance.now())) table.release(performance.now());
    send("roll", { x1: f.x, z1: f.z, seed: f.seed, ...(f.from ? { fx: f.from[0], fz: f.from[1] } : {}) });
  };
  // (said once it can be done, until it has been)
  const [shook, setShook] = useState(false);
  // (a glass on its way down from somebody's mouth isn't a shake)
  const drankAt = useRef(-1e9);
  const sipId = sip?.id;
  useEffect(() => {
    if (!sipId) return;
    return () => {
      drankAt.current = performance.now();
    };
  }, [sipId]);
  const shake = useShakeToShuffle(mine && !sip && (v.phase === "roll" || rolling), () => {
    if (performance.now() - drankAt.current < 1300) return;
    if (mayThrow) setShook(true);
    throwIt();
  });

  // with the sensors on, the beer stays level however the phone is held, the eye goes a little way round
  // the table with it, and whoever drinks tips it like the glass it is (table.ts)
  const sensing = useSensorStatus() === "on";
  useEffect(() => {
    if (!sensing) return;
    const held = (e: DeviceOrientationEvent) => {
      if (e.beta !== null) table.sense(upOf(e.beta, e.gamma ?? 0));
    };
    window.addEventListener("deviceorientation", held);
    return () => {
      window.removeEventListener("deviceorientation", held);
      table.sense(null);
    };
  }, [sensing, table]);

  /* the bottle */
  const pour = (on: boolean) => {
    if (on) {
      if (mayPour && t.pourOn()) send("pour", { on: true });
      return;
    }
    const got = t.pourOff();
    if (got) send("pour", { on: false, ...got });
  };
  letGo.current = () => pour(false);
  // (the finger may come up anywhere, or the page go away with it)
  useEffect(() => {
    if (!t.pouring) return;
    const off = () => letGo.current();
    window.addEventListener("pointerup", off);
    window.addEventListener("pointercancel", off);
    window.addEventListener("blur", off);
    document.addEventListener("visibilitychange", off);
    return () => {
      window.removeEventListener("pointerup", off);
      window.removeEventListener("pointercancel", off);
      window.removeEventListener("blur", off);
      document.removeEventListener("visibilitychange", off);
    };
  }, [t.pouring]);

  /* how much is in it, said beside the glass: counting up as it runs */
  const [mouthfuls, setMouthfuls] = useState(() => sipsOf(v.level));
  useEffect(() => {
    if (!t.pouring) return;
    const id = window.setInterval(() => setMouthfuls(sipsOf(Math.min(1, table.poured(performance.now())))), 80);
    return () => window.clearInterval(id);
  }, [t.pouring, table]);
  const settled = v.phase === "roll" || (landed && v.outcome === "seven" && v.phase === "result" && !v.over);
  useEffect(() => {
    if (settled) setMouthfuls(sipsOf(v.level));
  }, [settled, v.level]);

  const says = v.roll > 0 && landed && v.phase !== "roll" && v.outcome ? saysOf(v, { custom, name, two, theirs: !mine }) : null;
  const tone = says && v.outcome ? TONE[v.outcome] : "calm";
  const again = (v.again ?? 0) > 0 && v.phase === "roll";
  const who = name(v.turn);
  const next = v.next && v.next !== v.turn ? name(v.next) : null;

  const label = zh
    ? `碗里两颗骰子：${v.dice[0]} 和 ${v.dice[1]}。${custom ? `杯里 ${v.pot} 颗糖` : `公杯里约 ${sipsOf(v.level)} 口`}`
    : `Two dice in the bowl: ${v.dice[0]} and ${v.dice[1]}. ${custom ? `${v.pot} sweets in the glass` : `About ${sipsOf(v.level)} sips in the glass`}`;

  const body = (
    <div className="dc" data-phase={rolling ? "rolling" : v.phase} data-tone={tone} data-out={says ? v.outcome : undefined} data-sip={sip ? "" : undefined}>
      <div className="dc-turn" key={`${v.turn}-${again}`}>
        <span className="dc-turn-lead">{me ? (zh ? "轮到" : "Up now") : again ? (custom ? (zh ? "受罚的接着掷" : "Took it, throws again") : zh ? "喝了的接着掷" : "Drank, so throws again") : zh ? "轮到" : "Up now"}</span>
        <strong className="dc-turn-name">{me ? (zh ? "你" : "You") : who}</strong>
        {next && !again && (
          <span className="dc-turn-next">
            {zh ? "下一个" : "Next"} <b>{next}</b>
            <ChevronRight size={15} strokeWidth={3} aria-hidden="true" data-back={v.dir === -1 || undefined} />
          </span>
        )}
      </div>

      <DiceStage
        table={table}
        hand={mayThrow ? "dice" : mayPour ? "press" : mine && v.phase === "result" && landed ? "tap" : null}
        onThrow={(f) => throwIt(f, true)}
        onPress={pour}
        onTap={() => send("next")}
        onNews={t.hear}
        label={label}
        dice={v.dice}
        sweets={t.sweets}
        tag={tag}
        drinker={drinker}
      >
        <div ref={tag} className="dc-tag" data-on={(!says || v.outcome === "seven") && !sip ? "" : undefined} aria-hidden="true">
          {custom ? (
            <b className="tabular">×{t.sweets ?? v.pot}</b>
          ) : zh ? (
            <>
              <small>约</small>
              <b className="tabular">{mouthfuls}</b>
              <small>口</small>
            </>
          ) : (
            <>
              <b className="tabular">{mouthfuls}</b>
              <small>{mouthfuls === 1 ? "sip" : "sips"}</small>
            </>
          )}
        </div>
        <div className="dc-say" role="status">
          {says ? (
            <div className="dc-said" key={`${v.roll}-${v.phase === "result" && v.outcome === "seven"}`}>
              <b className={`dc-big tabular ${says.big.length > 2 ? "is-long" : ""}`}>{says.big}</b>
              <span className="dc-words">
                <span className="dc-line">{tr(says.line)}</span>
                {says.sub && <span className="dc-sub">{tr(says.sub)}</span>}
              </span>
            </div>
          ) : (
            mayThrow &&
            (shake.ready && !shook ? (
              <p className="dc-hint">
                <Vibrate size={20} aria-hidden="true" />
                {zh ? "摇一摇手机，就掷出去" : "Shake the phone to throw"}
              </p>
            ) : (
              !taught && (
                <p className="dc-hint">
                  <i aria-hidden="true" />
                  {zh ? "按住骰子，往上一甩" : "Hold the dice and flick"}
                </p>
              )
            ))
          )}
        </div>
      </DiceStage>

      {picking && mine ? (
        <div className="dc-pick">{picker((id) => send("assign", { target: id }))}</div>
      ) : (
        <ol className="dc-legend" aria-label={zh ? "点数怎么算" : "What each throw does"}>
          {LEGEND.filter((c) => c.o !== "double" || v.full !== false).map((c) => (
            <li key={c.o} data-on={says && v.outcome === c.o ? "" : undefined} data-tone={TONE[c.o]}>
              <b className="tabular">{tr(c.n)}</b>
              <span>{tr(custom ? c.own : c.say)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );

  /* online, the host can throw for somebody who isn't looking, and pass over somebody who has gone */
  const host = forThem && !rolling && v.phase !== "result" && (
    <span className="dc-host">
      {v.phase === "roll" && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={forThem.throwIt}>
          <Crown size={14} strokeWidth={2.4} aria-hidden="true" />
          {zh ? "替 TA 掷" : "Throw for them"}
        </button>
      )}
      <button type="button" className="btn btn-ghost btn-sm" onClick={forThem.skip}>
        {v.phase !== "roll" && <Crown size={14} strokeWidth={2.4} aria-hidden="true" />}
        {zh ? "跳过" : "Skip"}
      </button>
    </span>
  );
  const watching = (says: string) => (
    <div className="dc-others">
      <p className="dc-wait">{says}</p>
      {host}
    </div>
  );

  /* the one button, by the thumb */
  let actions: ReactNode;
  if (picking) actions = mine ? undefined : watching(custom ? (zh ? `${who} 在挑谁受罚` : `${who} is choosing who takes them`) : zh ? `${who} 在挑谁喝` : `${who} is choosing who drinks`);
  else if (v.phase === "pour" && landed)
    actions = mine ? (
      <HoldButton on={t.pouring} onHold={pour} full={custom ? (t.sweets ?? 1) / POT_MAX : undefined} table={table} custom={custom}>
        {t.pouring ? (zh ? "松手就停" : "Let go to stop") : custom ? (zh ? "按住放糖" : "Hold to add sweets") : zh ? "按住倒酒" : "Hold to pour"}
      </HoldButton>
    ) : (
      watching(custom ? (zh ? `${who} 在放糖` : `${who} is adding sweets`) : zh ? `${who} 在倒酒` : `${who} is pouring`)
    );
  else if (mine)
    actions = (
      <>
        {shake.ask && (
          <button type="button" className="btn btn-lg dc-shake" onClick={() => void shake.ask!()} disabled={shake.asking} aria-label={zh ? "开启摇一摇掷骰子" : "Turn on shake to throw"} title={zh ? "摇一摇掷骰子" : "Shake to throw"}>
            <Vibrate size={24} aria-hidden="true" />
          </button>
        )}
        {/* (it never leaves while the dice fly: the thumb stays where it is, turn after turn) */}
        <button
          type="button"
          className="btn btn-primary btn-lg dc-throw"
          onClick={() => {
            // (nothing to do but look at the number: a tap hurries on to the next one)
            if (v.phase === "result" && landed && !sip) send("next");
            else throwIt();
          }}
          aria-disabled={!mayThrow || undefined}
        >
          {zh ? "掷骰子" : "Throw the dice"}
        </button>
      </>
    );
  else actions = watching(v.phase === "roll" ? (zh ? `等 ${who} 掷骰子` : `${who} is about to throw`) : says ? "" : zh ? `${who} 掷出去了` : `${who} threw`);

  return { body, actions, table, drunk: t.drunk, landed, rolling };
}

/** Held, it runs; let go, it stops. With a keyboard, a press starts it and another stops it. */
function HoldButton({ on, onHold, full, table, custom, children }: { on: boolean; onHold: (on: boolean) => void; full?: number; table: Table; custom: boolean; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  // how full the glass is, in the button too: the thumb covers nothing, but the eye is up there
  useEffect(() => {
    if (!on || custom) return;
    let raf = 0;
    const f = () => {
      raf = requestAnimationFrame(f);
      ref.current?.style.setProperty("--full", String(Math.min(1, table.poured(performance.now()))));
    };
    f();
    return () => cancelAnimationFrame(raf);
  }, [on, custom, table]);
  return (
    <button
      ref={ref}
      type="button"
      className="btn btn-lg dc-hold"
      data-on={on || undefined}
      style={full === undefined ? undefined : ({ "--full": Math.min(1, full) } as CSSProperties)}
      onPointerDown={(e: PointerEvent) => {
        if (e.pointerType === "mouse" && e.button) return;
        onHold(true);
      }}
      onPointerUp={() => onHold(false)}
      onKeyDown={(e) => {
        if (e.repeat || (e.key !== " " && e.key !== "Enter")) return;
        e.preventDefault();
        onHold(!on);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>{children}</span>
    </button>
  );
}

/** Empty, and the phone still at their lips: this long at most. (The rooms server waits a little longer: GONE_MS.) */
const BACK_MS = 2400;

/** Phones only: a tablet on a stand or a computer isn't lifted to anyone's mouth. */
const handy = () => typeof window !== "undefined" && "DeviceOrientationEvent" in window && window.matchMedia("(pointer: coarse)").matches;

/**
 * On the stamp, for whoever drinks. The phone is the glass: tipped, it runs out over its edge, as fast as
 * they dare (once the sensors may be read: iPhones ask, from a tap). Or hold the button, and it goes down
 * in mouthfuls; a tap drinks it in one go. When it's down where it should be, they're done.
 */
export function DrinkButton({ table, drunk, onDone }: { table: Table; drunk: boolean; onDone: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const sensors = useSensorStatus();
  const [state, setState] = useState<"full" | "going" | "paused">("full");
  const since = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!drunk) return;
    haptic([14, 30, 14]);
    // (still at their lips: the table comes back when the phone does)
    const from = performance.now();
    const id = window.setInterval(() => {
      const ms = performance.now() - from;
      if (ms < 900 || (table.tipped && ms < BACK_MS)) return;
      window.clearInterval(id);
      done.current();
    }, 50);
    return () => window.clearInterval(id);
  }, [drunk, table]);
  const down = () => {
    since.current = performance.now();
    table.gulp(true);
    setState("going");
  };
  const up = () => {
    if (!since.current) return;
    const tapped = performance.now() - since.current < 280;
    since.current = 0;
    // a tap: down it goes by itself
    table.gulp(tapped, tapped);
    if (!tapped) setState("paused");
  };
  return (
    <div className="dc-sip">
      {sensors === "on" && (
        <p className="dc-how">
          <i className="dc-how-phone" aria-hidden="true" />
          {zh ? "手机就是酒杯，往嘴边倒" : "It's your glass. Tip it."}
        </p>
      )}
      <button
        type="button"
        className="btn btn-lg dc-drink"
        data-state={drunk ? "done" : state}
        onPointerDown={(e) => {
          if (drunk || (e.pointerType === "mouse" && e.button)) return;
          follow(e);
          down();
        }}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={(e) => {
          if (e.repeat || drunk || (e.key !== " " && e.key !== "Enter")) return;
          e.preventDefault();
          table.gulp(true, true);
          setState("going");
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {drunk ? (zh ? "喝完了" : "Done") : state === "going" ? (zh ? "咕咚咕咚" : "Gulp, gulp") : state === "paused" ? (zh ? "还没喝完" : "Not done yet") : zh ? "按住喝" : "Hold to drink"}
      </button>
      {(sensors === "off" || sensors === "asking") && handy() && (
        <button type="button" className="dc-tilt" onClick={() => void enableSensors()} disabled={sensors === "asking"}>
          <i className="dc-how-phone" aria-hidden="true" />
          {zh ? "倾斜手机来喝" : "Tip the phone to drink"}
        </button>
      )}
    </div>
  );
}
