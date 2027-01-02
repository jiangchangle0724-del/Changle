import { Crown, DoorClosed, Ear, ImageDown, Minus, Plus, Skull } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { bestCall, FIRST, isZh, NUMBERS, SECOND, unheard, type Medal, type Owner, type Team, type Turn } from "../../shared/passphrase/rules";
import { shareTable, type File25 } from "./poster";
import { numberSays, teamName, teamShort, wideInk, wideLine } from "./say";
import { art, morse, operation } from "./who";

/**
 * The street under the building: each team's van, and how many of its agents are still inside. One who has been found
 * comes down to it by parachute (Scene.tsx, Flight). `mine`: whose phone this is, the first thing somebody new
 * wants to know (`captain`: and that they are its captain). `between`: what a captain's phone has in the middle.
 */
export function Score({ zh, waiting, onTheWay, first, turn, names, mine, captain, between, won, big }: { zh: boolean; waiting: Record<Team, number>; /** in the air (useShow.ts): they count as inside until they land */ onTheWay?: Record<Team, number>; first: Team; turn: Team | null; names?: Partial<Record<Team, ReactNode>>; mine?: Team | null; captain?: boolean; between?: ReactNode; /** once it is over: that van leaves with everybody in it */ won?: Team | null; big?: boolean }) {
  const side = (team: Team) => {
    const all = team === first ? FIRST : SECOND;
    const left = waiting[team] + (onTheWay?.[team] ?? 0);
    return (
      <div className="psp-side" data-team={team} data-turn={turn === team || undefined} data-won={won === team || undefined} data-last={(turn !== null && left === 1) || undefined}>
        <img className="psp-van" src={art(`van-${team}`)} alt="" width={640} height={370} draggable={false} />
        {mine === team && (
          <i className="psp-mine">
            {captain && <Crown size={12} strokeWidth={3} aria-label={zh ? "队长" : "Captain"} />}
            <span>{zh ? "你" : "You"}</span>
          </i>
        )}
        <span className="psp-side-name">
          {/* (on a phone the colour says it: "Red team" and "You" don't fit beside each other) */}
          {big ? teamName(team, zh) : teamShort(team, zh)}
          {names?.[team] && <small>{names[team]}</small>}
        </span>
        <b key={left} className="tabular" aria-label={zh ? `还差 ${left} 个` : `${left} to go`}>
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

/** Dots and dashes, as a strip of tape has them. */
function Morse({ word }: { word: string }) {
  let x = 0;
  const bits = [...morse(word)].flatMap((c, k) => {
    const w = c === "-" ? 9 : 3;
    if (c === " ") return ((x += 5), []);
    x += w + 3;
    return [<rect key={k} x={x - w - 3} width={w} height={3} rx={1.5} />];
  });
  return (
    <svg className="psp-morse" viewBox={`0 0 ${Math.max(1, x - 3)} 3`} width={Math.max(1, x - 3)} height={3} aria-hidden="true">
      {bits}
    </svg>
  );
}

/** The clue in the air, off the telegraph a letter at a time: the word, how many, how many guesses that still allows. */
export function Clue({ turn, left, zh }: { turn: Turn; left?: number; zh: boolean }) {
  const word = turn.word || (zh ? "口头说的暗号" : "Said out loud");
  const w = wideInk(word);
  return (
    <p className="psp-clue" data-team={turn.team} data-long={w > 5.9 || undefined} key={`${turn.word}${turn.n}`}>
      <strong lang={isZh(word) ? "zh-CN" : "en"} style={{ "--w": w.toFixed(2) } as React.CSSProperties}>
        {[...word].map((c, k) => (
          <i key={k} style={{ "--k": k } as React.CSSProperties} data-blank={c === " " || undefined}>
            {c}
          </i>
        ))}
        {turn.word && <Morse word={turn.word} />}
      </strong>
      <b className="tabular">{numberSays(turn.n)}</b>
      {/* (short of room it goes over two lines, at a space) */}
      {left !== undefined && <span>{turn.n <= 0 ? (zh ? "敲几扇 都行" : "No limit") : zh ? `还能敲 ${left}\u00a0扇` : left === 1 ? "1\u00a0knock left" : `${left}\u00a0knocks left`}</span>}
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
    <div className="psp-count" role="group" aria-label={zh ? "几扇窗" : "How many windows"}>
      <button type="button" onClick={() => step(-1)} disabled={at <= 0} aria-label={zh ? "少一扇" : "One fewer"}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <output className="tabular" aria-label={n < 0 ? (zh ? "不限" : "Unlimited") : undefined}>{numberSays(n)}</output>
      <button type="button" onClick={() => step(1)} disabled={at >= NUMBERS.length - 1} aria-label={zh ? "多一扇" : "One more"}>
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
 * screen, during the game). `plain`: the list alone, as it went (headquarters' telegrams: nobody here thought of them).
 */
export function Clues({ turns, words, owners, zh, brief, plain }: { turns: Turn[]; words: string[]; owners: (Owner | null)[]; zh: boolean; brief?: boolean; plain?: boolean }) {
  const best = brief || plain ? null : bestCall(turns);
  const said = turns.filter((c) => !c.quiet);
  if (brief) said.reverse();
  return (
    <section className="psp-clues">
      {best && (
        <div className="psp-best" data-team={best.team}>
          <span>{zh ? "最神暗号" : "Clue of the night"}</span>
          <strong style={{ "--w": wideInk(best.word || (zh ? "（口头说的）" : "(said out loud)")).toFixed(2) } as React.CSSProperties}>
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
                    {c.hits.length ? (zh ? "其实还有" : "also meant") : zh ? "说的是" : "meant"}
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

/** Over the end of a game: what tonight's operation was called. */
export const Op = ({ words, night, zh }: { words: readonly string[]; night?: boolean; zh: boolean }) => {
  const name = operation(words, night);
  return <p className="psp-op">{zh ? `行动「${name.zh}」` : `Operation ${name.en}`}</p>;
};

const MEDALS = {
  caller: { icon: Crown, zh: "最神队长", en: "Captain of the night", says: (n: number, zh: boolean) => (zh ? `一条暗号带出 ${n} 个` : `${n} agents with one clue`) },
  ears: { icon: Ear, zh: "顺风耳", en: "Sharpest ears", says: (n: number, zh: boolean) => (zh ? `敲对了 ${n} 扇窗` : `${n} right windows`) },
  killer: { icon: Skull, zh: "惊动刺客", en: "Met the assassin", says: (_: number, zh: boolean) => (zh ? "胆子最大" : "Nerves of steel") },
  doors: { icon: DoorClosed, zh: "专敲错门", en: "Wrong door, again", says: (n: number, zh: boolean) => (zh ? `敲错了 ${n} 次` : `${n} wrong knocks`) },
} as const;
/** Who did what best, once it is over. */
export function Medals({ medals, zh, face }: { medals?: readonly Medal[]; zh: boolean; /** somebody's face and name */ face: (id: string) => ReactNode }) {
  const real = (medals ?? []).filter((m) => m.who.some((id) => face(id)));
  if (!real.length) return null;
  return (
    <ul className="psp-medals">
      {real.map((m) => {
        const { icon: Icon, says, ...name } = MEDALS[m.what];
        return (
          <li key={m.what} data-medal={m.what}>
            <Icon size={18} aria-hidden="true" />
            <span>
              <b>{name[zh ? "zh" : "en"]}</b>
              <small>{says(m.n, zh)}</small>
            </span>
            <span className="psp-medal-who">
              {m.who.slice(0, 4).map((id) => (
                <span key={id}>{face(id)}</span>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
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

/** The main button while somebody chooses a window: it says which, and a long word is smaller, never cut. */
export const GoButton = ({ says, disabled, onClick }: { says: string; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className="btn btn-primary btn-lg psp-go" style={{ "--w": wideLine(says).toFixed(2) } as React.CSSProperties} disabled={disabled} onClick={onClick}>
    {says}
  </button>
);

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
