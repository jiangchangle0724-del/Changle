/**
 * 今晚的案子 · Tonight's case: 接头暗号 for whoever is on their own. The same building, the same knocks and the same
 * neighbours; headquarters is the captain and wires what it thought of beforehand (solo.ts). Everybody has the same case
 * tonight, so there is something to send a friend: how it went, and not a word of what was on the windows.
 */
import { Check, ImageDown, RotateCcw, Send, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GameRun, useGameRun } from "../../games/GameRun";
import { GameShell } from "../../games/GameShell";
import { GAME_BY_ID } from "../../games/registry";
import { Clauses } from "../../home/wish/Clauses";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { primeAudio } from "../../lib/primeAudio";
import { track, trackShare } from "../../lib/track";
import { useStaysLit } from "../../lib/wakeLock";
import { canShare, copyText } from "../../online/share";
import { nyeNow } from "../../router";
import { flip, stop, waiting, type Table } from "../../shared/passphrase/rules";
import { usePenaltyText, useStore } from "../../store";
import { inWeChat } from "../../split/share";
import { Board, Killer, useArt } from "./Board";
import { Clue, Clues, GoButton, Op, Past, Score } from "./Parts";
import { rulesText } from "./say";
import { Night } from "./Scene";
import { addressOf, against, anotherOf, caseOf, codeOf, due, endOf, fetchCases, goOn, keep, kept, nextWire, nightOf, owed, readCode, rowsOf, runAfter, runDue, tableOf, wentHere, type Case, type End } from "./solo";
import { againstSays, caseSays, friendSays, lineOf, messageOf, rankOf, runSays, sumOf } from "./soloSay";
import * as sound from "./sound";
import { FRESH_MS, lookFor, useSeenFirst, useShow, type Scene, type Show } from "./useShow";
import "./solo.css";

/** Three knocks, and somebody comes to the window. */
const KNOCK_MS = 1250;
/** The operation's name has been read before the first telegram comes; the others come a moment after one of the blue team has gone. */
const FIRST_MS = 2700;
const NEXT_MS = 1500;
/** Somebody thinks that long, and headquarters has something to say about it. */
const SLOW_MS = [45_000, 110_000] as const;

type Props = { /** the case a link asks for, and how it went for whoever sent it (solo.ts readCode) */ asked: string; onBack: () => void; /** the game for a table */ onFriends: () => void };
type At = { id: number; /** the friend who sent it */ friend: End | null };

export function Solo(props: Props) {
  // (再来一局 in the tally is this case from its beginning, not from where it was)
  const run = useGameRun();
  const over = useMemo(() => run && { ...run, restart: () => (keep({ open: null }), run.restart()) }, [run]);
  return (
    <GameRun.Provider value={over}>
      <SoloCase {...props} />
    </GameRun.Provider>
  );
}

function SoloCase({ asked, onBack, onFriends }: Props) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const night = useMemo(() => nightOf(nyeNow()), []);
  useEffect(() => holdBackground(), []);
  useStaysLit(true);
  useArt();
  useEffect(() => sound.warm(lang), [lang]);

  /* ---- the cases, in this phone's language */
  const [cases, setCases] = useState<Case[] | null>(null);
  const [tries, setTries] = useState(0);
  const [lost, setLost] = useState(false);
  const [at, setAt] = useState<At | null>(null);
  /** the game as it is; what is on the screen is `table`, further down: a window is seen before anything says whose it was */
  const [real, setReal] = useState<Table | null>(null);
  const [last, setLast] = useState<Scene["last"]>(null);
  /** what is behind this page's "another one" */
  const played = useRef(0);
  useEffect(() => {
    let here = true;
    setLost(false);
    setCases(null);
    setReal(null);
    setLast(null);
    fetchCases(lang).then(
      (all) => {
        if (!here) return;
        const link = readCode(asked);
        const open = kept().open;
        const friend = link?.lang === lang && link.id < all.length ? { id: link.id, friend: link.end } : null;
        // (one that was left in the middle goes on where it was, unless a link asks for another)
        const goes = open?.lang === lang && open.id < all.length && open.table.words.join() === all[open.id].words.join() && (!friend || friend.id === open.id) ? open : null;
        setAt(friend ?? { id: goes?.id ?? caseOf(night, all.length), friend: null });
        setReal(goes?.table ?? null);
        setCases(all);
      },
      () => here && setLost(true),
    );
    return () => {
      here = false;
    };
  }, [lang, tries, asked, night]);
  // (after the app has given the page the game's: App.tsx)
  const page = zh ? "今晚的案子 · 接头暗号" : "Tonight's case · Passphrase";
  useEffect(() => {
    let was = "";
    const t = window.setTimeout(() => ((was = document.title), (document.title = page)));
    return () => {
      window.clearTimeout(t);
      if (was && document.title === page) document.title = was;
    };
  }, [page]);
  const c = cases && at ? cases[at.id] : null;
  const tonight = !!cases && at?.id === caseOf(night, cases.length);

  /* ---- the game */
  const [picked, setPicked] = useState<number | null>(null);
  const [knocking, setKnocking] = useState<Scene["flipping"]>(null);
  const { v: table, looking } = useSeenFirst(real, real && { over: real.phase === "end", table: real.words.join("|"), turn: `${real.phase} ${real.team}`, last, turns: real.turns }, (before) => before && real && { ...before, up: real.up, turns: real.turns });
  const paper = useRef<HTMLCanvasElement>(null);
  const after = useRef<number[]>([]);
  useEffect(() => () => after.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, f: () => void) => after.current.push(window.setTimeout(f, ms));
  /** when the last window was opened: whoever is in it is heard out */
  const opened = useRef(0);
  /** nights in a row, once tonight's is done */
  const [days, setDays] = useState(0);

  const now = useRef(real);
  now.current = real;
  const change = (what: (t: Table) => unknown) => {
    const was = now.current;
    if (!was || !at) return;
    const next: Table = structuredClone(was);
    what(next);
    if (next.step === was.step) return;
    const i = next.up.findIndex((x, k) => x && !was.up[k]);
    if (i >= 0) {
      setLast({ i, what: next.key[i], at: next.step });
      opened.current = performance.now();
    }
    setPicked(null);
    setReal(next);
    now.current = next;
    if (next.phase === "end") finish(next, i);
    else keep({ open: { id: at.id, lang, table: next } });
  };
  const finish = (t: Table, i: number) => {
    if (!at) return;
    const e = endOf(t);
    const was = kept();
    const run = tonight ? runAfter(was.run, night) : was.run;
    // (the first time is the one that counts)
    keep({ open: null, run, done: { [codeOf(lang, at.id)]: codeOf(lang, at.id, e), ...was.done } });
    setDays(tonight ? (run?.days ?? 0) : 0);
    if (e.how !== "home") return;
    later((i < 0 ? 0 : lookFor({ i, what: t.key[i] }, t.turns)) + 300, () => {
      haptic([20, 40, 60]);
      if (reduced()) return;
      confetti(paper.current, { x: 0.1, y: 0.7, angle: -62, spread: 50, count: e.misses ? 60 : 110 });
      confetti(paper.current, { x: 0.9, y: 0.7, angle: -118, spread: 50, count: e.misses ? 60 : 110 });
    });
  };

  const begin = (next?: At) => {
    const to = next ?? at;
    if (!cases || !to) return;
    primeAudio();
    sound.load(true, lang);
    after.current.forEach((t) => window.clearTimeout(t));
    after.current = [];
    if (played.current++) track("again", "passphrase", "one");
    const t = tableOf(cases[to.id]);
    setAt(to);
    setReal(t);
    setLast(null);
    setPicked(null);
    setKnocking(null);
    keep({ open: { id: to.id, lang, table: t } });
    haptic(12);
  };
  const another = () => {
    if (!cases) return;
    const k = kept();
    begin({ id: anotherOf(night, cases.length, (id) => !!k.done[codeOf(lang, id)] || id === at?.id), friend: null });
  };

  const knock = (i: number) => {
    if (!real || knocking || real.up[i]) return;
    setKnocking({ i, at: Date.now() + KNOCK_MS });
    setPicked(null);
    later(KNOCK_MS, () => {
      setKnocking(null);
      change((t) => {
        flip(t, i);
        // (everybody it has sent for is out: nobody has to say so)
        const left = c && t.phase === "pick" ? owed(t, c) : null;
        if (left && !left.now && !left.before) stop(t);
      });
    });
  };

  /* ---- what happens by itself: one of the blue team gets away, and the next telegram comes in */
  const what = real && c ? due(real) : null;
  useEffect(() => {
    if (!what || !c || !real) return;
    const wait = what === "leave" ? Math.max(700, opened.current + FRESH_MS + 250 - performance.now()) : real.turns.length ? NEXT_MS : FIRST_MS;
    const t = window.setTimeout(() => {
      const wire = what === "wire" && now.current ? nextWire(now.current, c) : null;
      if (wire && now.current!.turns.length) sound.say(wire.again ? "solo-again" : wire.last ? "solo-last" : now.current!.turns.length % 2 ? "solo-next" : "solo-nextb", lang);
      change((x) => goOn(x, c));
    }, wait);
    return () => window.clearTimeout(t);
    // (once for each step of the game)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [what, real?.step, c]);

  /* ---- and if nothing does, headquarters says something */
  const idle = real?.phase === "pick" && !knocking && !looking;
  useEffect(() => {
    if (!idle) return;
    const ts = SLOW_MS.map((ms, k) => window.setTimeout(() => sound.say(k ? "solo-slowb" : "solo-slow", lang), ms));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [idle, real?.step, picked, lang]);

  const over = table?.phase === "end";
  const shown = useMemo(() => table?.key.map((k, i) => (table.phase === "end" || table.up[i] ? k : null)) ?? [], [table]);
  const name = at ? caseSays(at.id, zh) : "";
  const top = tonight ? (zh ? "今晚的案子" : "Tonight's case") : zh ? "旧案重开" : "From the files";
  const end = real?.phase === "end" ? endOf(real) : null;
  const show = useShow(
    table && { phase: table.phase, coop: true, night: false, team: table.team, words: table.words, shown, turns: table.turns, waiting: { red: waiting(table, "red"), blue: waiting(table, "blue") }, flipping: knocking, last, winner: table.winner, why: table.why, solo: { top, says: name, clean: !!end && end.how === "home" && !end.misses } },
    { sounds: true, lead: true, zh },
  );

  const rules = (zh ? SOLO_RULES.zh : SOLO_RULES.en).map((line) => <p key={line}>{line}</p>);
  const shell = {
    title: GAME_BY_ID.passphrase.name,
    rules: (
      <>
        {rules}
        <details className="psp-more">
          <summary>{zh ? "和朋友一起玩的规则" : "The rules for a table of friends"}</summary>
          {rulesText(lang, custom).map((line) => <p key={line}>{line}</p>)}
        </details>
      </>
    ),
    onBack,
    penalty: null,
    onPenaltyDone: () => {},
  };

  /* ================================================================ before it: the building is dark */
  if (!table || !c || !at) {
    const due = runDue(kept().run, night);
    const went = at ? wentHere(kept(), lang, at.id) : null;
    const dark: Show | undefined = c ? { ...DARK, title: { coop: true, top, says: name, stays: true } } : DARK;
    return (
      <GameShell
        {...shell}
        actions={
          <>
            <button type="button" className="btn btn-ghost btn-lg" onClick={onFriends}>
              <Users size={20} aria-hidden="true" /> {zh ? "和朋友玩" : "Friends"}
            </button>
            {lost ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setTries(tries + 1)}>
                {zh ? "再试一次" : "Try again"}
              </button>
            ) : went && !at?.friend ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={another}>
                {zh ? "再破一案" : "Another one"}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" disabled={!c} onClick={() => begin()}>
                {zh ? "开始行动" : "Start"}
              </button>
            )}
          </>
        }
      >
        <Night />
        <Board own words={c?.words ?? BLANK} shown={NOBODY} up={SHUT} zh={zh} first="red" show={dark} />
        <Score zh={zh} waiting={{ red: 9, blue: 8 }} first="red" turn={null} mine="red" />
        <div className="psp-talk psp-foot" data-team="red">
          <div className="psp-says">
            <p role={lost ? "alert" : undefined}>
              <Clauses>
                {lost
                  ? zh ? "没接通总部，看看网络" : "Headquarters doesn't answer. Check your connection"
                  : at?.friend
                    ? friendSays(at.friend, zh)
                    : went
                      ? zh ? `今晚的破了：${rankOf(went, true)}，${sumOf(went, true)}` : `Tonight's is done: ${rankOf(went, false)}. ${sumOf(went, false)}`
                      : zh ? "一个人也能玩：总部发电报，你去敲窗，把九个红队特工接出来" : "Headquarters wires a clue, you knock. Get nine red agents out"}
              </Clauses>
            </p>
          </div>
          <div className="psp-does">
            <p className="hint">
              <Clauses>{went && !at?.friend ? (zh ? "明晚换一个新的" : "A new one tomorrow night") : due > 1 ? (zh ? `接着来，今晚是连着第 ${due} 晚` : `Keep it up: tonight makes ${due} nights in a row`) : tonight ? (zh ? "两三分钟。今晚大家破的都是这一个" : "Two or three minutes. Everybody has the same one tonight") : zh ? "两三分钟。和朋友敲的是同一栋楼" : "Two or three minutes, and the very same building"}</Clauses>
            </p>
          </div>
        </div>
      </GameShell>
    );
  }

  /* ================================================================ the game */
  const turn = table.turns[table.turns.length - 1];
  const picking = table.phase === "pick" && !looking;
  const left = owed(table, c);
  const blue = waiting(table, "blue");
  const status = over ? undefined : ({ kind: "round", current: Math.max(1, table.turns.length), ...(table.turns.length <= c.wires.length && { total: c.wires.length }), label: { zh: "第 {n} 封", en: "Telegram {n}" } } as const);
  const said = table.turns.length ? table.turns : null;

  const says =
    table.phase === "pick" || (looking && turn) ? (
      <Clue turn={turn} left={looking ? undefined : table.left} zh={zh} />
    ) : table.phase === "cover" ? (
      <p>{turn.miss !== undefined ? (table.key[turn.miss] === "blue" ? (zh ? "敲错了，那是蓝队的人" : "Wrong door: that was one of theirs") : zh ? "敲错了，是个住户" : "Wrong door: only a neighbour") : zh ? "接到就走，等下一封" : "Got them. Wait for the next one"}</p>
    ) : said ? (
      <p>{zh ? `蓝队也接走一个，还剩 ${blue} 个` : `The blue team got one out too. ${blue} to go`}</p>
    ) : (
      <p>{zh ? "正在接通总部…" : "Getting through to headquarters…"}</p>
    );
  const does =
    picking && !turn.hits.length && table.turns.length <= 2 ? (
      <p className="hint">{zh ? `有 ${turn.n} 扇窗和「${turn.word}」有关。点一扇，再敲` : `${turn.n === 1 ? "One window goes" : `${turn.n} windows go`} with "${turn.word}". Tap one, then knock`}</p>
    ) : picking && turn.hits.length > 0 && left.now > 0 && table.turns.length <= 2 ? (
      <p className="hint">{zh ? `自己人！这封还差 ${left.now} 个。没把握就点「就这些」` : `One of ours! ${left.now} more in this one. Not sure? Tap "That'll do"`}</p>
    ) : picking && turn.hits.length > 0 && !left.now && left.before > 0 ? (
      <p className="hint">{zh ? `这封的都接到了。前面还漏了 ${left.before} 个，想起来就再敲一扇` : `That's all of this one. ${left.before} from before ${left.before === 1 ? "is" : "are"} still inside: knock once more if you know where`}</p>
    ) : (
      <Past turns={table.phase === "pick" ? table.turns.slice(0, -1) : table.turns} zh={zh} />
    );

  const actions = over && end ? (
    <>
      <button type="button" className="btn btn-ghost btn-lg" onClick={another}>
        <RotateCcw size={20} aria-hidden="true" /> {zh ? "再破一案" : "Another"}
      </button>
      <SendOn table={table} end={end} id={at.id} days={days} zh={zh} />
    </>
  ) : (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-lg"
        disabled={!picking || !turn.hits.length || !!knocking}
        onClick={() => {
          sfx.woodblock(0.9);
          change((t) => stop(t));
        }}
      >
        {zh ? "就这些" : "That'll do"}
      </button>
      <GoButton
        disabled={!picking || picked === null || !!knocking}
        onClick={() => picked !== null && knock(picked)}
        says={knocking ? (zh ? "咚咚咚…" : "Knock, knock…") : !picking ? (zh ? "等电报…" : "Stand by…") : picked === null ? (zh ? "点一扇窗" : "Tap a window") : zh ? `敲「${table.words[picked]}」` : `Knock on "${table.words[picked]}"`}
      />
    </>
  );

  return (
    <GameShell {...shell} status={status} actions={actions} sofar={said ? sumOf({ ...endOf(table), how: "home" }, zh) : undefined}>
      <canvas ref={paper} className="psp-confetti" aria-hidden="true" />
      <Night />
      <Board own words={table.words} shown={shown} up={table.up} zh={zh} turns={table.turns} first="red" picked={picked} flipping={knocking?.i} over={over} show={show} onTap={picking && !knocking ? (i) => (sfx.tap(), haptic(8), setPicked(picked === i ? null : i)) : undefined} />
      <Score zh={zh} waiting={{ red: waiting(table, "red"), blue }} onTheWay={show.onTheWay} first="red" turn={over ? null : "red"} mine="red" won={over ? table.winner : null} />
      {over && end ? (
        <div className="psp-talk psp-case" data-team={end.how === "home" ? "red" : end.how === "killer" ? "killer" : "blue"} aria-live="polite">
          <div className="psp-case-op">
            <Op words={table.words} zh={zh} />
            <span>{name}</span>
          </div>
          <h2>{rankOf(end, zh)}</h2>
          <p>{lineOf(end, zh)}</p>
          {(at.friend || days > 1) && <p className="psp-case-note">{[at.friend && againstSays(against(end, at.friend), zh), runSays(days, zh)].filter(Boolean).join(" · ")}</p>}
          <Clues plain turns={table.turns} words={table.words} owners={shown} zh={zh} />
          {tonight && <p className="hint">{zh ? "明晚换一个新的案子" : "There's a new case tomorrow night"}</p>}
          <div className="psp-buttons">
            <Picture table={table} end={end} id={at.id} days={days} zh={zh} />
            <button type="button" className="btn btn-ghost" data-follow="no" onClick={onFriends}>
              <Users size={18} aria-hidden="true" /> {zh ? "和朋友开一局" : "With friends"}
            </button>
          </div>
        </div>
      ) : (
        <div className="psp-talk psp-foot" data-team="red">
          <div className="psp-says" aria-live="polite">
            {says}
          </div>
          <div className="psp-does">{does}</div>
        </div>
      )}
      {show.killer && <Killer zh={zh} onDone={() => show.setKiller(false)} />}
    </GameShell>
  );
}

type Went = { table: Table; end: End; id: number; days: number; zh: boolean };
/** A message with the case in it, for a friend to do better. */
function SendOn({ table, end, id, days, zh }: Went) {
  const [sent, setSent] = useState<"" | "yes" | "no">("");
  const code = codeOf(zh ? "zh" : "en", id, end);
  const words = messageOf({ id, end, rows: rowsOf(table).map((r) => r.map((i) => table.key[i])), days }, zh);
  const send = async () => {
    haptic(12);
    if (canShare() && !inWeChat()) {
      try {
        await navigator.share({ text: `${words}\n${addressOf(code)}` });
        trackShare("passphrase");
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    const there = await copyText(`${words}\n${addressOf(code)}`);
    if (there) trackShare("passphrase");
    setSent(there ? "yes" : "no");
  };
  return (
    <button type="button" className="btn btn-primary btn-lg" onClick={() => void send()} aria-live="polite">
      {sent === "yes" ? <Check size={20} aria-hidden="true" /> : <Send size={20} aria-hidden="true" />}
      {sent === "yes" ? (zh ? "复制好了，去粘贴" : "Copied: paste it") : sent === "no" ? (zh ? "没复制上，存图吧" : "Didn't copy") : zh ? "考考朋友" : "Dare a friend"}
    </button>
  );
}
/** And how it went as a picture. */
function Picture({ table, end, id, days, zh }: Went) {
  const [drawing, setDrawing] = useState<"" | "busy" | "failed">("");
  const lang = zh ? "zh" : "en";
  const draw = async () => {
    setDrawing("busy");
    sfx.shutter();
    haptic(10);
    try {
      const { shareCase } = await import("./soloPoster");
      if (await shareCase({ lang, id, end, rows: rowsOf(table), words: table.words, owners: table.key, turns: table.turns, url: addressOf(codeOf(lang, id, end), "picture"), run: runSays(days, zh) })) trackShare("passphrase");
      setDrawing("");
    } catch {
      setDrawing("failed");
    }
  };
  return (
    <button type="button" className="btn btn-ghost psp-picture" data-follow="no" disabled={drawing === "busy"} onClick={() => void draw()}>
      <ImageDown size={18} aria-hidden="true" />
      {drawing === "busy" ? (zh ? "正在画…" : "Drawing…") : drawing === "failed" ? (zh ? "再试一次" : "Try again") : zh ? "存战绩图" : "Save it"}
    </button>
  );
}

const SHUT: boolean[] = Array(25).fill(false);
const NOBODY: null[] = Array(25).fill(null);
const BLANK: string[] = Array(25).fill("");
const DARK: Show = { deal: 0, title: null, fresh: null, dark: true, beam: null, bubble: null, flights: [], onTheWay: { red: 0, blue: 0 }, streak: null, home: null, killer: false, setKiller: () => {} };

const SOLO_RULES = {
  zh: [
    "一栋楼 25 扇窗，窗帘上写着词，后面藏着人：红队特工 9 个（你的人），蓝队 8 个，住户 7 个，刺客 1 个。",
    "总部知道谁在哪，可是只能发电报：一个词加一个数字。「海边 3」就是有 3 扇窗和海边有关。你来猜是哪几扇，点一下，再敲。",
    "敲对了可以接着敲，最多「数字加 1」扇，前面漏掉的可以用这一扇补。没把握就点「就这些」。",
    "敲到住户或蓝队的人，这封就算完了。每封之后蓝队也接走自己一个人，走光就算你晚了一步。敲到刺客，当场结束。",
    "电报发完还有人没接到，总部会把漏掉的再说一遍。用的电报越少、敲错越少越好。",
    "每晚一个案子，大家都一样，凌晨四点换。破完可以发给朋友比一比，上面不会写出答案。",
  ],
  en: [
    "A building with twenty-five windows, a word on every blind, and somebody behind it: 9 red agents (yours), 8 blue ones, 7 neighbours and 1 assassin.",
    'Headquarters knows who is where, but it can only send telegrams: one word and one number. "Beach 3" means three windows have to do with the beach. Work out which, tap one, and knock.',
    "Right? Then you may go on, up to the number plus one: the extra one is for somebody you missed before. Not sure? Tap That'll do.",
    "A neighbour or a blue agent ends that telegram. After each one the blue team gets somebody away too, and when all of them are gone you are too late. The assassin ends it on the spot.",
    "When the telegrams have run out and somebody is still inside, headquarters says that one again. Fewer telegrams and fewer wrong doors are better.",
    "There is one case a night, the same for everybody, and a new one at four in the morning. Send it to a friend afterwards: the answers aren't in it.",
  ],
} as const;
