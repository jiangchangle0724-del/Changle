import { ListMusic, Mic, Plus, Shuffle, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { themeOf, unbroken, type OurTheme } from "../../data/ourThemes";
import { subOf, type Rec, type RecordId } from "../../data/records";
import { MOST } from "../../lib/crowd";
import { setLight } from "../../lib/motion";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Buddy, useFigures, useLooks } from "./Buzzers";
import { poolWords } from "./ChallengeParts";
import { Crate } from "./Crate";
import { Deck } from "./Deck";
import type { Dressed } from "./looks";
import { PoolPicker } from "./parts";
import { SingerSheet } from "./SingerSheet";
import { specialBy, specialName } from "./specials";
import { WhoSheet } from "./Who";
import "./shelf.css";

export type ShelfRefs = { crate: RefObject<HTMLDivElement | null>; disc: RefObject<HTMLSpanElement | null>; deck: RefObject<HTMLDivElement | null> };

type Props = {
  recs: Rec[];
  at: RecordId;
  onAt: (id: RecordId) => void;
  /** put the one in the middle on */
  onOpen: () => void;
  /** the singer a singer special is for ("" until picked) */
  singer: string;
  onSinger: (key: string) => void;
  singerOpen: boolean;
  onSingerOpen: (open: boolean) => void;
  mix: string;
  onMix: (pool: string) => void;
  /** a line of its own for a record (today's, already played) */
  say?: Partial<Record<RecordId, string>>;
  refs: ShelfRefs;
  people: (Dressed & { name: string })[];
  /** one phone: who's playing is up to them. One alone keeps the table's names for next time */
  alone?: boolean;
  onAlone?: (alone: boolean) => void;
  /** how each looks (a table's seats have their own colours) */
  looksBy?: ReturnType<typeof useLooks>;
  /** 一人一首: the question it asks tonight, and another one */
  theme?: OurTheme;
  onTheme?: () => void;
  /** the record in front isn't for everybody here: what's wrong with it, and the one that is */
  other?: { say: string; go: string; onGo: () => void };
  /** only watching (online: the host is choosing) */
  disabled?: boolean;
  children?: ReactNode;
};

/**
 * Where a game starts (Dec 21): the crate, and the record player waiting underneath with everyone round
 * it. How it's played is one line above the button, as in every game (How.tsx). Two taps to play: the
 * site's card, and 放这张.
 */
export function Shelf({ recs, at, onAt, onOpen, singer, onSinger, singerOpen, onSingerOpen, mix, onMix, say, refs, people, alone = false, onAlone, looksBy, theme, onTheme, other, disabled = false, children }: Props) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const rec = recs.find((r) => r.id === at) ?? recs[0];
  const [mixing, setMixing] = useState(false);
  const [who, setWho] = useState(false);
  const own = useLooks(people);
  const looks = looksBy ?? own;
  useFigures(looks);
  const special = singer ? specialBy(singer) : null;
  const singerName = special ? specialName(special, zh) : singer;
  const still = useRef(() => ({ turning: false, at: null })).current;
  // the room takes the record's colour
  useEffect(() => setLight(rec.gel, 0.6), [rec.gel]);

  return (
    <div className="shf" style={{ ["--gel" as string]: rec.gel }}>
      <div className="shf-crate" ref={refs.crate}>
        <Crate recs={recs} at={at} onAt={onAt} onOpen={onOpen} titles={singerName ? { singer: singerName } : undefined} discRef={refs.disc} disabled={disabled} />
      </div>
      <div className="shf-sub">
        {rec.kind === "singer" && singer && !disabled ? (
          <button type="button" className="hw-pill" aria-haspopup="dialog" onClick={() => onSingerOpen(true)}>
            <Mic size={17} aria-hidden="true" />
            <span>{singerName}</span>
            <em>{zh ? "换一位" : "Change"}</em>
          </button>
        ) : rec.kind === "mix" && !disabled ? (
          <button type="button" className="hw-pill" aria-haspopup="dialog" onClick={() => setMixing(true)}>
            <ListMusic size={17} aria-hidden="true" />
            <span>{poolWords(mix, zh)}</span>
            <em>{zh ? "调" : "Mix"}</em>
          </button>
        ) : rec.kind === "ours" && theme && !disabled ? (
          <button type="button" className="hw-pill shf-theme" onClick={onTheme}>
            <span key={theme.id}>{zh ? theme.zh : unbroken(themeOf(theme, null, false))}</span>
            <em>
              <Shuffle size={15} aria-hidden="true" />
              {zh ? "换一题" : "Another"}
            </em>
          </button>
        ) : other ? (
          <button type="button" className="hw-pill" onClick={other.onGo}>
            <Users size={17} aria-hidden="true" />
            <span>{other.say}</span>
            <em>{other.go}</em>
          </button>
        ) : rec.kind === "ours" && theme ? (
          <p>{zh ? `每人放一首：${theme.zh}` : unbroken(themeOf(theme, null, false))}</p>
        ) : (
          <p>{say?.[rec.id] ?? subOf(rec, zh)}</p>
        )}
      </div>
      <div className="shf-peek">
        <div className="shf-deck" ref={refs.deck}>
          <Deck live={still} mood="idle" gel={rec.gel} deep={rec.deep} label={null} empty zh={zh} />
        </div>
        <Crowd people={rec.kind === "daily" ? people.slice(0, 1).map((p) => ({ ...p, name: zh ? "你" : "You" })) : people} looks={looks} onEdit={onAlone && rec.kind !== "daily" ? () => setWho(true) : undefined} zh={zh} />
      </div>
      {children}

      <Sheet
        open={mixing}
        onClose={() => setMixing(false)}
        lang={lang}
        title={zh ? "自己调一张" : "Mix your own"}
        gel={rec.gel}
        footer={
          <Button size="lg" block onClick={() => setMixing(false)}>
            {zh ? "好了" : "Done"}
          </Button>
        }
      >
        <PoolPicker pool={mix} onPick={onMix} />
      </Sheet>
      <SingerSheet open={singerOpen} onClose={() => onSingerOpen(false)} current={singer} onPick={onSinger} />
      {onAlone && <WhoSheet open={who} onClose={() => setWho(false)} alone={alone} onAlone={onAlone} gel={rec.gel} />}
    </div>
  );
}

/** Everyone who's playing, round the record player, each in the colour that will be their buzzer; and a place for one more. */
function Crowd({ people, looks, onEdit, zh }: { people: { id: string; name: string }[]; looks: ReturnType<typeof useLooks>; onEdit?: () => void; zh: boolean }) {
  const inner = (
    <>
      {people.map((p, i) => (
        <span key={p.id} className="shf-one">
          <Buddy look={looks.get(p.id)!} i={i} />
          <small>{p.name}</small>
        </span>
      ))}
      {onEdit && people.length < MOST && (
        <span className="shf-one shf-plus">
          <i>
            <Plus aria-hidden="true" />
          </i>
          <small>{zh ? "加人" : "Add"}</small>
        </span>
      )}
    </>
  );
  const cls = `shf-crowd ${people.length > 6 ? "is-many" : ""} ${people.length > 8 ? "is-crowd" : ""}`;
  return onEdit ? (
    <button type="button" className={cls} onClick={onEdit} aria-haspopup="dialog">
      {inner}
      <span className="ui-visually-hidden">{zh ? "：改谁来玩" : ": change who's playing"}</span>
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}
