import { Dices, Send, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ideasFor, type Idea } from "../../data/dramaIdeas";
import { dressRole, isDress } from "../../data/dramaSets";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { MembersAi } from "../../member/MembersAi";
import { IDEA_CHARS, IDEAS_EACH, IDEAS_MOST } from "../../shared/dramaScene";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import type { Face } from "./parts";
import { Puppet } from "./Puppet";
import { lookFor } from "./puppetArt";
import { dramaSfx } from "./sound";
import type { SceneWriterAi, WriterOff } from "./writerAi";
import "./own.css";

/*
 * 现编一出 (Dec 21): the table says what the next act is about, and an AI writes it on the spot, every line
 * of it. Two screens: throwing in ideas (a word, a sentence, or a tap on one of ours), then the
 * typewriter, where everyone watches the title, the roles and the lines arrive.
 */

/** Why there's no scene, for the host. */
const WHY: Record<Exclude<WriterOff, "limit">, T> = {
  cap: { zh: "这个月的 AI 额度用完了，先演现成的剧本。", en: "No AI left this month. Play one from the book." },
  key: { zh: "AI 编剧今天不在，先演现成的剧本。", en: "The AI playwright is out today. Play one from the book." },
  timeout: { zh: "编剧卡壳了，这次不算次数，再试一次？", en: "Writer's block. That one didn't count: try again?" },
  error: { zh: "没写成，这次不算次数，再试一次？", en: "It didn't come out. That one didn't count: try again?" },
  words: { zh: "有个点子不能演，拿掉它再试试。", en: "One of the ideas can't be played. Take it out and try again." },
};

const shuffled = (list: Idea[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** A slip of paper with an idea on it, never quite straight. */
const tilt = (n: number) => `${[-1.6, 1.1, -0.7, 1.8, -1.2, 0.8][n % 6]}deg`;

/**
 * Throw in ideas: type one, or tap one of ours. `host` (the phone, when there's only one) may take any
 * back; a guest only their own. `ai` is the writer, on the host's phone.
 */
export function Ideas({ v, me, host, face, ai, onIdea, onTake, between }: { v: DramaView; me: string; host: boolean; face?: Face; ai?: SceneWriterAi; onIdea: (text: string) => void; onTake: (n: number) => void; between?: boolean }) {
  const { lang, family } = useStore();
  const zh = lang === "zh";
  const ideas = v.own?.ideas ?? [];
  const [text, setText] = useState("");
  const mine = ideas.filter((x) => x.by === me).length;
  const full = ideas.length >= IDEAS_MOST || (!host && mine >= IDEAS_EACH);
  const [pool, setPool] = useState(() => shuffled(ideasFor(v.level, family)));
  useEffect(() => setPool(shuffled(ideasFor(v.level, family))), [v.level, family]);
  // (a spicy table's own ideas first; on one phone the list is the same one, added to)
  const had = ideas.map((x) => x.n).join();
  const offered = useMemo(() => {
    const left = pool.filter((x) => !ideas.some((y) => y.text === x.zh || y.text === x.en));
    return (v.level === "spicy" && !family ? [...left.filter((x) => x.hot), ...left.filter((x) => !x.hot)] : left).slice(0, 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, had, v.level, family]);
  const add = (t: string) => {
    if (!t.trim() || full) return;
    onIdea(t.trim());
    dramaSfx.swish(0.7);
    haptic(8);
  };
  // what an AI does is the members' (docs/membership.md): the button under it plays one from the book
  if (ai?.off === "limit")
    return (
      <section className="dm-own" aria-label={zh ? "现编一出" : "Made to order"}>
        <MembersAi
          lang={lang}
          title={{ zh: "AI 编剧，会员专用", en: "AI plays are for members" }}
          line={{ zh: "每人丢一个点子，AI 当场写成一出戏，台词都写好", en: "Everyone throws in an idea and AI writes the play, every line of it" }}
        />
      </section>
    );
  const why = ai?.off ? (zh ? WHY[ai.off].zh : WHY[ai.off].en) : null;
  const left = ai?.left;
  return (
    <section className="dm-own" aria-label={zh ? "丢点子" : "Throw in ideas"}>
      {between && <h3>{zh ? "下一幕演什么？" : "What's the next act about?"}</h3>}
      <form
        className="dm-own-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || full) return;
          add(text);
          setText("");
        }}
      >
        <input
          value={text}
          maxLength={IDEA_CHARS}
          onChange={(e) => setText(e.target.value)}
          disabled={full}
          enterKeyHint="send"
          autoComplete="off"
          aria-label={zh ? "说一句话：下一幕演什么" : "Say what the next act is about"}
          placeholder={full ? (host ? (zh ? "点子够多了，开写吧" : "Plenty. Time to write") : zh ? "你的点子收到了" : "Got your ideas") : zh ? "说一句话，或者一个词" : "A sentence, or just a word"}
        />
        <button type="submit" disabled={!text.trim() || full} aria-label={zh ? "丢进去" : "Throw it in"}>
          <Send size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </form>
      {ideas.length > 0 && (
        <ul className="dm-own-slips" aria-label={zh ? "已经有的点子" : "Ideas so far"}>
          {ideas.map((x) => {
            const can = host || x.by === me;
            return (
              <li key={x.n} style={{ ["--tilt" as string]: tilt(x.n) }}>
                <button type="button" disabled={!can} onClick={() => { sfx.tap(); onTake(x.n); }}>
                  {can && <span className="dm-sr">{zh ? "拿掉：" : "Take out: "}</span>}
                  {face && <span className="dm-own-by" aria-hidden="true">{face(x.by, 28)}</span>}
                  <span>{x.text}</span>
                  {can && <X size={14} strokeWidth={3} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!full && (
        <div className="dm-own-offer" role="group" aria-label={zh ? "现成的点子，点一下就丢进去" : "Ready-made ideas: tap to throw one in"}>
          <button type="button" className="dm-own-dice" aria-label={zh ? "换一批" : "Others"} onClick={() => { sfx.tap(); setPool((p) => shuffled(p)); }}>
            <Dices size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
          {offered.map((x) => (
            <button key={x.zh} type="button" onClick={() => add(zh ? x.zh : x.en)}>
              {zh ? x.zh : x.en}
            </button>
          ))}
        </div>
      )}
      {why ? (
        <p className="dm-own-why" role="status">{why}</p>
      ) : (
        <p className="dm-own-left">
          {ai && typeof left === "number" && (zh ? `今天还能写 ${left} 出。` : `${left} more today. `)}
          {zh ? "点子会发给 AI 写剧本，别写真名。" : "Ideas go to an AI to be written up: no real names."}
        </p>
      )}
    </section>
  );
}

/** The ideas so far, on the big screen: each slip lands as somebody throws it. */
export function Slips({ v }: { v: DramaView }) {
  const { lang } = useStore();
  const ideas = v.own?.ideas ?? [];
  if (!ideas.length) return null;
  return (
    <ul className="dm-type-ideas tvd-slips" aria-label={lang === "zh" ? "已经有的点子" : "Ideas so far"}>
      {ideas.slice(-5).map((x) => (
        <li key={x.n} style={{ ["--tilt" as string]: tilt(x.n) }}>{x.text}</li>
      ))}
    </ul>
  );
}

/** The host's main button while ideas come in: writes the scene, or plays one from the book when the AI is out. */
export function WriteButton({ v, ai, blocked, onBook }: { v: DramaView; ai: SceneWriterAi; blocked: boolean; onBook: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const n = v.own?.ideas.length ?? 0;
  return (
    <button type="button" className="btn btn-primary btn-lg dm-main" disabled={blocked || ai.busy} onClick={() => (ai.shut ? onBook() : void ai.write())}>
      {!ai.shut && <Sparkles size={18} strokeWidth={2.4} aria-hidden="true" />}
      {blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : ai.shut ? (zh ? "演现成的剧本" : "Play one from the book") : n ? (zh ? "写成一出戏" : "Write our play") : zh ? "随便写一出" : "Surprise us"}
    </button>
  );
}

/** The host's button between acts, the same way. */
export const nextWritten = (v: DramaView, ai: SceneWriterAi, zh: boolean) => (ai.shut ? (zh ? "下一幕" : "Next act") : v.own?.ideas.length ? (zh ? "写下一幕" : "Write the next act") : zh ? "随便写一出" : "Surprise us");

/* ------------------------------------------------------------------ the typewriter */

/** A few letters more every beat, with the key's click; all at once with reduced motion. */
function useTyped(text: string, sound: boolean, ms = 85) {
  const [n, setN] = useState(0);
  const all = Array.from(text).length;
  useEffect(() => {
    setN(0);
    if (!text) return;
    if (reduced()) {
      setN(all);
      return;
    }
    const step = Math.max(1, Math.round(all / 22));
    const id = window.setInterval(() => {
      setN((k) => {
        if (k >= all) {
          window.clearInterval(id);
          return k;
        }
        if (sound) dramaSfx.key();
        return Math.min(all, k + step);
      });
    }, ms);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return { shown: Array.from(text).slice(0, n).join(""), done: n >= all };
}

/** The machine itself, cut out of paper like everyone in the show. */
function Machine() {
  return (
    <svg className="dm-type-machine" viewBox="0 0 360 132" aria-hidden="true" focusable="false">
      <g className="dm-type-roller">
        <rect x="22" y="6" width="316" height="22" rx="11" />
        <circle cx="16" cy="17" r="14" />
        <circle cx="344" cy="17" r="14" />
      </g>
      <path className="dm-type-body" d="M52 26 H308 C320 26 324 34 328 48 L350 112 C354 124 346 128 336 128 H24 C14 128 6 124 10 112 L32 48 C36 34 40 26 52 26 Z" />
      <path className="dm-type-shade" d="M44 58 H316 L324 82 H36 Z" />
      <g className="dm-type-keys">
        {[0, 1, 2].map((r) =>
          Array.from({ length: 11 - r }, (_, k) => <circle key={`${r}-${k}`} cx={62 + r * 12 + k * (236 - r * 24) / (10 - r)} cy={72 + r * 18} r="7" style={{ ["--k" as string]: (r * 7 + k * 3) % 11 }} />),
        )}
      </g>
    </svg>
  );
}

/** What the playwright is up to before there's a title: it thinks for a while. `torn`: the sheet goes over its shoulder. */
const THINKING: (T & { torn?: true })[] = [
  { zh: "正在想一个好故事……", en: "Thinking up a story..." },
  { zh: "把你们的点子往一块儿拧……", en: "Twisting your ideas together..." },
  { zh: "第一稿撕了，重来……", en: "Tearing up the first draft...", torn: true },
  { zh: "琢磨谁看着最像坏人……", en: "Working out who looks guiltiest..." },
  { zh: "自己先笑了一会儿……", en: "Laughing at its own joke..." },
  { zh: "第二稿也撕了……", en: "There goes the second draft...", torn: true },
  { zh: "给每个人找个借口……", en: "Finding everyone an excuse..." },
  { zh: "有了！先憋着不说……", en: "Got it! Not a word yet..." },
];
const THINK_MS = 4200;

/** A draft that didn't make it, crumpled up. */
function Crumpled() {
  return (
    <svg className="dm-type-ball" viewBox="0 0 60 56" aria-hidden="true" focusable="false">
      <path d="M14 8 L28 3 L43 7 L55 19 L57 33 L47 47 L33 53 L17 50 L5 38 L3 22 Z" />
      <path className="is-fold" d="M14 8 L24 21 L43 7 M24 21 L3 22 M24 21 L31 35 L57 33 M31 35 L17 50 M31 35 L47 47 M55 19 L40 25" />
    </svg>
  );
}

/**
 * It's being written: the title as it's typed, who's in it as they're named, and a stroke for every
 * line that's done. The same on every phone and the big screen (`big`), from what the host's phone
 * passes on.
 */
export function Writing({ v, sound, big }: { v: DramaView; sound: boolean; big?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const w = v.own!.writing!;
  const ideas = v.own!.ideas;
  const title = w.title ? (zh ? w.title.zh : w.title.en) : "";
  const typed = useTyped(title, sound);
  const lines = useRef(w.lines);
  // a role comes on: the bell at the end of a line; a line done: the carriage goes back
  const roles = useRef(w.roles.length);
  useEffect(() => {
    if (sound && w.roles.length > roles.current) dramaSfx.bell();
    roles.current = w.roles.length;
  }, [w.roles.length, sound]);
  useEffect(() => {
    if (sound && w.lines > lines.current) dramaSfx.key(1.6);
    lines.current = w.lines;
  }, [w.lines, sound]);
  const cast = Math.max(1, w.of / 4);
  const all = w.of > 0 && w.lines >= w.of;
  const [thought, think] = useState(0);
  useEffect(() => {
    if (w.title) return think(0);
    const id = window.setInterval(() => think((n) => Math.min(n + 1, THINKING.length - 1)), THINK_MS);
    return () => window.clearInterval(id);
  }, [!w.title]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = !w.title ? (zh ? THINKING[thought].zh : THINKING[thought].en) : w.roles.length < cast ? (zh ? "正在选角……" : "Casting it...") : !w.lines ? (zh ? "正在给每个人编一个秘密……" : "Giving everyone a secret...") : !all ? (zh ? `正在写台词……第 ${w.lines} 句，共 ${w.of} 句` : `Writing the lines... ${w.lines} of ${w.of}`) : zh ? "写好了，热乎的！" : "Done. Hot off the press!";
  return (
    <section className={`dm-type ${big ? "is-big" : ""} ${all ? "is-done" : ""}`} aria-label={zh ? "AI 正在写剧本" : "The AI is writing the play"}>
      {ideas.length > 0 && (
        <ul className="dm-type-ideas" aria-label={zh ? "用到的点子" : "From these ideas"}>
          {ideas.slice(0, big ? 6 : 4).map((x) => (
            <li key={x.n} style={{ ["--tilt" as string]: tilt(x.n) }}>{x.text}</li>
          ))}
        </ul>
      )}
      <div className="dm-type-desk">
        <div className="dm-type-paper">
          <small>{zh ? `第 ${v.phase === "setup" ? 1 : v.round + 1} 幕` : `Act ${v.phase === "setup" ? 1 : v.round + 1}`}</small>
          <h2>
            <span className="dm-sr">{title}</span>
            <span aria-hidden="true">{typed.shown}</span>
            {/* (a line that's tried, and struck out again: it pushes the cursor along) */}
            {!title && <em key={thought} style={{ ["--w" as string]: `${[62, 78, 54, 70][thought % 4]}%` }} aria-hidden="true" />}
            <i className={typed.done && title ? "is-still" : ""} aria-hidden="true" />
          </h2>
          <ol>
            {Array.from({ length: cast }, (_, j) => {
              const r = w.roles[j];
              return (
                <li key={j} className={r ? "is-in" : ""}>
                  <span className="dm-type-face">{r && <Puppet look={lookFor(isDress(r.dress) ? dressRole(r.dress) : r.name, `w${j}${r.name.zh}`, FACES[j % FACES.length])} mood={j % 2 ? "sly" : "calm"} seed={`w${j}`} />}</span>
                  <strong>{r ? (zh ? r.name.zh : r.name.en) : ""}</strong>
                  <span className="dm-type-lines" aria-hidden="true">
                    {[0, 1, 2, 3].map((k) => (
                      <b key={k} className={w.lines > j * 4 + k ? "is-in" : ""} style={{ ["--w" as string]: `${[92, 70, 100, 82][(j + k) % 4]}%` }} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <Machine />
        {!title && THINKING[thought].torn && <Crumpled key={thought} />}
      </div>
      <p className="dm-type-now" role="status">{now}</p>
    </section>
  );
}

/** What each role is coloured while it's being cast: nobody at the table has it yet. */
const FACES = ["#ff9cc5", "#31b9ff", "#ffcf6b", "#4be38f", "#b18cff", "#ff8c42"];
