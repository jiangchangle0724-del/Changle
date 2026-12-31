import { ArrowRight, Check, Crown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { More } from "../../games/Setup";
import { reduced } from "../../lib/anim";
import { art } from "../../lib/art";
import { AV_COLORS } from "../../lib/people";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { MembersAi } from "../../member/MembersAi";
import { AWARDS_AI, awardsFor } from "../../shared/awardsAi";
import type { Made } from "../../shared/engine/games/superlatives";
import { Button, Sheet } from "../../ui";
import { piece } from "./art";
import { Doll, type Star } from "./night/Cast";
import { HABITS, LIKE, WHY } from "./ours";
import type { OursAi } from "./oursAi";
import { play } from "./sounds";
import "./ours.css";

/** The way to it, in the settings and in the middle of the night (`waiting`: how many of them are still to come). */
export function OursRow({ ai, zh, waiting, onOpen }: { ai: OursAi; zh: boolean; waiting: number; onOpen: () => void }) {
  if (!ai.on) return null;
  return (
    <div className="set-list">
      <More
        icon={<img className="ours-toy" src={art("thumb", "oracle")} alt="" width={288} height={288} draggable={false} />}
        label={zh ? "AI 写你们的奖" : "Awards about you"}
        note={
          ai.members ? (
            <span className="ours-members">
              <Crown aria-hidden="true" />
              {zh ? "会员专用，照着你们每个人写" : "For members: written about each of you"}
            </span>
          ) : zh ? (
            "每人说一句，今晚的奖就写你们"
          ) : (
            "Say a line about each of you. The awards are about that"
          )
        }
        count={waiting}
        onOpen={onOpen}
      />
    </div>
  );
}

/** The same on the front page, for whoever has it: how many are written, or the way to them. */
export function OursPill({ ai, zh, waiting, onOpen }: { ai: OursAi; zh: boolean; waiting: number; onOpen: () => void }) {
  if (!waiting && (!ai.on || ai.members)) return null;
  return (
    <button type="button" className={`ours-pill ${waiting ? "is-full" : ""}`} aria-haspopup="dialog" onClick={onOpen}>
      <img src={waiting ? piece("seal") : art("thumb", "oracle")} alt="" width={28} height={28} draggable={false} />
      {waiting ? (zh ? `${waiting} 个写你们的奖，封好了` : `${waiting} awards about you, sealed`) : TITLE[zh ? "zh" : "en"]}
      <Tick />
    </button>
  );
}

/** Who it was about is out: a hit on the drums for whoever is caught, or the house for a table that knew. */
export function tellTitle(hit: boolean, quiet = false) {
  if (!quiet) hit ? sfx.cheer() : play("point");
  haptic(hit ? [12, 40, 12] : [30, 40, 90]);
}

type OursProps = {
  open: boolean;
  onClose: () => void;
  ai: OursAi;
  people: Star[];
  zh: boolean;
  family: boolean;
  /** 辣 or 特辣 is in play: bolder ones */
  spicy: boolean;
  /** They are written, `spoken` people were spoken of. The night takes them in; how many awards it has now, if that is more than before. */
  onTitles: (made: Made[], spoken: number) => number | undefined;
  /** straight on to the show, from the end of it */
  go?: () => void;
};

/** (a night that never asks for it never has it on the page) */
export function OursSheet(props: OursProps) {
  const asked = useRef(false);
  if (props.open) asked.current = true;
  return asked.current ? <Interview {...props} /> : null;
}

const TITLE = { zh: "AI 写你们的奖", en: "Awards about you" };

/**
 * An interview about each of them: whoever is asked about stands in the light, an answer (typed, or one of the ready
 * ones) lights up the next. Then the titles drop into their envelope, and it is sealed: nobody at the table has read them.
 */
function Interview({ open, onClose, ai, people, zh, family, spicy, onTitles, go }: OursProps) {
  const lang = zh ? "zh" : "en";
  const gel = GAME_BY_ID.superlatives.gel;
  const [lines, setLines] = useState<Record<string, string>>({});
  const [on, setOn] = useState<string>();
  const [typing, setTyping] = useState(false);
  const [done, setDone] = useState<{ n: number; total?: number }>();
  /** as tall as the questions were: the sheet doesn't jump when the envelope takes their place */
  const [tall, setTall] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const cast = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  // (the night may have gone on while it was being written)
  const give = useRef(onTitles);
  give.current = onTitles;

  const at = Math.max(0, people.findIndex((p) => p.id === on));
  const who = people[at] as Star | undefined;
  const said = (id: string) => (lines[id] ?? "").trim();
  const spoken = people.filter((p) => said(p.id));
  const enough = spoken.length >= AWARDS_AI.people;
  const { clear, refresh } = ai;
  useLayoutEffect(() => {
    if (!open) return;
    setDone(undefined);
    clear();
    refresh();
    // (as it opens)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  /** one row of them, on to the right: a crowd, or somebody is typing (the room is the keyboard's). Whoever is in the light stays in it */
  const row = typing || people.length > 8;
  useEffect(() => {
    if (row) cast.current?.querySelector(".is-on")?.scrollIntoView({ inline: "center", block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  }, [row, on]);

  /** Whoever nothing has been said about yet, after this one round the table. */
  const onward = (now: Record<string, string>) => {
    const next = [...people.slice(at + 1), ...people.slice(0, at)].find((p) => !(now[p.id] ?? "").trim());
    if (next) setOn(next.id);
    else field.current?.blur();
  };
  const tell = (words: string) => {
    if (!who) return;
    const was = said(who.id);
    sfx.pop();
    haptic(8);
    if (!was) {
      const now = { ...lines, [who.id]: words };
      setLines(now);
      return onward(now);
    }
    // (somebody who has been spoken of already: that too, or not that after all)
    const all = was.split(/\s*[，,]\s*/);
    const line = (all.includes(words) ? all.filter((x) => x !== words) : [...all, words]).join(zh ? "，" : ", ");
    if (Array.from(line).length <= AWARDS_AI.line) setLines({ ...lines, [who.id]: line });
  };
  const write = async () => {
    if (!enough || ai.busy) return;
    field.current?.blur();
    // (no taller than the sheet can be: what is written there is read without a finger)
    const box = page.current?.parentElement;
    if (page.current && box) setTall(Math.min(page.current.offsetHeight, box.clientHeight - parseFloat(getComputedStyle(box).paddingBottom)));
    box?.scrollTo({ top: 0 });
    const made = await ai.write(people.map((p) => ({ id: p.id, name: p.name, line: said(p.id) })), { family, spicy });
    if (!made) return;
    setDone({ n: made.length, total: give.current(made, spoken.length) });
    window.setTimeout(() => (play("seal"), haptic([12, 40, 24])), reduced() ? 0 : 420);
  };

  if (ai.members)
    return (
      <Sheet open={open} onClose={onClose} lang={lang} gel="var(--gel-amber)" title={TITLE[lang]}>
        <div className="ours">
          <Letter />
          <MembersAi
            lang={lang}
            title={{ zh: "会员专用", en: "For members" }}
            line={{
              zh: "每人说一句，今晚的奖就照着你们写。说一句「养了三只鹦鹉」，就会颁出「鸟语八级」。颁完再揭晓，写的到底是谁。",
              en: "Say a line about each of you, and tonight's awards are about that. Say “has three parrots” and you might hand out “Fluent in Parrot”. Then it tells you who it was really about.",
            }}
          />
          <p className="ours-note">{zh ? "免费的也有：称号降下来时点「自己出」，自己写一个" : "Free too: tap “Write one” under any title and make up your own"}</p>
        </div>
      </Sheet>
    );

  const shut = ai.off === "cap" || ai.off === "key";
  const many = awardsFor(spoken.length);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      gel={gel}
      title={TITLE[lang]}
      footer={
        done ? (
          <div className="ours-foot">
            {go && (
              <Button tone="quiet" size="lg" onClick={onClose}>
                {zh ? "先等等" : "Not yet"}
              </Button>
            )}
            <Button tone="primary" size="lg" block onClick={() => (onClose(), go?.())}>
              {go ? (zh ? "开始颁奖" : "Start the show") : zh ? "好了" : "Done"}
            </Button>
          </div>
        ) : (
          <Button tone="primary" size="lg" block busy={ai.busy} disabled={!enough || shut} onClick={() => void write()}>
            {enough ? (zh ? `写 ${many} 个奖` : `Write ${many} awards`) : zh ? "至少说两个人" : "Two people at least"}
          </Button>
        )
      }
    >
      <div className="ours" ref={page} style={ai.busy || done ? { minHeight: tall } : undefined}>
        {ai.busy || done ? (
          <div className="ours-post">
            <Letter state={done ? "sealed" : "filling"} />
            {done ? (
              <>
                <h3 className="ours-done">{zh ? `${done.n} 个奖封好了` : `${done.n} awards, sealed`}</h3>
                <p className="ours-note" role="status">
                  {done.total ? (zh ? `说到的人都有份，今晚颁 ${done.total} 个奖` : `One for everybody you wrote about: ${done.total} awards tonight`) : zh ? "写了什么、写的是谁，台上见" : "What they say, and about whom: on stage"}
                </p>
              </>
            ) : (
              <Writing zh={zh} names={spoken.map((p) => p.name)} />
            )}
          </div>
        ) : (
          <>
            <div className={`ours-cast ${row ? "is-row" : ""}`} ref={cast} role="group" aria-label={zh ? "说说谁" : "Who about"}>
              {people.map((p) => (
                <button key={p.id} type="button" className={`ours-one ${p.id === who?.id ? "is-on" : ""}`} style={{ "--tc": AV_COLORS[p.color] } as CSSProperties} aria-pressed={p.id === who?.id} onPointerDown={(e) => typing && e.preventDefault()} onClick={() => (sfx.tap(), setOn(p.id))}>
                  <Doll star={p} mood={p.id === who?.id ? "wow" : "idle"} />
                  <span>{p.name}</span>
                  {!!said(p.id) && (
                    <i>
                      <Check size={13} strokeWidth={3.4} aria-label={zh ? "说过了" : "Done"} />
                    </i>
                  )}
                  <Tick />
                </button>
              ))}
            </div>
            <form
              className="ours-ask"
              onSubmit={(e) => {
                e.preventDefault();
                if (!who || !said(who.id)) return;
                sfx.pop();
                onward(lines);
              }}
            >
              <h3>{who && (zh ? `${who.name} 最出名的是什么？` : `What is ${who.name} known for?`)}</h3>
              <div className="field">
                <input
                  ref={field}
                  value={lines[who?.id ?? ""] ?? ""}
                  maxLength={AWARDS_AI.line}
                  autoComplete="off"
                  enterKeyHint={spoken.length + 1 < people.length ? "next" : "done"}
                  aria-label={who && (zh ? `说说 ${who.name}` : `About ${who.name}`)}
                  placeholder={zh ? `比如：${LIKE[at % LIKE.length].zh}` : `e.g. ${LIKE[at % LIKE.length].en}`}
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  onChange={(e) => who && setLines({ ...lines, [who.id]: e.target.value })}
                />
                {/* (the keyboard stays up) */}
                <button type="submit" className="btn btn-moon btn-sm" disabled={!who || !said(who.id)} aria-label={zh ? "下一个人" : "Next person"} onPointerDown={(e) => typing && e.preventDefault()}>
                  <ArrowRight size={20} aria-hidden="true" />
                </button>
              </div>
            </form>
            <div className="ours-ready" role="group" aria-label={zh ? "现成的" : "Ready-made"}>
              {HABITS.filter((h) => !family || !h.grown).map((h) => (
                <button key={h.zh} type="button" className="chip" aria-pressed={!!who && said(who.id).split(/\s*[，,]\s*/).includes(h[lang])} onPointerDown={(e) => typing && e.preventDefault()} onClick={() => tell(h[lang])}>
                  {h[lang]}
                </button>
              ))}
            </div>
            <p className="ours-note" role="status">
              {ai.off && ai.off !== "limit" ? WHY[ai.off][lang] : zh ? "名字不会送出去，只送你写的这几句" : "Names stay on this phone. Only what you write goes out"}
            </p>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** The envelope tonight's titles go into: slips dropping in while they are being written, then the flap and the wax. */
function Letter({ state = "sealed" }: { state?: "filling" | "sealed" }) {
  return (
    <div className={`ours-letter is-${state}`} aria-hidden="true">
      <img className="ours-letter-in" src={piece("flap-in")} alt="" draggable={false} />
      <img className="ours-letter-back" src={piece("env-back")} alt="" draggable={false} />
      {state === "filling" && [0, 1, 2].map((i) => <b key={i} style={{ "--i": i } as CSSProperties} />)}
      <img className="ours-letter-front" src={piece("env-front")} alt="" draggable={false} />
      <img className="ours-letter-out" src={piece("flap-out")} alt="" draggable={false} />
      <img className="ours-letter-seal" src={piece("seal")} alt="" draggable={false} />
    </div>
  );
}

/** What it is up to, by name: they never leave this phone, so only the page can say them. */
function Writing({ zh, names }: { zh: boolean; names: string[] }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setN((x) => x + 1), 1500);
    return () => window.clearInterval(t);
  }, []);
  const who = names[n % names.length];
  const says = zh ? [`正在打听 ${who}……`, `正在核实 ${who} 的事迹……`, `正在给 ${who} 写颁奖词……`, "正在往奖杯上刻字……"] : [`Asking around about ${who}…`, `Checking ${who}'s story…`, `Writing ${who} up…`, "Engraving the cups…"];
  return (
    <>
      <h3 className="ours-done" key={n}>
        {says[n % says.length]}
      </h3>
      <p className="ours-note" role="status">
        {zh ? "几秒钟就好，别偷看" : "A few seconds. No peeking"}
      </p>
    </>
  );
}
