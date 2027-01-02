import { Flag, QrCode, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { Clauses } from "../../home/wish/Clauses";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Several, Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { countWords, EXTRAS, type Extra } from "../../data/passphrase";
import { holdBackground } from "../../lib/music";
import { allow, call, CALL_MS, cover, covers, dealWords, flip, foul, mixedIn, newTable, other, PICK_MS, split, stop, TEAMS, timeUp, troubleWith, waiting, type Table, type Team, type WordLang } from "../../shared/passphrase/rules";
import { usePenaltyText, useStore } from "../../store";
import { standers, Stands, Teaming } from "../stand/Stand";
import { Agents, Pair } from "./Agents";
import { Board, Killer, useArt } from "./Board";
import { useGlass, useSlow } from "./eve";
import { HoldKey } from "./HoldKey";
import { KeyCode } from "./KeyCode";
import { keyLink } from "./keycode";
import { Clue, Clues, Count, GoButton, Op, Past, Score, ShareTable, SureButton } from "./Parts";
import { doubtSays, rulesText, teamName, troubleSays, whySays, wonSays } from "./say";
import { Night } from "./Scene";
import { lookFor, useSeenFirst, useShow, type Scene } from "./useShow";

type Teams = Record<Team, string[]>;
/** (`van`: kept by a version from before there were packs) */
type Kept = { table: Table; teams: Teams | null; words: WordLang; van?: boolean; packs?: Extra[]; night?: boolean; timer: boolean; endsAt: number };

/** Three knocks, and somebody comes to the window. */
const KNOCK_MS = 1250;
/** From the last window of a game to the stamp for whoever lost: the window, the end, and time to be glad (as in the rooms). */
const STAMP_MS = 6000;

/** The captains look at the key on this phone, not on their own (what they said last time). */
const HERE = "changle.passphrase.here";
const wasHere = () => {
  try {
    return localStorage.getItem(HERE) === "1";
  } catch {
    return false;
  }
};
function keepHere(here: boolean) {
  try {
    localStorage.setItem(HERE, here ? "1" : "0");
  } catch {
    // (private browsing: asked again next time)
  }
}

/** The words of the last few games, kept on this phone so that the next one has others. */
const SEEN = "changle.passphrase.seen";
function seenWords(): string[] {
  try {
    const a: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
    return Array.isArray(a) ? a.filter((w): w is string => typeof w === "string") : [];
  } catch {
    return [];
  }
}
function keepSeen(words: string[], most: number) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...seenWords().filter((w) => !words.includes(w)), ...words].slice(-most)));
  } catch {
    // (private browsing: the next game may repeat a word)
  }
}

/**
 * 接头暗号 on one phone, in the middle of the table (rules: shared/passphrase/rules.ts, the same as online). The captains
 * have the key on their own phones, off a code this one shows after dealing (KeyCode.tsx); without a phone they look at it
 * here while everybody else looks away (HoldKey.tsx).
 */
export function Passphrase({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="passphrase" version={1}>
      {(saved) => <PassphraseGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function PassphraseGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  useEffect(() => holdBackground(), []);

  /** the game as it is. What is on the screen is `table`, a few lines down: a window is seen before anything says whose it was */
  const [real, setReal] = useState<Table | null>(saved?.table ?? null);
  const [words, setWords] = useState<WordLang>(saved?.words ?? lang);
  const [packs, setPacks] = useState<Extra[]>(saved?.packs ?? (saved?.van ? ["van"] : []));
  const [late, setLate] = useState(saved?.night ?? false);
  /** 午夜场 (never in family mode, whatever was picked before) */
  const night = late && !family;
  const [timer, setTimer] = useState(saved?.timer ?? false);
  const [together, setTogether] = useState<boolean | null>(null);
  /** whose names are in which team, its captain first (null: nobody wrote names, or too few for teams) */
  const [teams, setTeams] = useState<Teams | null>(() => saved?.teams ?? (players.length >= 4 ? split(shuffle(players).map((p) => p.id)) : null));
  const [endsAt, setEndsAt] = useState(saved && saved.endsAt > Date.now() ? saved.endsAt : 0);
  useKeepProgress<Kept>({ table: real!, teams, words, packs, night, timer, endsAt }, !!real && real.phase !== "end");
  useArt(real ? real.night : night);

  const [here, setHere] = useState(wasHere);
  /** the code for the captains is up */
  const [code, setCode] = useState(false);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState("");
  const [n, setN] = useState(2);
  const [picked, setPicked] = useState<number | null>(null);
  /** the window somebody is knocking at, and the one that was opened last */
  const [knocking, setKnocking] = useState<Scene["flipping"]>(null);
  const [last, setLast] = useState<Scene["last"]>(null);
  const { v: table, looking } = useSeenFirst(real, real && { over: real.phase === "end", table: real.words.join("|"), turn: `${real.phase} ${real.team}`, last, turns: real.turns }, (before) => before && real && { ...before, up: real.up, turns: real.turns });
  const paper = useRef<HTMLCanvasElement>(null);
  const after = useRef<number[]>([]);
  useEffect(() => () => after.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, f: () => void) => after.current.push(window.setTimeout(f, ms));

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "";
  const tonight = standers(players);
  const coop = together ?? (players.length > 0 && players.length < 4);
  const captain = (team: Team) => (table?.coop ? "" : teams ? nameOf(teams[team][0]) : "");
  const paying = (team: Team) => {
    const names = teams?.[team].map(nameOf).filter(Boolean) ?? [];
    return names.length ? names : [teamName(team, zh)];
  };

  /** Whatever changes the table goes through here: a copy, the clock for whoever is up now, and the end when it is one. */
  const now = useRef(real);
  now.current = real;
  const change = (what: (t: Table) => unknown) => {
    const was = now.current;
    if (!was) return;
    const next: Table = structuredClone(was);
    what(next);
    if (next.step === was.step) return;
    // (one more window is open: everybody watches it)
    const i = next.up.findIndex((x, k) => x && !was.up[k]);
    if (i >= 0) setLast({ i, what: next.key[i], at: next.step });
    if (next.phase !== was.phase || next.team !== was.team || next.turns.length !== was.turns.length) {
      setEndsAt(timer && next.phase !== "end" ? Date.now() + (next.phase === "call" ? CALL_MS : PICK_MS) : 0);
      setWord("");
      setN(2);
      setOpen(false);
    }
    setPicked(null);
    setReal(next);
    now.current = next;
    if (next.phase === "end" && was.phase !== "end") finish(next, i);
    return next;
  };

  const finish = (t: Table, i: number) => {
    const killed = t.why === "killer";
    const lost = t.coop && t.winner !== "red";
    if (!lost)
      later((i < 0 ? 0 : lookFor({ i, what: t.key[i] }, t.turns)) + 300, () => {
        haptic([20, 40, 60]);
        if (reduced()) return;
        confetti(paper.current, { x: 0.1, y: 0.7, angle: -62, spread: 50, count: 80 });
        confetti(paper.current, { x: 0.9, y: 0.7, angle: -118, spread: 50, count: 80 });
      });
    if (t.coop && !lost) return;
    later(STAMP_MS, () => {
      const note = whySays(t, zh, waiting(t, "blue"));
      if (t.coop) penalty.show({ who: [], kind: "everyone", note });
      else penalty.show({ who: paying(other(t.winner!)), kind: killed ? "two" : "sip", note });
    });
  };

  const deal = () => {
    // (what was still to come of the game before)
    after.current.forEach((t) => window.clearTimeout(t));
    after.current = [];
    const dealt = dealWords({ lang: words, extras: packs, night, recent: seenWords(), rand: Math.random });
    keepSeen(dealt, 100);
    const t = newTable({ words: dealt, lang: words, coop, night, rand: Math.random });
    // (a game later somebody else is captain)
    if (real && teams) setTeams({ red: [...teams.red.slice(1), teams.red[0]], blue: [...teams.blue.slice(1), teams.blue[0]] });
    if (real) track("again", "passphrase", "one");
    setReal(t);
    setPicked(null);
    setKnocking(null);
    setLast(null);
    setWord("");
    setN(2);
    // (the sand-glass waits for the captains to have their key)
    setEndsAt(timer && here ? Date.now() + CALL_MS : 0);
    haptic(12);
    // (the lights come on first, and the operation has a name)
    if (!here) later(2300, () => setCode(true));
  };

  /** The captains have the key: on their own phones, or here. */
  const ready = (onThis: boolean) => {
    setCode(false);
    setHere(onThis);
    keepHere(onThis);
    if (timer && !endsAt && real?.phase === "call") setEndsAt(Date.now() + CALL_MS);
  };

  /** Three knocks, somebody comes to the window, and the blind goes up. (The sand-glass waits as long.) */
  const flipIt = (i: number) => {
    if (!real || knocking || real.up[i]) return;
    setKnocking({ i, at: Date.now() + KNOCK_MS });
    setPicked(null);
    if (endsAt) setEndsAt(endsAt + KNOCK_MS);
    later(KNOCK_MS, () => {
      setKnocking(null);
      change((t) => flip(t, i));
    });
  };
  const [wrong, setWrong] = useState(false);
  const coverIt = (i: number) => {
    if (!change((t) => cover(t, i))) {
      sfx.wrong();
      setWrong(true);
      setPicked(null);
      return;
    }
    setWrong(false);
  };

  // the sand-glass, when they asked for one. Seconds in the bar; at nothing the turn goes over
  const [, tick] = useState(0);
  const secs = endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0;
  const turnOver = useRef(() => {});
  turnOver.current = () => {
    sfx.timeUp();
    change((t) => timeUp(t, Math.random));
  };
  useEffect(() => {
    if (!endsAt) return;
    let before = Infinity;
    const id = window.setInterval(() => {
      const left = Math.ceil((endsAt - Date.now()) / 1000);
      if (left !== before && left <= 5 && left > 0) sfx.countdown(left);
      before = left;
      if (left <= 0) {
        window.clearInterval(id);
        turnOver.current();
      } else tick((x) => x + 1);
    }, 250);
    return () => window.clearInterval(id);
  }, [endsAt]);

  const trouble = useMemo(() => (table?.phase === "call" && word.trim() ? troubleWith(word, table) : null), [word, table]);
  const shown = useMemo(() => table?.key.map((k, i) => (table.phase === "end" || table.up[i] ? k : null)) ?? [], [table]);
  // (a captain takes their time, and the phone lies on the table: headquarters has something to say about it. Not while one of
  // them has it in their hands, and not when they are writing already)
  const slow = useSlow("call", table?.phase === "call" && !looking && !code && !open && !asking && !word.trim() ? `${table.words[0]}${table.turns.length}` : null);
  const glass = useGlass(endsAt, false, Date.now);
  const show = useShow(
    table && { phase: table.phase, coop: table.coop, night: !!table.night, team: table.team, words: table.words, shown, turns: table.turns, waiting: { red: waiting(table, "red"), blue: waiting(table, "blue") }, flipping: knocking, last, winner: table.winner, why: table.why },
    { sounds: true, lead: true, zh, slow: glass ?? slow },
  );
  const rules = rulesText(lang, custom).map((line) => <p key={line}>{line}</p>);
  const shell = { title: GAME_BY_ID.passphrase.name, rules, onBack, penalty: penalty.call, onPenaltyDone: penalty.done };

  /* ================================================================ before a game */
  if (!table)
    return (
      <GameShell
        {...shell}
        setup={{
          says: [coop ? (zh ? "合作" : "Together") : zh ? "两队对战" : "Two teams", wordsSay(words, zh), packsSay(packs, night, zh), timer && (zh ? "有沙漏" : "Sand-glass")],
          children: (
            <>
              <Choice
                label={zh ? "怎么玩" : "How"}
                note={coop ? (zh ? "2 到 3 个人：一个队长，其他人敲窗。每轮之后队长替对方放走一个特工" : "Two or three of you: one captain, the rest knock. After every turn the captain lets one enemy agent get away") : zh ? "4 个人以上。3 个人就两个队长，中间那个人两边都帮" : "Four or more. With three: two captains, and one agent who guesses for both"}
                value={coop}
                options={[
                  { value: false, label: zh ? "两队对战" : "Two teams" },
                  { value: true, label: zh ? "合作" : "Together" },
                ]}
                onPick={setTogether}
              />
              <Words zh={zh} words={words} packs={packs} night={night} family={family} onWords={setWords} onPacks={setPacks} onNight={setLate} />
              <Toggle label={zh ? "沙漏" : "Sand-glass"} note={zh ? "队长 2 分钟，队员 90 秒" : "Two minutes for the captain, 90 seconds for the team"} on={timer} onChange={setTimer} />
            </>
          ),
        }}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={deal}>
            {zh ? "开始行动" : "Start"}
          </button>
        }
      >
        <Night night={night} />
        <div className="stand-lobby">
          <p className="stand-line"><Clauses>{here
              ? coop
                ? zh
                  ? "选一个队长，坐到大家对面"
                  : "Pick a captain. They sit across from the rest"
                : zh
                  ? "分红蓝两队，两个队长坐到手机同一边"
                  : "A red team and a blue. The two captains sit on the same side"
              : coop
                ? zh
                  ? "选一个队长，他用自己的手机看底牌"
                  : "Pick a captain. They see the key on their own phone"
                : zh
                  ? "分红蓝两队，队长用自己的手机看底牌"
                  : "A red team and a blue. The captains see the key on their own phones"}</Clauses></p>
          <Stands hero={<Pair />}>
            {!coop &&
              teams &&
              TEAMS.map((team) => (
                <Agents
                  key={team}
                  team={team}
                  people={teams[team].flatMap((id) => tonight.find((p) => p.id === id) ?? [])}
                  captain={teams[team][0]}
                  zh={zh}
                  label={(p) => (p.id === teams[team][0] ? undefined : zh ? `让 ${p.name} 当队长` : `Make ${p.name} the captain`)}
                  onPerson={(id) => {
                    sfx.tap();
                    setTeams({ ...teams, [team]: [id, ...teams[team].filter((x) => x !== id)] });
                  }}
                />
              ))}
          </Stands>
          {!coop && teams && <Teaming zh={zh} says={zh ? "点谁，谁当队长" : "Tap somebody to make them captain"} onMix={() => (haptic(10), setTeams(split(shuffle(players).map((p) => p.id))))} />}
        </div>
      </GameShell>
    );

  /* ================================================================ the game */
  const { team, phase } = table;
  const turn = table.turns[table.turns.length - 1];
  const over = phase === "end";
  const cap = captain(team);
  const covering = looking ? null : covers(table);
  const status = over ? undefined : timer && endsAt ? ({ kind: "timer", secondsLeft: secs, urgentAt: 10 } as const) : ({ kind: "round", current: table.turns.length + (phase === "call" ? 1 : 0) } as const);

  const cryFoul = () => {
    change((t) => foul(t));
  };

  const actions = over ? (
    <button type="button" className="btn btn-primary btn-lg" onClick={deal}>
      <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
    </button>
  ) : phase === "call" || phase === "cover" ? (
    <>
      {here ? (
        <HoldKey key={`${table.step}`} zh={zh} open={open} onOpen={setOpen} onAsk={setAsking} />
      ) : (
        <button type="button" className="btn btn-ghost btn-lg psp-peek" aria-haspopup="dialog" onClick={() => (sfx.tap(), setCode(true))}>
          <QrCode size={20} aria-hidden="true" />
          {zh ? "底牌码" : "Key code"}
        </button>
      )}
      {!asking && !open && (covering && (phase === "cover" || picked !== null) ? (
        <GoButton
          disabled={picked === null}
          onClick={() => picked !== null && coverIt(picked)}
          says={picked === null ? (zh ? "点一扇蓝队的" : "Tap a blue one") : phase === "cover" ? (zh ? `放走「${table.words[picked]}」` : `Let "${table.words[picked]}" go`) : zh ? `接走「${table.words[picked]}」` : `Get "${table.words[picked]}" out`}
        />
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!!trouble?.sure || looking}
          onClick={() => {
            haptic(12);
            change((t) => call(t, word, n, trouble));
          }}
        >
          {zh ? "报出去" : "Say it"}
        </button>
      ))}
    </>
  ) : phase === "rule" ? (
    <>
      <button type="button" className="btn btn-ghost btn-lg" onClick={cryFoul}>
        {zh ? "犯规" : "Foul"}
      </button>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => (sfx.tap(), change((t) => allow(t)))}>
        {zh ? "同意" : "Allow it"}
      </button>
    </>
  ) : (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-lg"
        disabled={!turn.hits.length || !!knocking || looking}
        onClick={() => {
          sfx.woodblock(0.9);
          change((t) => stop(t));
        }}
      >
        {zh ? "就这些" : "That'll do"}
      </button>
      <GoButton
        disabled={picked === null || !!knocking}
        onClick={() => picked !== null && flipIt(picked)}
        says={knocking ? (zh ? "咚咚咚…" : "Knock, knock…") : picked === null ? (zh ? "点一扇窗" : "Tap a window") : zh ? `敲「${table.words[picked]}」` : `Knock on "${table.words[picked]}"`}
      />
    </>
  );
  const tappable = !looking && ((phase === "pick" && !knocking) || (!!covering && !open && !asking));

  // under the cards, always in the same place: what is going on, and what there is to do about it (as on everyone's own phone)
  const who = table.coop ? (zh ? "队长" : "Captain") : zh ? `${teamName(team, true)}${cap ? ` · ${cap}` : ""}` : `${teamName(team, false)}${cap ? ` · ${cap}` : ""}`;
  const past = <Past turns={phase === "call" || phase === "cover" ? table.turns : table.turns.slice(0, -1)} zh={zh} />;
  const early = table.turns.length <= 2;
  const says =
    asking || open ? (
      <h2>{zh ? "其他人转头！" : "Everyone else, look away!"}</h2>
    ) : phase === "cover" ? (
      <p>{wrong ? (zh ? "这扇不是蓝队的，看清底牌再点" : "That one isn't blue. Look at the key again") : zh ? "队长替对方放走一个蓝队特工，放哪个你挑" : "Captain, let one blue agent get away: whichever you like"}</p>
    ) : phase === "call" ? (
      trouble ? (
        <p className="psp-warn" role="alert">
          {trouble.sure || table.coop ? troubleSays(trouble, zh) : doubtSays(trouble, zh)}
        </p>
      ) : covering ? (
        <p>{wrong ? (zh ? "这扇不是你们队的，看清底牌再点" : "That one isn't yours. Look at the key again") : zh ? `对方犯规了。${who}：可以先点一扇自己队的接走` : `They broke the rules. ${who}: you may first tap one of your own agents and get them out`}</p>
      ) : (
        <h2>{zh ? `${who} 报暗号` : `${who}, your clue`}</h2>
      )
    ) : phase === "rule" ? (
      <p>
        <b>{zh ? `「${turn.word}」行吗？` : `Is "${turn.word}" allowed?`}</b> {turn.doubt && troubleSays(turn.doubt, zh)}
      </p>
    ) : (
      <Clue turn={turn} left={looking ? undefined : table.left} zh={zh} />
    );
  const does =
    asking || open ? (
      <>
        <p className="hint">{zh ? "只有队长能看，松手就盖回去" : "Captains only. Let go and it's covered"}</p>
        {!open && (
          <button
            type="button"
            className="psp-quiet"
            data-follow="no"
            onClick={() => {
              setAsking(false);
              setHere(false);
              setCode(true);
            }}
          >
            <QrCode size={16} aria-hidden="true" /> {zh ? "扫码看" : "Scan it"}
          </button>
        )}
      </>
    ) : phase === "call" ? (
      <div className="psp-form">
        <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={20} placeholder={zh ? "一个词，或者直接说" : "One word, or say it"} aria-label={zh ? "暗号" : "Clue"} aria-invalid={!!trouble} autoComplete="off" autoCapitalize="off" enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        <Count n={n} onChange={setN} zh={zh} />
      </div>
    ) : phase === "rule" ? (
      <p className="hint">{zh ? `${teamName(other(team), true)}队长说了算` : `${teamName(other(team), false)}'s captain decides`}</p>
    ) : phase === "cover" ? (
      past
    ) : (
      <>
        {early ? <p className="hint">{zh ? "商量好，点一扇，再敲" : "Agree on a window, tap it, then knock"}</p> : past}
        {!table.coop && (
          <SureButton ask={zh ? "确定犯规？" : "Sure it's a foul?"} onSure={cryFoul}>
            <Flag size={16} aria-hidden="true" /> {zh ? "犯规" : "Foul"}
          </SureButton>
        )}
      </>
    );

  return (
    <GameShell {...shell} status={status} actions={actions} recap={<Clues turns={table.turns} words={table.words} owners={shown} zh={zh} />}>
      <canvas ref={paper} className="psp-confetti" aria-hidden="true" />
      <Night night={table.night} />
      <Board
        words={table.words}
        shown={shown}
        up={table.up}
        zh={zh}
        night={table.night}
        turns={table.turns}
        keyed={open && !over ? table.key : null}
        first={table.first}
        picked={picked}
        flipping={knocking?.i}
        over={over}
        show={show}
        onTap={tappable ? (i) => (sfx.tap(), haptic(8), setWrong(false), setPicked(picked === i ? null : i)) : undefined}
      />
      <Score zh={zh} waiting={{ red: waiting(table, "red"), blue: waiting(table, "blue") }} onTheWay={show.onTheWay} first={table.first} turn={over ? null : team} />
      {over ? (
        <div className="psp-talk" data-team={table.winner!} aria-live="polite">
          <Op words={table.words} night={table.night} zh={zh} />
          <h2>{wonSays(table, zh)}</h2>
          <p>{whySays(table, zh, waiting(table, "blue"))}</p>
          <Clues turns={table.turns} words={table.words} owners={shown} zh={zh} />
          <ShareTable make={() => ({ lang, night: table.night, words: table.words, owners: table.key, up: table.up, turns: table.turns, winner: table.winner, why: table.why, coop: table.coop })} />
          {run && <NextUp after="passphrase" onStart={run.next} onAll={onBack} />}
        </div>
      ) : (
        <div className="psp-talk psp-foot" data-team={team}>
          <div className="psp-says" aria-live="polite">
            {says}
          </div>
          <div className="psp-does">{does}</div>
        </div>
      )}
      {!over && (
        <KeyCode
          open={code}
          onClose={() => ready(false)}
          onHere={() => ready(true)}
          link={keyLink(table, window.location.origin)}
          who={table.coop ? [] : TEAMS.map(captain)}
          zh={zh}
          gel={GAME_BY_ID.passphrase.gel}
        />
      )}
      {show.killer && <Killer zh={zh} onDone={() => show.setKiller(false)} />}
    </GameShell>
  );
}

export const wordsSay = (w: WordLang, zh: boolean) => (w === "mix" ? (zh ? "中英混合" : "Both languages") : w === "zh" ? (zh ? "中文词" : "Chinese words") : zh ? "英文词" : "English words");

const PACKS: Record<Extra, { zh: string; en: string }> = {
  van: { zh: "温哥华", en: "Vancouver" },
  food: { zh: "吃喝", en: "Food" },
  fun: { zh: "玩乐", en: "Fun & games" },
  net: { zh: "网上", en: "Online" },
  away: { zh: "出门", en: "Travel" },
  tale: { zh: "神话江湖", en: "Myths" },
  work: { zh: "上班上学", en: "Work & school" },
};
/** what is mixed in, for the line over the settings (nothing: nothing to say) */
export const packsSay = (packs: readonly Extra[], night: boolean, zh: boolean) =>
  night ? (zh ? "午夜场" : "After dark") : packs.length > 2 ? (zh ? `加 ${packs.length} 包词` : `${packs.length} more packs`) : packs.length ? `${zh ? "加" : "with "}${packs.map((p) => PACKS[p][zh ? "zh" : "en"]).join(zh ? "、" : " and ")}` : false;

/** Which words: not the same question as the language of the buttons. `family`: the grown-ups' aren't offered. */
export function Words({ zh, words, packs, night, family, onWords, onPacks, onNight }: { zh: boolean; words: WordLang; packs: readonly Extra[]; night: boolean; family: boolean; onWords: (w: WordLang) => void; onPacks: (p: Extra[]) => void; onNight: (on: boolean) => void }) {
  const many = words === "mix" ? countWords("zh") + countWords("en") : countWords(words);
  const n = mixedIn(packs.length);
  return (
    <>
      <Choice
        label={zh ? "窗上的词" : "The words"}
        note={words === "mix" ? (zh ? "两种语言各一半。暗号用哪种都行，就是不能直接翻译" : "Half the windows in each. Clues in either language, but no translating a word") : zh ? "和界面用什么语言没关系" : "Whatever language the buttons are in"}
        value={words}
        options={[
          { value: "zh", label: "中文" },
          { value: "en", label: "English" },
          { value: "mix", label: zh ? "混合" : "Both" },
        ]}
        onPick={onWords}
      />
      {!family && (
        <Toggle
          label={zh ? "午夜场（成人版）" : "After dark (adults only)"}
          note={zh ? "整栋楼变成午夜旅馆，25 个全是成人词。都成年、都愿意才玩" : "The building turns into a motel, and every word is for grown-ups. Only if all of you are, and want to"}
          on={night}
          onChange={onNight}
        />
      )}
      {!night && (
        <Several
          label={zh ? "混进来的主题" : "Mix in"}
          note={n ? (zh ? `25 扇窗里有 ${n} 扇是这些` : `${n} of the 25 windows`) : zh ? `不选就是日常词。一共 ${many} 个，一局换一批` : `None picked: everyday words. ${many} in all, new ones every game`}
          picked={[...packs]}
          options={EXTRAS.map((p) => ({ value: p, label: PACKS[p][zh ? "zh" : "en"] }))}
          onToggle={(p) => onPacks(packs.includes(p) ? packs.filter((x) => x !== p) : [...packs, p])}
        />
      )}
    </>
  );
}
