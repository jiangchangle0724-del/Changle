import { Check, Megaphone, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { deckName } from "../../data/postit";
import type { PostitReply, PostitView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, useArrivals, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { paperHex } from "./art";
import { paper as sound } from "./feel";
import { NoteCard, NoteSays, Who } from "./notes";
import { markerReady } from "./paper/marker";
import { askingOf, Clues, Forehead, ReplyIcon, sittersOf, verdictOf, type Sitter } from "./parts";
import "./paper/marker-more.css";
import "../../styles/tv-postit.css";

const WRITE_MS = 75_000;
/** how long somebody's note is held up once they have got it */
const SHOW_MS = 4_600;

/**
 * 额头便利贴 on the big screen. Everyone can read the TV, so a word still on a forehead never shows here:
 * each note is a "?" until its owner has it (the server sends nothing more). What the room sees is the
 * game round the words: notes going on, whoever is up and what they ask, everybody's paddle, what is
 * known so far; and when somebody gets theirs, their note comes off and turns over.
 */
export default function TvPostit({ v, sound: loud }: TvViewProps<PostitView>) {
  const { tx, zh } = useLang();
  const { seats, name } = useSeats();
  const people = sittersOf(v.order, seats, (id) => name(id)).filter((p) => p.seat);
  useEffect(() => void markerReady(), []);
  // (a note going on a forehead, an answer, a vote: each its own small sound)
  useArrivals(v.phase === "write" ? v.written : [], loud, () => sound.stick());
  useArrivals(Object.keys(v.replies), loud);
  useArrivals([...(v.claim?.yes ?? []), ...(v.claim?.no ?? [])], loud);
  const { guess, secret } = useGuess(v, people);

  if (v.phase === "write") {
    // the deck the host picked for the notes nobody writes (the mixed bag goes unsaid)
    const pick = v.pick && v.pick !== "mix" ? tx(` · 随机的词：${deckName(v.pick).zh}`, ` · Random notes: ${deckName(v.pick).en}`) : "";
    return (
      <TvShow game="postit" className="tvp is-write" phase={v.phase} clock={<TvClock endsAt={v.endsAt} total={WRITE_MS} sound={loud} />}>
        <div className="tvp-top">
          <h1 className="tvp-head">{tx("给下一位的额头写一张", "Write one for the next forehead")}</h1>
          <p className="tvp-line">{tx("手机上写、画，或者随机来一个。TA 自己看不到，这块屏幕也不显示", "Write it, draw it, or take a random one, on your phone. They can't see it, and neither can this screen")}</p>
          <p className="tvp-count tabular">
            {tx(`${v.written.length}/${people.length} 张贴好了`, `${v.written.length} of ${people.length} stuck on`)}
            {pick}
          </p>
        </div>
        <Row people={people} className="is-floor">
          {(p) => (
            <Who color={p.color} paper={p.paper} bare={!v.written.includes(p.id)} className={v.written.includes(p.id) ? "is-written" : ""}>
              <NoteSays note={null} zh={zh} />
            </Who>
          )}
        </Row>
      </TvShow>
    );
  }

  const tag = <RoundTag>{tx(`猜出来了 ${v.solved.length}/${people.length}`, `${v.solved.length} of ${people.length} got theirs`)}</RoundTag>;

  if (v.phase === "end") {
    const place = new Map(v.solved.map((id, i) => [id, i + 1]));
    const order = [...people].sort((a, b) => (place.get(a.id) ?? 99) - (place.get(b.id) ?? 99));
    return (
      <TvShow game="postit" className="tvp is-end" phase={v.phase} round={tag}>
        <div className="tvp-top">
          <h1 className="tvp-head">{tx("原来你们是……", "So that's who you were")}</h1>
        </div>
        <Row people={order} className="is-over" both place={place}>
          {(p) => (
            <>
              <Forehead p={p} v={v} zh={zh} both />
              {p.id === v.last && <i className="tvp-last">{tx("最后一个", "Last one")}</i>}
            </>
          )}
        </Row>
      </TvShow>
    );
  }

  const up = people.find((p) => p.id === v.turn);
  const rest = people.filter((p) => p.id !== v.turn);
  const asking = askingOf(v, zh);
  const said: Record<string, PostitReply> = v.claim ? Object.fromEntries([...v.claim.yes.map((id) => [id, "yes"]), ...v.claim.no.map((id) => [id, "no"])]) : v.replies;
  const n = { yes: 0, no: 0 };
  for (const r of Object.values(v.claim ? {} : v.replies)) if (r !== "maybe") n[r]++;
  const enough = !v.claim && Object.keys(v.replies).length >= Math.max(1, Math.ceil(rest.filter((p) => p.seat?.on).length * 0.6));
  const verdict = asking && enough ? verdictOf(n) : null;
  const clues = v.clues?.[v.turn] ?? [];
  return (
    <TvShow game="postit" className="tvp is-play" phase={v.phase} round={tag}>
      {up && (
        <div className="tvp-up" key={up.id}>
          <Forehead p={up} v={v} zh={zh} />
          <span className="tvp-name">{up.name}</span>
        </div>
      )}
      <div className="tvp-board">
        {v.claim ? (
          <p className="tvp-question is-claim" key="claim">
            <Megaphone size={64} strokeWidth={2.4} aria-hidden="true" />
            {v.claim.text ? tx(`${up?.name} 猜「${v.claim.text}」，对吗？`, `${up?.name} says "${v.claim.text}". Right?`) : tx(`${up?.name} 要猜了，听好！`, `${up?.name} is guessing. Listen!`)}
          </p>
        ) : asking ? (
          <p className={`tvp-question ${v.spoken ? "is-aloud" : ""}`} key={`${asking}${clues.length}`}>
            {v.spoken && <Megaphone size={56} strokeWidth={2.4} aria-hidden="true" />}
            {v.spoken ? tx("在大声问，听着", "is asking out loud. Listen") : asking}
          </p>
        ) : (
          <p className="tvp-turn" key="turn">
            {v.final ? tx("最后一次机会：问一个，然后猜", "Last chance: one question, then a guess") : tx("轮到你了，问一个「是不是」", "Your turn. Ask a yes-or-no question")}
          </p>
        )}
        {verdict && (
          <p className={`tvp-verdict is-${verdict}`} key={`${verdict}${clues.length}`}>
            <ReplyIcon r={verdict} size={44} />
            {verdict === "yes" ? tx("是！", "Yes!") : verdict === "no" ? tx("不是", "No") : tx("说不准", "Hard to say")}
          </p>
        )}
        <Row people={rest} className="is-rest">
          {(p) => (
            <>
              <Forehead p={p} v={v} zh={zh} secret={p.id === secret} />
              {said[p.id] && (
                <i className={`tvp-paddle is-${said[p.id]}`} key={said[p.id]}>
                  <ReplyIcon r={said[p.id]} size={44} />
                </i>
              )}
            </>
          )}
        </Row>
        <Clues clues={clues} zh={zh}>
          <b>{tx("已经知道", "So far")}</b>
        </Clues>
      </div>
      {guess && <Shown g={guess} v={v} people={people} />}
    </TvShow>
  );
}

/** People in a row (or two, or three: a crowd stands smaller), with their names. */
function Row({ people, className, children, both, place }: { people: Sitter[]; className: string; children: (p: Sitter) => React.ReactNode; /** (their notes are to be read: bigger, sooner in two rows) */ both?: boolean; /** when each got theirs */ place?: Map<string, number> }) {
  const n = people.length;
  const cols = both ? (n <= 5 ? n : Math.ceil(n / 2)) : n <= 8 ? n : Math.ceil(n / 2);
  return (
    <ul className={`tvp-row ${className}`} style={{ "--cols": Math.max(1, cols), "--rows": Math.ceil(n / Math.max(1, cols)) } as CSSProperties}>
      {people.map((p, i) => (
        <li key={p.id} className={p.seat?.on === false ? "is-away" : ""} style={{ "--i": i } as CSSProperties}>
          {children(p)}
          <span className="tvp-name">
            {place?.has(p.id) && <b className={`tabular ${place.get(p.id) === 1 ? "is-first" : ""}`}>{place.get(p.id)}</b>}
            {p.name}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Guess = NonNullable<PostitView["guess"]>;
/**
 * The last guess, while it is up; and, when it was right, whose word is a secret still: it is up in the
 * middle that their note turns over, not on the little figure behind.
 */
function useGuess(v: PostitView, people: Sitter[]): { guess: Guess | null; secret: string | null } {
  const burst = useConfetti();
  const at = v.guess?.at;
  const [seen, setSeen] = useState(at);
  const [turned, setTurned] = useState(at);
  const fire = useRef(burst);
  fire.current = burst;
  useEffect(() => {
    if (!at || at === seen) return;
    const ids = [window.setTimeout(() => setSeen(at), v.guess?.ok ? SHOW_MS : 3400)];
    if (v.guess?.ok && v.phase === "play") {
      const p = people.find((x) => x.id === v.guess?.by);
      ids.push(window.setTimeout(() => fire.current({ x: 0.5, y: 0.5, count: 220, spread: 130, power: 22, ...(p ? { colors: [paperHex(p.paper), "#f5f4fd", "#4be38f", "#ff5fa2", "#ffb82e"] } : {}) }), 900));
      ids.push(window.setTimeout(() => setTurned(at), 1500));
    }
    return () => ids.forEach((id) => window.clearTimeout(id));
    // (its own time on the screen, whatever else comes in meanwhile)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, seen]);
  const guess = v.guess && at !== seen ? v.guess : null;
  return { guess, secret: guess?.ok && at !== turned ? guess.by : null };
}

/** The last guess: a wrong one in a line; a right one, their note off their forehead and turned over for the room. */
function Shown({ g, v, people }: { g: Guess; v: PostitView; people: Sitter[] }) {
  const { tx, zh } = useLang();
  const { name } = useSeats();
  const p = people.find((x) => x.id === g.by);
  if (!g.ok || !p)
    return (
      <p className="tvp-guess is-wrong" key={g.at} role="status">
        <X size={40} strokeWidth={3} aria-hidden="true" />
        {g.text ? tx(`${name(g.by)} 猜「${g.text}」，不对`, `${name(g.by)} guessed "${g.text}": no`) : tx(`${name(g.by)} 猜错了`, `${name(g.by)} guessed wrong`)}
      </p>
    );
  const by = v.by?.[p.id];
  return (
    <div className="tvp-shown" key={g.at} role="status">
      <p className="tvp-guess is-ok">
        <Check size={44} strokeWidth={3} aria-hidden="true" />
        {tx(`${p.name} 猜中了！`, `${p.name} got it!`)}
      </p>
      <div className="tvp-flip">
        <NoteCard paper={p.paper} className="is-front">
          <NoteSays note={null} zh={zh} />
        </NoteCard>
        <NoteCard paper={p.paper} className="is-back">
          <NoteSays note={v.notes[p.id]} ink={v.inks?.[p.id]} zh={zh} both />
        </NoteCard>
      </div>
      {by && by !== p.id && <p className="tvp-by">{tx(`${name(by)} 写的`, `${name(by)} wrote it`)}</p>}
    </div>
  );
}
