import type { Limit } from "../data/truthDare";
import { LIMITS } from "../data/truthDare";
import type { Lang } from "../i18n";
import { Pill, Sheet } from "../ui";
import "./TruthDare.css";

const NAMES: Record<Limit, { zh: string; en: string }> = {
  touch: { zh: "不碰身体", en: "No touching" },
  phone: { zh: "不动手机", en: "Not my phone" },
  love: { zh: "不聊感情", en: "No love questions" },
  hot: { zh: "不要特辣", en: "No Extreme" },
  mild: { zh: "只要温和", en: "Only Mild" },
};

/** What each limit skips, in a line. */
const WHAT: Record<Limit, { zh: string; en: string }> = {
  touch: { zh: "跳过要碰到别人的大冒险", en: "no dares where you touch someone" },
  phone: { zh: "跳过要给大家看手机、用手机发消息的题", en: "no showing your phone or sending messages from it" },
  love: { zh: "跳过前任、暗恋、约会这类题", en: "nothing about exes, crushes or dates" },
  hot: { zh: "大家玩特辣，你只抽辣的", en: "you get Spicy cards when everyone plays Extreme" },
  mild: { zh: "大家玩辣的，你也只抽温和的", en: "you get Mild cards when everyone plays Spicy" },
};

/** What each limit skips, a line each. */
export function LimitsWhat({ lang }: { lang: Lang }) {
  return (
    <ul className="limits-what">
      {LIMITS.map((l) => (
        <li key={l}>
          <strong>{NAMES[l][lang]}</strong>
          {lang === "zh" ? "：" : ": "}
          {WHAT[l][lang]}
        </li>
      ))}
    </ul>
  );
}

/** One person's limits, on or off. */
export function LimitPills({ lang, on, onChange }: { lang: Lang; on: Limit[]; onChange: (list: Limit[]) => void }) {
  return (
    <div className="limits-pills">
      {LIMITS.map((l) => (
        <Pill
          key={l}
          kind="toggle"
          tone={l === "mild" || l === "hot" ? "accent" : "warning"}
          selected={on.includes(l)}
          onToggle={(sel) => onChange(sel ? [...on.filter((x) => x !== l), l] : on.filter((x) => x !== l))}
        >
          {NAMES[l][lang]}
        </Pill>
      ))}
    </div>
  );
}

/**
 * 我的底线 (online): the cards this phone's player would rather skip. Nobody else sees them, and the
 * phone keeps them for next time. On one phone each person's are in 这桌的人 (TruthPeople.tsx).
 */
export function TruthLimits({ open, onClose, lang, limits, onChange }: { open: boolean; onClose: () => void; lang: Lang; limits: Limit[]; onChange: (list: Limit[]) => void }) {
  const zh = lang === "zh";
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "我的底线" : "My limits"}>
      <div className="limits-form">
        <p className="own-lead">
          {zh ? "只有你自己看得到。抽到你的时候，会跳过你关掉的题。" : "Only you can see this. You will never get the cards you turn off."}
        </p>
        <LimitPills lang={lang} on={limits} onChange={onChange} />
        <LimitsWhat lang={lang} />
      </div>
    </Sheet>
  );
}

/* ---------- what one phone keeps between games ---------- */

const KEY = "changle.truth.limits.v1";

/** One phone: each player's limits, by player id. Online: this phone's own, under "me". */
export function readLimits(): Record<string, Limit[]> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    const out: Record<string, Limit[]> = {};
    for (const [id, list] of Object.entries(all ?? {})) if (Array.isArray(list)) out[id] = LIMITS.filter((l) => list.includes(l));
    return out;
  } catch {
    return {};
  }
}

export function writeLimits(all: Record<string, Limit[]>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).filter(([, l]) => l.length))));
  } catch {
    /* private mode: the limits last for this game */
  }
}
