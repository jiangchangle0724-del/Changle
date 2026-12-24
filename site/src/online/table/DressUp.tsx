import { Ban, Dices, Shirt, Shuffle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAccount } from "../../account/AccountContext";
import { Sheet } from "../../components/Sheet";
import type { T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { go } from "../../router";
import { SEAT_COLORS, type Hat } from "../../shared/looks";
import { isSeated } from "../../shared/seat";
import { useStore } from "../../store";
import { first } from "../names";
import { useRoom } from "../RoomContext";
import { Guest } from "./Guest";
import { isIdea, nameIdea, saveLook, wardrobe } from "./look";
import { Sitter } from "./Sitter";

export const HAT_NAME: Record<Hat, T> = {
  party: { zh: "派对帽", en: "Party hat" },
  chef: { zh: "厨师帽", en: "Chef's hat" },
  steamer: { zh: "蒸笼盖", en: "Steamer lid" },
  egg: { zh: "荷包蛋", en: "Fried egg" },
  phones: { zh: "耳机", en: "Headphones" },
  shades: { zh: "墨镜", en: "Shades" },
  bow: { zh: "蝴蝶结", en: "Bow" },
  bunny: { zh: "兔耳朵", en: "Bunny ears" },
  cat: { zh: "猫耳朵", en: "Cat ears" },
  sprout: { zh: "小苗", en: "Sprout" },
  flower: { zh: "小花", en: "Flower" },
  beanie: { zh: "毛线帽", en: "Beanie" },
  halo: { zh: "光环", en: "Halo" },
  horns: { zh: "小恶魔", en: "Little devil" },
  santa: { zh: "圣诞帽", en: "Santa hat" },
  ram: { zh: "羊角帽", en: "Ram's horns" },
};

/**
 * Your own 团子: what it wears, its colour, the name on its tag. Every phone sees each change as you make it.
 * Whoever sits there as their own 公仔 dresses it on its page, and comes back to their seat.
 */
export function DressUp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { room, me, isHost, act, rename } = useRoom();
  const { lang, ui } = useStore();
  const zh = lang === "zh";
  const account = useAccount();
  const seat = room?.seats.find((s) => s.id === me);
  // ahead of the table's answer, so a tap shows at once
  const [ahead, setAhead] = useState<{ c?: number; h?: Hat | null }>({});
  useEffect(() => setAhead({}), [seat?.c, seat?.h]);
  const [name, setName] = useState(seat?.name ?? "");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (open) setName(seat?.name ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const hats = useMemo(() => wardrobe(), []);
  if (!room || !seat) return null;

  const c = ahead.c ?? seat.c ?? 0;
  const h = ahead.h === undefined ? (seat.h ?? null) : ahead.h;
  const taken = new Map(room.seats.filter((s) => s.id !== me).map((s) => [s.c, s.name]));
  const wear = (l: { c?: number; h?: Hat | null }) => {
    setAhead((a) => ({ ...a, ...l }));
    saveLook(l);
    act({ a: "look", ...l });
    setTries((n) => n + 1);
    haptic(8);
  };
  const pick = <X,>(list: readonly X[], not: X) => {
    const rest = list.filter((x) => x !== not);
    return rest[Math.floor(Math.random() * rest.length)] ?? not;
  };
  const shuffle = () => {
    sfx.pop();
    wear({ h: pick(hats, h as Hat), c: pick(SEAT_COLORS.map((_, i) => i).filter((i) => !taken.has(i)), c) });
  };
  const call = (n: string) => {
    if (n.trim() && n.trim() !== seat.name) rename(n);
  };
  const mini = !!seat.uid && isSeated(seat.fg);
  const toMaker = () => {
    call(name);
    onClose();
    // (the sheet takes its own step off the history first)
    window.setTimeout(() => go({ kind: "toy" }), 60);
  };

  return (
    <Sheet open={open} onClose={() => { call(name); onClose(); }} title={zh ? "换装" : "Dress up"} gel={SEAT_COLORS[c]}>
      <div className="dress">
        <div className="dress-stage">
          <span className="dress-me" key={tries}>
            <Sitter seat={{ ...seat, c, h: h ?? undefined }} crown={isHost} mood={tries ? "happy" : "idle"} />
          </span>
          <button type="button" className="corner-btn dress-shuffle" onClick={mini ? toMaker : shuffle}>
            <i>{mini ? <Shirt aria-hidden="true" /> : <Shuffle aria-hidden="true" />}</i>
            <span>{mini ? (zh ? "换一身" : "Change") : zh ? "随便换" : "Shuffle"}</span>
            <Tick />
          </button>
        </div>
        <form
          className="field dress-name"
          onSubmit={(e) => {
            e.preventDefault();
            call(name);
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => call(name)} maxLength={14} autoComplete="nickname" enterKeyHint="done" aria-label={ui("yourName")} />
          <button
            type="button"
            className="dress-dice"
            aria-label={zh ? "换一个名字" : "Another name"}
            onClick={() => {
              const n = nameIdea(lang, name);
              setName(n);
              call(n);
              sfx.pop();
            }}
          >
            <Dices size={20} aria-hidden="true" />
          </button>
        </form>
        {isIdea(name) && <p className="hint dress-hint">{zh ? "写上你的名字，大家更好认" : "Type your own name so everyone knows it's you"}</p>}

        {!mini && (
          <>
            <div className="dress-hats" role="radiogroup" aria-label={zh ? "戴什么" : "What to wear"}>
              <button type="button" role="radio" aria-checked={h === null} className="dress-hat" onClick={() => wear({ h: null })}>
                <Guest c={c} later />
                <span>{zh ? "不戴" : "Nothing"}</span>
              </button>
              {hats.map((x) => (
                <button key={x} type="button" role="radio" aria-checked={h === x} className="dress-hat" onClick={() => wear({ h: x })}>
                  <Guest c={c} hat={x} later />
                  <span>{HAT_NAME[x][lang]}</span>
                </button>
              ))}
            </div>
            {isHost && <p className="hint dress-hint">{zh ? "主人多戴一顶皇冠" : "The host wears the crown on top"}</p>}
          </>
        )}

        <div className="dress-colors" role="radiogroup" aria-label={zh ? "颜色" : "Colour"}>
          {SEAT_COLORS.map((hex, i) => {
            const by = taken.get(i);
            return (
              <button key={hex} type="button" role="radio" aria-checked={c === i} className="dress-color" style={{ ["--av" as string]: hex }} disabled={!!by} onClick={() => wear({ c: i })} aria-label={by ? (zh ? `${first(by)}的颜色` : `${by}'s colour`) : `${zh ? "颜色" : "Colour"} ${i + 1}`}>
                {by && <Ban size={16} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        {!mini && (
          <button type="button" className="link-btn" onClick={() => (account.status === "in" ? toMaker() : account.openSignIn())}>
            {account.status === "in" ? (zh ? "捏个公仔，坐在这儿的就是它" : "Make a Mini, and it sits here for you") : zh ? "登录以后，坐在这儿的就是你自己的公仔" : "Sign in, and your own Mini sits here"}
          </button>
        )}
      </div>
    </Sheet>
  );
}
