import { ListMusic, Mic } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Rec, RecordId } from "../../data/records";
import { setLight } from "../../lib/motion";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Buddy, useLooks } from "./Buzzers";
import { poolWords } from "./ChallengeParts";
import { Crate } from "./Crate";
import { Deck } from "./Deck";
import { HowPill, type How } from "./How";
import { PoolPicker } from "./parts";
import { SingerSheet } from "./SingerSheet";
import { specialBy, specialName } from "./specials";
import { WhoPill, WhoSheet } from "./Who";
import "./shelf.css";

export type ShelfRefs = { crate: RefObject<HTMLDivElement | null>; disc: RefObject<HTMLSpanElement | null>; deck: RefObject<HTMLDivElement | null> };

type Props = {
  recs: Rec[];
  at: RecordId;
  onAt: (id: RecordId) => void;
  /** put the one in the middle on */
  onOpen: () => void;
  how: How;
  onHow: (h: How) => void;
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
  people: { id: string; name: string }[];
  /** one phone: who's playing is up to them. One alone keeps the table's names for next time */
  alone?: boolean;
  onAlone?: (alone: boolean) => void;
  /** at a table of phones: a race to answer, or everyone picks */
  race?: boolean;
  onRace?: (race: boolean) => void;
  /** how each looks (a table's seats have their own colours) */
  looksBy?: ReturnType<typeof useLooks>;
  /** only watching (online: the host is choosing) */
  disabled?: boolean;
  children?: ReactNode;
};

/**
 * Where a game starts (Dec 21): the crate, one line of settings, and the record player waiting underneath
 * with everyone round it. Two taps to play: the site's card, and 放这张.
 */
export function Shelf({ recs, at, onAt, onOpen, how, onHow, singer, onSinger, singerOpen, onSingerOpen, mix, onMix, say, refs, people, alone = false, onAlone, race, onRace, looksBy, disabled = false, children }: Props) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const rec = recs.find((r) => r.id === at) ?? recs[0];
  const [mixing, setMixing] = useState(false);
  const [who, setWho] = useState(false);
  const own = useLooks(people);
  const looks = looksBy ?? own;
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
      <p className="shf-sub">{say?.[rec.id] ?? (zh ? rec.sub.zh : rec.sub.en)}</p>
      <div className="shf-set">
        {rec.kind !== "own" && rec.kind !== "daily" && <HowPill how={how} onHow={onHow} level={rec.kind !== "melody"} disabled={disabled} gel={rec.gel} race={race} onRace={onRace} />}
        {onAlone && rec.kind !== "daily" && <WhoPill n={people.length} onOpen={() => setWho(true)} />}
        {rec.kind === "singer" && !disabled && (
          <button type="button" className="hw-pill" aria-haspopup="dialog" onClick={() => onSingerOpen(true)}>
            <Mic size={17} aria-hidden="true" />
            {singer ? (zh ? "换一位" : "Change") : zh ? "选歌手" : "Pick a singer"}
          </button>
        )}
        {rec.kind === "mix" && !disabled && (
          <button type="button" className="hw-pill shf-mix" aria-haspopup="dialog" onClick={() => setMixing(true)}>
            <ListMusic size={17} aria-hidden="true" />
            <span>{poolWords(mix, zh)}</span>
          </button>
        )}
      </div>
      <div className="shf-peek">
        <div className="shf-deck" ref={refs.deck}>
          <Deck live={still} mood="idle" gel={rec.gel} deep={rec.deep} label={null} empty zh={zh} />
        </div>
        <Crowd people={rec.kind === "daily" ? people.slice(0, 1) : people} looks={looks} onEdit={onAlone && rec.kind !== "daily" ? () => setWho(true) : undefined} zh={zh} />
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
        <PoolPicker pool={mix} onPick={onMix} singers={false} />
      </Sheet>
      <SingerSheet open={singerOpen} onClose={() => onSingerOpen(false)} current={singer} onPick={onSinger} />
      {onAlone && <WhoSheet open={who} onClose={() => setWho(false)} alone={alone} onAlone={onAlone} gel={rec.gel} />}
    </div>
  );
}

/** Everyone who's playing, round the record player, each in the colour that will be their buzzer. */
function Crowd({ people, looks, onEdit, zh }: { people: { id: string; name: string }[]; looks: ReturnType<typeof useLooks>; onEdit?: () => void; zh: boolean }) {
  const inner = (
    <>
      {people.map((p, i) => (
        <span key={p.id} className="shf-one">
          <Buddy look={looks.get(p.id)!} i={i} />
          <small>{p.name}</small>
        </span>
      ))}
    </>
  );
  const cls = `shf-crowd n${Math.min(people.length, 15)} ${people.length > 6 ? "is-many" : ""}`;
  return onEdit ? (
    <button type="button" className={cls} onClick={onEdit} aria-haspopup="dialog">
      {inner}
      <span className="ui-visually-hidden">{zh ? "：改谁来玩" : ": change who's playing"}</span>
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}
