import { Crown, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ORDER_WORDS, type Pack } from "../../data/orderup";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GameToy } from "../../games/GameToy";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { call, CALL_MS, COOP_ROUNDS, dealWords, foul, lift, newTable, other, PICK_MS, roundsLeft, split, stop, TEAMS, timeUp, troubleWith, waiting, type Table, type Team } from "../../shared/orderup/rules";
import { usePenaltyText, useStore } from "../../store";
import { Board, Devil, liftSound, useArt } from "./Board";
import { HoldKey } from "./HoldKey";
import { Clue, Clues, Count, Score, ShareTable, SureButton } from "./Parts";
import { rulesText, teamName, troubleSays, whySays } from "./say";

type Teams = Record<Team, string[]>;
type Kept = { table: Table; teams: Teams | null; pack: Pack; timer: boolean; endsAt: number };

/** The words of the last few tables, kept on this phone so that the next one has others. */
const SEEN = "changle.orderup.seen";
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
    // (private browsing: the next table may repeat a word)
  }
}

/** 暗号上菜 on one phone, in the middle of the table (rules: shared/orderup/rules.ts, the same as online). */
export function OrderUp({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="orderup" version={1}>
      {(saved) => <OrderUpGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function OrderUpGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  useArt();

  const [table, setTable] = useState<Table | null>(saved?.table ?? null);
  const [pack, setPack] = useState<Pack>(saved?.pack ?? "all");
  const [timer, setTimer] = useState(saved?.timer ?? false);
  const [together, setTogether] = useState<boolean | null>(null);
  /** whose names are in which team, its caller first (null: nobody wrote names, or too few for teams) */
  const [teams, setTeams] = useState<Teams | null>(() => saved?.teams ?? (players.length >= 4 ? split(shuffle(players).map((p) => p.id)) : null));
  const [endsAt, setEndsAt] = useState(saved && saved.endsAt > Date.now() ? saved.endsAt : 0);
  useKeepProgress<Kept>({ table: table!, teams, pack, timer, endsAt }, !!table && table.phase !== "end");

  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState("");
  const [n, setN] = useState(2);
  const [picked, setPicked] = useState<number | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [devil, setDevil] = useState(false);
  const paper = useRef<HTMLCanvasElement>(null);
  const after = useRef<number[]>([]);
  useEffect(() => () => after.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, f: () => void) => after.current.push(window.setTimeout(f, ms));

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "";
  const coop = together ?? (players.length > 0 && players.length < 4);
  const captain = (team: Team) => (table?.coop ? "" : teams ? nameOf(teams[team][0]) : "");
  const paying = (team: Team) => {
    const names = teams?.[team].map(nameOf).filter(Boolean) ?? [];
    return names.length ? names : [teamName(team, zh)];
  };

  /** Whatever changes the table goes through here: a copy, the clock for whoever is up now, and the end when it is one. */
  const change = (what: (t: Table) => unknown) => {
    if (!table) return;
    const next: Table = structuredClone(table);
    what(next);
    if (next.step === table.step) return;
    if (next.phase !== table.phase || next.team !== table.team || next.turns.length !== table.turns.length) {
      setEndsAt(timer && next.phase !== "end" ? Date.now() + (next.phase === "call" ? CALL_MS : PICK_MS) : 0);
      setWord("");
      setN(2);
      setOpen(false);
    }
    setPicked(null);
    setTable(next);
    if (next.phase === "end" && table.phase !== "end") finish(next);
    return next;
  };

  const finish = (t: Table) => {
    const chili = t.why === "chili";
    if (chili) later(700, () => setDevil(true));
    const wait = chili ? 3600 : 1700;
    if (t.winner)
      later(chili ? 3400 : 900, () => {
        sfx.win();
        haptic([20, 40, 60]);
        if (reduced()) return;
        confetti(paper.current, { x: 0.1, y: 0.7, angle: -62, spread: 50, count: 80 });
        confetti(paper.current, { x: 0.9, y: 0.7, angle: -118, spread: 50, count: 80 });
      });
    if (t.coop && t.winner) return;
    later(wait, () => {
      const note = whySays(t, zh);
      if (t.coop) penalty.show({ who: [], kind: "everyone", note });
      else penalty.show({ who: paying(other(t.winner!)), kind: chili ? "two" : "sip", note });
    });
  };

  const deal = () => {
    const list = ORDER_WORDS[lang][pack];
    const words = dealWords(list, seenWords(), lang, Math.random);
    keepSeen(words, 100);
    const t = newTable({ words, lang, coop, first: table && !table.coop && !coop ? other(table.first) : undefined, rand: Math.random });
    // (a game later somebody else calls)
    if (table && teams) setTeams({ red: [...teams.red.slice(1), teams.red[0]], clear: [...teams.clear.slice(1), teams.clear[0]] });
    if (table) track("again", "orderup", "one");
    setTable(t);
    setPicked(null);
    setFresh(null);
    setWord("");
    setN(2);
    setEndsAt(timer ? Date.now() + CALL_MS : 0);
    sfx.shuffle();
    haptic(12);
  };

  const liftIt = (i: number) => {
    if (!table) return;
    const was = table;
    const next = change((t) => lift(t, i));
    if (!next) return;
    setFresh(i);
    liftSound(next.key[i], was.team, was.turns[was.turns.length - 1].hits.length);
    later(1500, () => setFresh((f) => (f === i ? null : f)));
  };

  // the sand-glass, when they asked for one. Seconds in the bar; at nothing the turn goes over
  const [, tick] = useState(0);
  const secs = endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0;
  const turnOver = useRef(() => {});
  turnOver.current = () => {
    sfx.timeUp();
    change((t) => timeUp(t));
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
  const rules = rulesText(lang, custom).map((line) => <p key={line}>{line}</p>);
  const shell = { title: GAME_BY_ID.orderup.name, rules, onBack, penalty: penalty.call, onPenaltyDone: penalty.done };

  /* ================================================================ before a game */
  if (!table)
    return (
      <GameShell
        {...shell}
        setup={{
          says: [coop ? (zh ? "一起上菜" : "All together") : zh ? "两队对战" : "Two teams", pack === "van" ? (zh ? "温哥华的词" : "Vancouver words") : zh ? "日常的词" : "Everyday words", timer && (zh ? "有沙漏" : "Sand-glass")],
          children: (
            <>
              <Choice
                label={zh ? "怎么玩" : "How"}
                note={coop ? (zh ? "2 到 3 个人：一个人传菜，其他人掀，九个回合上齐九道" : "Two or three of you: one calls, the rest lift. Nine dishes in nine rounds") : zh ? "4 个人以上：两队抢着上菜" : "Four or more: two teams race to be served"}
                value={coop}
                options={[
                  { value: false, label: zh ? "两队对战" : "Two teams" },
                  { value: true, label: zh ? "一起上菜" : "All together" },
                ]}
                onPick={setTogether}
              />
              <Words zh={zh} pack={pack} onPick={setPack} />
              <Toggle label={zh ? "沙漏" : "Sand-glass"} note={zh ? "传菜员 90 秒，食客 60 秒" : "90 seconds to call, 60 to lift"} on={timer} onChange={setTimer} />
            </>
          ),
        }}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={deal}>
            {zh ? "上菜" : "Serve"}
          </button>
        }
      >
        <GameToy id="orderup">{coop ? (zh ? "选一个传菜员，坐到大家对面" : "Pick a caller. They sit across from the rest") : zh ? "分两队，每队一个传菜员，坐到手机同一边" : "Two teams. The two callers sit on the same side"}</GameToy>
        {!coop && teams && (
          <div className="ou-teams">
            {TEAMS.map((team) => (
              <section key={team} data-team={team}>
                <h3>{teamName(team, zh)}</h3>
                <ul>
                  {teams[team].map((id, i) => (
                    <li key={id}>
                      <button
                        type="button"
                        aria-pressed={i === 0}
                        aria-label={i === 0 ? (zh ? `${nameOf(id)}，传菜员` : `${nameOf(id)}, caller`) : zh ? `让 ${nameOf(id)} 传菜` : `Make ${nameOf(id)} the caller`}
                        onClick={() => {
                          sfx.tap();
                          setTeams({ ...teams, [team]: [id, ...teams[team].filter((x) => x !== id)] });
                        }}
                      >
                        {i === 0 && <Crown size={16} aria-hidden="true" />}
                        {nameOf(id)}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <button
              type="button"
              className="ou-quiet"
              onClick={() => {
                sfx.shuffle();
                haptic(10);
                setTeams(split(shuffle(players).map((p) => p.id)));
              }}
            >
              <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle the teams"}
            </button>
          </div>
        )}
      </GameShell>
    );

  /* ================================================================ the game */
  const { team, phase } = table;
  const turn = table.turns[table.turns.length - 1];
  const over = phase === "end";
  const shown = table.key.map((k, i) => (over || table.up[i] ? k : null));
  const cap = captain(team);
  const status = over ? undefined : timer && endsAt ? ({ kind: "timer", secondsLeft: secs, urgentAt: 10 } as const) : ({ kind: "round", current: table.turns.length + (phase === "call" ? 1 : 0), total: table.coop ? COOP_ROUNDS : undefined } as const);

  const actions = over ? (
    <button type="button" className="btn btn-primary btn-lg" onClick={deal}>
      <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
    </button>
  ) : phase === "call" ? (
    <>
      <HoldKey key={`${table.turns.length}-${team}`} zh={zh} open={open} onOpen={setOpen} onAsk={setAsking} />
      {!asking && !open && (
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!!trouble}
          onClick={() => {
            sfx.woodblock(1.2);
            haptic(12);
            change((t) => call(t, word, n));
          }}
        >
          {zh ? "报出去" : "Call it"}
        </button>
      )}
    </>
  ) : (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-lg"
        disabled={!turn.hits.length}
        onClick={() => {
          sfx.woodblock(0.9);
          change((t) => stop(t));
        }}
      >
        {zh ? "就这些" : "That'll do"}
      </button>
      <button type="button" className="btn btn-primary btn-lg ou-lift" disabled={picked === null} onClick={() => picked !== null && liftIt(picked)}>
        {picked === null ? (zh ? "点一道菜" : "Tap a dish") : zh ? `掀开「${table.words[picked]}」` : `Lift "${table.words[picked]}"`}
      </button>
    </>
  );

  return (
    <GameShell {...shell} status={status} actions={actions} recap={<Clues turns={table.turns} words={table.words} owners={shown} zh={zh} />}>
      <canvas ref={paper} className="ou-confetti" aria-hidden="true" />
      <Score zh={zh} waiting={{ red: waiting(table, "red"), clear: waiting(table, "clear") }} first={table.first} turn={over ? null : team} coop={table.coop} rounds={roundsLeft(table)} />
      <Board words={table.words} shown={shown} up={table.up} lang={table.lang} zh={zh} keyed={open && !over ? table.key : null} picked={picked} fresh={fresh} over={over} onTap={phase === "pick" ? (i) => (sfx.tap(), haptic(8), setPicked(picked === i ? null : i)) : undefined} />
      <div className="ou-talk" data-team={over ? (table.winner ?? "chili") : team} aria-live="polite">
        {over ? (
          <>
            <h2>{table.coop ? (table.winner ? (zh ? "上齐了！" : "All served!") : zh ? "没上齐" : "So close") : zh ? `${teamName(table.winner!, true)}赢了` : `${teamName(table.winner!, false)} wins`}</h2>
            <p>{whySays(table, zh)}</p>
            <Clues turns={table.turns} words={table.words} owners={shown} zh={zh} />
            <ShareTable make={() => ({ lang, words: table.words, owners: table.key, up: table.up, turns: table.turns, winner: table.winner, why: table.why, coop: table.coop })} />
            {run && <NextUp after="orderup" onStart={run.next} onAll={onBack} />}
          </>
        ) : phase === "call" ? (
          asking || open ? (
            <>
              <h2>{zh ? "其他人转头！" : "Everyone else, look away!"}</h2>
              <p>{zh ? "只有传菜员能看。松手就盖回去。" : "Callers only. Let go and it's covered."}</p>
            </>
          ) : (
            <>
              <h2>
                {table.coop ? (zh ? "传菜员报暗号" : "Caller, your clue") : zh ? `${teamName(team, true)}${cap ? ` · ${cap}` : ""} 报暗号` : `${teamName(team, false)}${cap ? ` · ${cap}` : ""}, call it`}
              </h2>
              <div className="ou-form">
                <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={20} placeholder={zh ? "一个词，或者直接说" : "One word, or just say it"} aria-label={zh ? "暗号" : "Clue"} aria-invalid={!!trouble} autoComplete="off" autoCapitalize="off" enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                <Count n={n} onChange={setN} zh={zh} />
              </div>
              {trouble && (
                <p className="ou-warn" role="alert">
                  {troubleSays(trouble.what, trouble.word, zh)}
                </p>
              )}
            </>
          )
        ) : (
          <>
            <Clue turn={turn} left={table.left} zh={zh} />
            {!table.coop && (
              <SureButton
                ask={zh ? `确定犯规？换${teamName(other(team), true)}，再白送一道` : `Sure? ${teamName(other(team), false)} gets the turn and a dish`}
                onSure={() => {
                  const next = change((t) => foul(t, Math.random));
                  if (!next) return;
                  const i = next.turns[next.turns.length - 1].foul;
                  sfx.buzz();
                  if (i !== undefined) setFresh(i);
                  later(1500, () => setFresh(null));
                }}
              >
                {zh ? "暗号犯规" : "That clue breaks the rules"}
              </SureButton>
            )}
          </>
        )}
      </div>
      {devil && <Devil zh={zh} onDone={() => setDevil(false)} />}
    </GameShell>
  );
}

export function Words({ zh, pack, onPick }: { zh: boolean; pack: Pack; onPick: (p: Pack) => void }) {
  return (
    <Choice
      label={zh ? "词" : "Words"}
      value={pack}
      options={[
        { value: "all", label: zh ? "日常" : "Everyday" },
        { value: "van", label: zh ? "温哥华" : "Vancouver" },
      ]}
      onPick={onPick}
    />
  );
}
