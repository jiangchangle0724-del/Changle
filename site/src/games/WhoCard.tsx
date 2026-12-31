import type { MotionStyle } from "motion/react";
import type { ReactNode } from "react";
import type { Cat, Fest } from "../data/prompts";
import type { Lang, T } from "../i18n";
import { art } from "../lib/art";
import { afterTap, Tick } from "../lib/tick";
import type { Mood } from "../online/table/Guest";
import { whoAwards, type WhoTally } from "../shared/whodid";
import { CoverTag, leadOf, Line, sayOf, Stock } from "./PromptCard";
import { PromptSay } from "./PromptSay";
import "./WhoCard.css";

/*
 * 谁干的's cards, the same on one phone (WhoDecks.tsx), on every phone online (online/games/NetWho.tsx) and on the
 * big screen (TvWho.tsx): something somebody at the table has done, and whoever did it standing on it with a
 * paper bag over their head (scripts/art/bag.py). The bag comes off, or it doesn't.
 */

/** What the eyes in the bag are up to: looking about; looking about fast; pleased with themselves; caught. */
export type BagLook = "peek" | "fret" | "smug" | "wow";
const LOOKS = ["left", "right", "smug", "wow"] as const;

/** A paper bag with somebody in it, as big as its box. (Every look is there all the time, one of them seen: none has to wait for its picture.) */
export function Bag({ look = "peek", small = false }: { look?: BagLook; small?: boolean }) {
  return (
    <span className={`wd-bag is-${look}`} aria-hidden="true">
      {(small ? LOOKS.slice(0, 2) : LOOKS).map((n) => (
        <img key={n} className={`is-${n}`} src={art(small ? "thumb" : "hero", `bag-${n}`)} alt="" width={small ? 288 : 640} height={small ? 288 : 640} decoding="async" draggable={false} />
      ))}
    </span>
  );
}

/** Where it stands with the bag: on; shaking, about to come off or not; off; and still on, whoever it is having got away with it. */
export type Bagged = "on" | "shaking" | "off" | "kept";

function Suspect({ bag, who }: { bag: Bagged; who?: ReactNode }) {
  return (
    <span className={`wd-suspect is-${bag}`}>
      {bag === "off" && <span className="wd-them">{who}</span>}
      <span className="wd-over">
        <Bag look={bag === "shaking" ? "fret" : bag === "kept" ? "smug" : bag === "off" ? "wow" : "peek"} />
      </span>
    </span>
  );
}

/** Something somebody here has done, to be read out. `who`: them, for when the bag comes off. */
export function WhoCard({ card, lang, tag, bag = "on", who, toyStyle, children }: { card: T & { cat?: Cat; season?: Fest }; lang: Lang; tag: string; bag?: Bagged; who?: ReactNode; toyStyle?: MotionStyle; children?: ReactNode }) {
  const zh = lang === "zh";
  return (
    <Stock look="who" figure={<Suspect bag={bag} who={who} />} toyStyle={toyStyle}>
      <div className="pd-face">
        <span className="pd-cat">{tag}</span>
        <p className="pd-lead">{leadOf("who", lang, card.season)}</p>
        <Line text={zh ? card.zh : card.en} name="" lang={lang} />
        {/* (what somebody typed is in one language only) */}
        {card.zh !== card.en && (
          <p className="pd-other" lang={zh ? "en" : "zh-CN"}>
            {sayOf("who", card, zh ? "en" : "zh")}
          </p>
        )}
      </div>
      {children}
    </Stock>
  );
}

/** The cover: the name of it, and how it goes in a line; or, once this phone has handed something in, that nobody can tell which it is. */
export function WhoCover({ lang, how, title, bag = "on", figure, family = false, fest, toyStyle }: { lang: Lang; how?: ReactNode; title?: T; bag?: Bagged; /** somebody without a bag: whoever the phone goes to next */ figure?: ReactNode; family?: boolean; /** 限定's cards are among those to look through */ fest?: Fest | null; toyStyle?: MotionStyle }) {
  const zh = lang === "zh";
  const name = title ?? { zh: "谁干的", en: "Who did it?" };
  return (
    <Stock look="who" figure={figure ? <span className="wd-them">{figure}</span> : <Suspect bag={bag} />} toyStyle={toyStyle}>
      <div className="pd-face is-cover">
        <CoverTag lang={lang} family={family} fest={fest} />
        <p className="pd-title">{name[lang]}</p>
        {!title && (
          <p className="pd-title-2" lang={zh ? "en" : "zh-CN"}>
            {name[zh ? "en" : "zh"]}
          </p>
        )}
        {how && (
          <p className="pd-how">
            <PromptSay lang={lang}>{how}</PromptSay>
          </p>
        )}
      </div>
    </Stock>
  );
}

/** What each title was for, said of whoever has it. */
const FOR: Record<keyof WhoTally, (n: number) => T> = {
  r: (n) => ({ zh: `猜中 ${n} 次`, en: `right ×${n}` }),
  a: (n) => ({ zh: `白挨 ${n} 指`, en: `blamed ×${n}` }),
  s: (n) => ({ zh: `被看穿 ${n} 次`, en: `caught ×${n}` }),
};

/** 结案: how many were got and how many weren't, whoever has a title, and the ones still nobody's (`onOwn`: from the phone of whoever did it, the way to own up). */
export function ClosedCard({ lang, of, people, tally, cold, stand, onOwn, toyStyle }: { lang: Lang; /** read out this round */ of: number; people: { id: string; name: string }[]; tally: Record<string, WhoTally>; cold: readonly (T & { id: number; by: string | null; mine?: boolean })[]; stand: (id: string, mood: Mood) => ReactNode; onOwn?: (id: number) => void; toyStyle?: MotionStyle }) {
  const zh = lang === "zh";
  const open = cold.filter((c) => !c.by).sort((a, b) => Number(!!b.mine) - Number(!!a.mine));
  const solved = of - open.length;
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  const awards = whoAwards(people.map((p) => p.id), tally);
  return (
    <Stock look="titles" toy={open.length ? "bag-smug" : "superlatives"} toyStyle={toyStyle}>
      <div className="pd-face is-titles is-closed">
        <p className="pd-title">
          {open.length ? (
            <>
              {zh ? `破了 ${solved} 件，` : `${solved} solved,`} <br />
              {zh ? `悬着 ${open.length} 件` : `${open.length} still open`}
            </>
          ) : zh ? (
            "全破了！"
          ) : (
            "All solved!"
          )}
        </p>
        {awards.length > 0 && (
          <ul className="wd-titles" aria-label={zh ? "这轮的称号" : "This round's titles"}>
            {awards.map((a) => (
              <li key={a.key}>
                <span className="wd-titled" aria-hidden="true">
                  {stand(a.who[0], a.key === "r" ? "cheer" : a.key === "a" ? "dizzy" : "squeeze")}
                </span>
                <b>{a[lang]}</b>
                <span>{a.who.map(nameOf).join(zh ? "、" : ", ")}</span>
                <small>{FOR[a.key](a.n)[lang]}</small>
              </li>
            ))}
          </ul>
        )}
        {open.length > 0 && (
          <ul className="wd-cold" aria-label={zh ? "悬案" : "Still open"}>
            {open.map((c) => (
              <li key={c.id}>
                <b>{zh ? "悬案" : "Open"}</b>
                <span>{c[lang]}</span>
                {c.mine && onOwn && (
                  <button type="button" onClick={() => afterTap(() => onOwn(c.id))}>
                    {zh ? "认了" : "It was me"}
                    <Tick />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Stock>
  );
}
