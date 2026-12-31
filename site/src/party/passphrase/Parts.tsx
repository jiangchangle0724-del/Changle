import { Crown, ImageDown, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { bestCall, FIRST, NUMBERS, SECOND, unheard, type Owner, type Team, type Turn } from "../../shared/passphrase/rules";
import { shareTable, type File25 } from "./poster";
import { numberSays, teamName, teamShort } from "./say";

/**
 * Both teams and how many of their agents are still out there. `mine`: whose phone this is, the first thing somebody new
 * wants to know (`captain`: and that they are its captain). `between`: what a captain's phone has in the middle.
 */
export function Score({ zh, waiting, first, turn, names, mine, captain, between, big }: { zh: boolean; waiting: Record<Team, number>; first: Team; turn: Team | null; names?: Partial<Record<Team, ReactNode>>; mine?: Team | null; captain?: boolean; between?: ReactNode; big?: boolean }) {
  const side = (team: Team) => {
    const all = team === first ? FIRST : SECOND;
    const left = waiting[team];
    return (
      <div className="psp-side" data-team={team} data-turn={turn === team || undefined}>
        <span className="psp-side-name">
          {/* (on a phone the colour says it: "Red team" and "You" don't fit beside each other) */}
          {big ? teamName(team, zh) : teamShort(team, zh)}
          {mine === team && (
            <i className="psp-mine" data-captain={captain || undefined}>
              {captain && <Crown size={12} strokeWidth={3} aria-label={zh ? "队长" : "Captain"} />}
              <span>{zh ? "你" : "You"}</span>
            </i>
          )}
          {names?.[team] && <small>{names[team]}</small>}
        </span>
        <b className="tabular" aria-label={zh ? `还差 ${left} 个` : `${left} to go`}>
          {left}
        </b>
        <span className="psp-pips" aria-hidden="true">
          {Array.from({ length: all }, (_, i) => (
            <i key={i} data-done={i < all - left || undefined} />
          ))}
        </span>
      </div>
    );
  };
  return (
    <div className="psp-score" data-big={big || undefined}>
      {side("red")}
      {between}
      {side("blue")}
    </div>
  );
}

/** The clue in the air: the word, how many, how many guesses that still allows. */
export function Clue({ turn, left, zh }: { turn: Turn; left?: number; zh: boolean }) {
  return (
    <p className="psp-clue" data-team={turn.team} key={`${turn.word}${turn.n}`}>
      <strong>{turn.word || (zh ? "口头说的暗号" : "Said out loud")}</strong>
      <b className="tabular">{numberSays(turn.n)}</b>
      {left !== undefined && <span>{turn.n <= 0 ? (zh ? "想翻几张翻几张" : "Turn as many as you like") : zh ? `还能翻 ${left} 张` : left === 1 ? "1 guess left" : `${left} guesses left`}</span>}
    </p>
  );
}

/** 0 to 9, then as many as you like, one at a time. */
export function Count({ n, onChange, zh }: { n: number; onChange: (n: number) => void; zh: boolean }) {
  const at = NUMBERS.indexOf(n);
  const step = (by: number) => {
    onChange(NUMBERS[at + by]);
    sfx.tap();
    haptic(6);
  };
  return (
    <div className="psp-count" role="group" aria-label={zh ? "几张牌" : "How many cards"}>
      <button type="button" onClick={() => step(-1)} disabled={at <= 0} aria-label={zh ? "少一张" : "One fewer"}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <output className="tabular" aria-label={n < 0 ? (zh ? "不限" : "Unlimited") : undefined}>{numberSays(n)}</output>
      <button type="button" onClick={() => step(1)} disabled={at >= NUMBERS.length - 1} aria-label={zh ? "多一张" : "One more"}>
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Every clue so far in one line, the latest first, for the middle of a game ("what was the one before?"): a dot for each
 * card it was about, full when it was found. It scrolls sideways.
 */
export function Past({ turns, zh }: { turns: readonly Turn[]; zh: boolean }) {
  const said = turns.filter((c) => !c.quiet && !c.foul);
  if (!said.length) return null;
  return (
    <ol className="psp-past" aria-label={zh ? "说过的暗号" : "Clues so far"}>
      {said.reverse().map((c, k) => (
        <li key={said.length - k} data-team={c.team} aria-label={`${c.word || (zh ? "口头说的" : "Said out loud")} ${numberSays(c.n)}${zh ? `，找到 ${c.hits.length} 个` : `, ${c.hits.length} found`}`}>
          <strong>{c.word || (zh ? "口头" : "aloud")}</strong>
          <span className="psp-dots" aria-hidden="true">
            {Array.from({ length: Math.max(c.n, c.hits.length) }, (_, i) => (
              <i key={i} data-found={i < c.hits.length || undefined} />
            ))}
            {c.n < 0 && "∞"}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Every clue of the game and what it brought out; the best one first. Once it is over, also the cards the captain had in
 * mind and nobody found, which is what everybody talks about then. `brief`: the list alone, the latest first (the big
 * screen, during the game).
 */
export function Clues({ turns, words, owners, zh, brief }: { turns: Turn[]; words: string[]; owners: (Owner | null)[]; zh: boolean; brief?: boolean }) {
  const best = brief ? null : bestCall(turns);
  const said = turns.filter((c) => !c.quiet);
  if (brief) said.reverse();
  return (
    <section className="psp-clues">
      {best && (
        <div className="psp-best" data-team={best.team}>
          <span>{zh ? "最神暗号" : "Clue of the night"}</span>
          <strong>
            {best.word || (zh ? "（口头说的）" : "(said out loud)")} <b className="tabular">{numberSays(best.n)}</b>
          </strong>
          <small>{zh ? `一次带出 ${best.hits.length} 个：${best.hits.map((i) => words[i]).join("、")}` : `${best.hits.length} at once: ${best.hits.map((i) => words[i]).join(", ")}`}</small>
        </div>
      )}
      {said.length > 0 && (
        <ol aria-label={zh ? "这局的暗号" : "Every clue"}>
          {said.map((c, k) => (
            <li key={k} data-team={c.team}>
              <strong>
                {c.word || (zh ? "（口头）" : "(aloud)")} <b className="tabular">{numberSays(c.n)}</b>
              </strong>
              <span>
                {c.hits.map((i) => (
                  <em key={i} data-owner={c.team}>
                    {words[i]}
                  </em>
                ))}
                {c.miss !== undefined && <em data-owner={owners[c.miss] ?? "civil"}>{words[c.miss]}</em>}
                {c.foul && <em data-owner="foul">{zh ? "犯规" : "Foul"}</em>}
                {unheard(c).length > 0 && (
                  <span className="psp-meant">
                    {zh ? "其实还有" : "also meant"}
                    {unheard(c).map((i) => (
                      <em key={i}>{words[i]}</em>
                    ))}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The case as a picture to send round. */
export function ShareTable({ make }: { make: () => File25 }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const file = make();
  const zh = file.lang === "zh";
  return (
    <button
      type="button"
      className="btn btn-ghost psp-share"
      data-follow="no"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        haptic(10);
        shareTable(file)
          .then((out) => {
            if (out) trackShare("passphrase");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下这份档案" : "Save this case file"}
    </button>
  );
}

/** Pressed once it asks, pressed again it does it; left alone, it goes back. `label`: what it is, when it is only a sign. */
export function SureButton({ ask, label, children, onSure, disabled }: { ask: string; label?: string; children: ReactNode; onSure: () => void; disabled?: boolean }) {
  const [sure, setSure] = useState(false);
  const asked = useRef(0);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(t);
  }, [sure]);
  return (
    <button
      type="button"
      className="psp-quiet"
      data-sure={sure || undefined}
      // (nobody has to press it: the cards stay in view)
      data-follow="no"
      aria-label={sure ? undefined : label}
      disabled={disabled}
      onClick={() => {
        // (a quick double tap is one press: it asks)
        if (sure && performance.now() - asked.current < 400) return;
        asked.current = performance.now();
        haptic(8);
        if (sure) onSure();
        setSure(!sure);
      }}
    >
      {sure ? ask : children}
    </button>
  );
}
