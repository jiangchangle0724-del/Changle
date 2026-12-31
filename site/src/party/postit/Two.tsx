import { Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { HeadsDeck } from "../../data/postit";
import type { T } from "../../i18n";
import { withLink } from "../../lib/passOn";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import { useQr } from "../../online/qr";
import { canShare, copyText } from "../../online/share";
import type { usePenalty } from "../../games/GameShell";
import { useWakeLock } from "../sensors";
import { paperHex } from "./art";
import { useDue } from "./due";
import { tick } from "./feel";
import { NoteSays, Who } from "./notes";
import { dealPair, pairLink, type Pair } from "./pair";
import { Reveal } from "./Reveal";
import { TEAMS } from "./teams";
import { WornStage, type WhoSaid } from "./WornStage";
import { markSeen, pileOf } from "./words";
import "./face.css";
import "./worn.css";

/**
 * code: the other one scans it. ready: this phone was opened by such a code, or by itself again in the middle of it.
 * worn: it is on a forehead (WornStage.tsx). won: said it, and takes the note off. over: what it was.
 */
type Step = "code" | "ready" | "worn" | "won" | "over";
export type TwoKept = {
  pair: Pair;
  /** the other half, as the code has it (only the phone that made it) */
  code?: string;
  /** which of the words it is, from 0 */
  at: number;
  step: Step;
  who?: WhoSaid;
  /** how often this side was first, and the other one */
  wins: [number, number];
};

/**
 * 面对面 with a phone each: one of them picks the deck and shows a code, the other one scans it, and both go up on
 * foreheads. Nothing goes between the two phones after that (pair.ts): each has its own words, covers them when it
 * comes down, and is told by whoever holds it who was first.
 */
export function useTwo({
  deck,
  family,
  zh,
  feels,
  wake,
  penalty,
  saved,
  onOut,
  onShelf,
}: {
  deck: HeadsDeck;
  family: boolean;
  zh: boolean;
  /** the phone feels itself move */
  feels: boolean;
  /** ask it to (from a tap: an iPhone wants to be asked) */
  wake: () => Promise<unknown>;
  penalty: ReturnType<typeof usePenalty>;
  saved?: TwoKept;
  /** what was on the forehead is no secret any more */
  onOut: (words: T[]) => void;
  /** back to the decks */
  onShelf: () => void;
}) {
  // (a page that was closed while it was up there starts again from the button: the word is not to be seen)
  const [s, setS] = useState<TwoKept | null>(() => (saved ? { ...saved, step: saved.step === "worn" ? "ready" : saved.step } : null));
  const [sent, setSent] = useState(false);
  const lang = zh ? "zh" : "en";
  const due = useDue(penalty);
  useWakeLock(s?.step === "worn" || s?.step === "won" || s?.step === "code");
  const move = (to: Partial<TwoKept>) => setS((x) => x && { ...x, ...to });
  const word = s ? s.pair.words[s.at % s.pair.words.length] : null;
  /** whoever made the code is one side, whoever scanned it the other: the paper on their phone says which */
  const side = TEAMS[s?.code ? 0 : 1];
  const you = zh ? "你" : "You";

  const start = () => {
    const { words, code } = dealPair(deck, pileOf(deck, family));
    setSent(false);
    setS({ pair: { deck: deck.id, name: deck.name, words }, code, at: 0, step: "code", wins: [0, 0] });
  };
  const join = (pair: Pair) => setS({ pair, at: 0, step: "ready", wins: [0, 0] });

  // it has been up there: not again tonight, and on a friend's pad it lies face up
  const step = s?.step;
  const counted = useRef(saved?.step === "over" ? saved.at : -1);
  useEffect(() => {
    if (!s || !word) return;
    if (step === "worn") markSeen(word);
    if (step !== "over" || counted.current === s.at) return;
    counted.current = s.at;
    onOut([word]);
    if (s.who !== "me") due.soon({ who: [you], kind: "sip", note: s.who === "none" ? (zh ? "谁也没猜出来" : "Neither got it") : zh ? "没先猜出来" : "Second to get it" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, s?.at]);

  /** A tap that moves the game on. */
  const go = (to: () => void) => {
    tick();
    afterTap(to);
  };
  const up = async () => {
    tick();
    await wake();
    move({ step: "worn" });
  };
  const told = (who: WhoSaid) => s && move({ who, step: who === "me" ? "won" : "over", wins: [s.wins[0] + (who === "me" ? 1 : 0), s.wins[1] + (who === "them" ? 1 : 0)] });
  const next = () => {
    track("again", "postit", "one");
    move({ at: (s?.at ?? 0) + 1, step: "worn", who: undefined });
  };

  const link = s?.code ? pairLink(s.code) : "";
  const qr = useQr(link);
  /** Not everybody can scan: the link by the phone's own share sheet, or copied. */
  const send = async () => {
    tick();
    if (canShare()) {
      try {
        await navigator.share(withLink(zh ? "和我面对面：打开，把手机举到额头上" : "Face off with me: open this and hold the phone to your forehead", link));
        track("share", "postit", "one");
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        // (it wouldn't: the link is copied instead)
      }
    }
    if (await copyText(link)) {
      track("share", "postit", "one");
      setSent(true);
    }
  };

  const btn = (key: string, text: string, does: () => void, main = false) => (
    <button key={key} type="button" className={`btn ${main ? "btn-primary " : ""}btn-lg`} onClick={does}>
      {text}
      <Tick />
    </button>
  );
  const another = () => {
    setS(null);
    onShelf();
  };

  let actions: ReactNode;
  let body: ReactNode = null;
  const range = s?.pair.name[lang] ?? "";
  if (s?.step === "code") {
    actions = (
      <>
        {btn("back", zh ? "换一本词" : "Another deck", () => go(another))}
        {btn("scanned", zh ? "扫好了" : "They're in", () => void up(), true)}
      </>
    );
    body = (
      <section className="pi-code">
        <h2 className="pl-board-title">{zh ? "让对面扫一下" : "They scan this"}</h2>
        <div className="pi-code-note" style={{ "--paper": paperHex("lemon") } as CSSProperties} role="img" aria-label={zh ? "给对面扫的二维码" : "A code for the other phone to scan"} data-link={link}>
          <span dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
        <p className="pi-code-says">
          {zh ? (
            <>
              相机扫开就能玩，词都出自<strong>{range}</strong>
            </>
          ) : (
            <>
              With their camera, and they're in. Words from <strong>{range}</strong>
            </>
          )}
        </p>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => void send()}>
          <Share2 size={16} strokeWidth={2.4} aria-hidden="true" />
          <span role="status">{sent ? (zh ? "链接复制好了，发给对面" : "Link copied. Send it over") : zh ? "扫不了？发链接" : "Can't scan? Send a link"}</span>
          <Tick />
        </button>
      </section>
    );
  } else if (s?.step === "ready") {
    actions = btn("up", zh ? "准备好了" : "I'm ready", () => void up(), true);
    body = (
      <div className="pass-curtain pi-hand">
        <Who color={side.who} paper={side.paper} className="pi-hand-who side-picture">
          <NoteSays note={null} zh={zh} />
        </Who>
        <p className="pass-lead">{zh ? "和对面一人一个词，都是" : "A word each, both from"}</p>
        <p className="pass-name">{range}</p>
        <p className="pi-hand-says">{zh ? "手机举到额头上，只有对面看得到你的词。放下来，它自己盖住" : "Phone to your forehead: only the other one sees your word. Take it down and it covers itself"}</p>
      </div>
    );
  } else if (s?.step === "worn" && word) {
    body = <WornStage key={s.at} word={word} paper={side.paper} range={range} points={s.wins[0]} zh={zh} feels={feels} first={s.at === 0} onSaid={told} onLeave={() => move({ step: s.code && s.at === 0 ? "code" : "ready" })} />;
  } else if (s?.step === "won" && word) {
    body = <Reveal color={side.who} paper={side.paper} note={word} title={zh ? "你说中了！" : "You got it!"} zh={zh} onDone={() => move({ step: "over" })} />;
  } else if (s?.step === "over" && word) {
    actions = (
      <>
        {btn("deck", zh ? "换一本词" : "Another deck", () => go(due.on(another)))}
        {btn("next", zh ? "再来一张" : "Go again", () => go(due.on(next)), true)}
      </>
    );
    body = (
      <section className="pi-outcome is-one">
        <h2 className="pl-board-title">{s.who === "me" ? (zh ? "你先说中" : "You were first") : s.who === "them" ? (zh ? "对面先说中" : "They were first") : zh ? "谁也没猜出来" : "Neither of you got it"}</h2>
        <ul className="pi-outcome-two">
          <li className={s.who === "me" ? "is-won" : ""}>
            <span className="pi-outcome-who">
              <Who color={side.who} paper={side.paper}>
                <NoteSays note={word} zh={zh} both />
              </Who>
              {s.who === "me" && <img className="pi-outcome-crown" src="/art/v1/rogue/crown.webp" alt="" width={280} height={280} draggable={false} />}
            </span>
            <strong>{zh ? "你头上是这个" : "This was on your head"}</strong>
          </li>
        </ul>
        <p className="pi-outcome-score" aria-label={zh ? `你 ${s.wins[0]}，对面 ${s.wins[1]}` : `You ${s.wins[0]}, them ${s.wins[1]}`}>
          <span>{you}</span>
          <b className="tabular">{s.wins[0]}</b>
          <i aria-hidden="true">:</i>
          <b className="tabular">{s.wins[1]}</b>
          <span>{zh ? "对面" : "Them"}</span>
        </p>
      </section>
    );
  }

  return {
    /** what is kept for a phone that closes in the middle of it */
    kept: useMemo<TwoKept | undefined>(() => s ?? undefined, [s]),
    going: !!s,
    actions,
    body,
    start,
    join,
  };
}

