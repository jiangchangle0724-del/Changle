// 变回玩家 and 退出 on this game's own big screen (Steve, 2026-12-22: 「电视的屏幕要有选项可以退出和可以选择变回玩家」).
// The same two, in the same words, as on changle.ca/tv (site/src/tv/ways.tsx): this device plays from now on, or it
// goes back to the front page and the game goes on on the phones. Along the top while somebody touches the mouse or
// the screen; a tap where one was only brings them back. It asks first when others are looking at this screen.
import { useEffect, useRef, useState } from "preact/hooks";

type Way = "play" | "exit";

const SAY = {
  zh: {
    play: "变回玩家",
    exit: "退出",
    stay: "接着当大屏",
    title: { play: "这台变回玩家？", exit: "退出大屏？" },
    text: { play: "大屏画面会关掉，大家在手机上接着玩。", exit: "桌子还在，大家在手机上接着玩。" },
  },
  en: {
    play: "Play instead",
    exit: "Exit",
    stay: "Keep the big screen",
    title: { play: "Play here instead?", exit: "Exit the big screen?" },
    text: { play: "The big picture goes away, and everyone plays on with their phones.", exit: "The table stays open, and everyone plays on with their phones." },
  },
};

const DRAWN: Record<Way, string> = {
  play: "M6 11h4M8 9v4M15 12h.01M18 10h.01M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z",
  exit: "m16 17 5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
};

/** Whether somebody has moved the mouse, tapped, or pressed a key of a remote in the last few seconds. */
function useAwake(ms: number): boolean {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    let timer = 0;
    const wake = () => {
      setAwake(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAwake(false), ms);
    };
    wake();
    const on = ["pointermove", "pointerdown", "keydown"] as const;
    for (const name of on) window.addEventListener(name, wake);
    return () => {
      window.clearTimeout(timer);
      for (const name of on) window.removeEventListener(name, wake);
    };
  }, [ms]);
  return awake;
}

/** While they can't be seen, and until the tap that brought them back is over (a phone sends its click when the finger is up again). */
function useUnseen(hidden: boolean): boolean {
  const [held, setHeld] = useState(false);
  const now = useRef(hidden);
  now.current = hidden;
  useEffect(() => {
    let timer = 0;
    const down = () => {
      if (!now.current) return;
      setHeld(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setHeld(false), 500);
    };
    window.addEventListener("pointerdown", down, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", down, true);
    };
  }, []);
  return hidden || held;
}

export function TvWays({ lang, people, started, onPlay }: { lang: "zh" | "en"; /** somebody is in the room */ people: boolean; /** the game is on */ started: boolean; /** (left out: there is nothing to play at) */ onPlay?: () => void }) {
  const say = SAY[lang];
  // (a finger has to find its button again after the tap; a mouse is on its way there already)
  const awake = useAwake(!started ? 15_000 : window.matchMedia("(any-pointer: coarse)").matches ? 6_000 : 2_600);
  const unseen = useUnseen(!awake);
  const [way, setWay] = useState<Way | null>(null);
  const take = (to: Way) => (to === "play" ? onPlay?.() : window.location.assign("/"));
  const want = (to: Way) => (people && (started || to === "exit") ? setWay(to) : take(to));
  return (
    <>
      <div class={`tv-ways${started ? " is-game" : ""}${awake ? "" : " is-idle"}${unseen ? " is-unseen" : ""}`}>
        {(onPlay ? (["play", "exit"] as const) : (["exit"] as const)).map((to) => (
          <button key={to} type="button" data-way={to} onClick={() => want(to)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d={DRAWN[to]} />
            </svg>
            {say[to]}
          </button>
        ))}
      </div>
      {way && <Ask title={say.title[way]} text={say.text[way]} yes={say[way]} stay={say.stay} onYes={() => take(way)} onStay={() => setWay(null)} />}
    </>
  );
}

/** Staying is the big button, and what Enter, Esc and a tap beside the card do. */
function Ask({ title, text, yes, stay, onYes, onStay }: { title: string; text: string; yes: string; stay: string; onYes: () => void; onStay: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const big = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    box.current?.showModal();
    big.current?.focus();
  }, []);
  return (
    <dialog
      class="tv-ask"
      ref={box}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onStay();
      }}
      onClick={(event) => event.target === event.currentTarget && onStay()}
    >
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
        <button type="button" onClick={onYes}>
          {yes}
        </button>
        <button type="button" class="is-stay" ref={big} onClick={onStay}>
          {stay}
        </button>
      </div>
    </dialog>
  );
}
