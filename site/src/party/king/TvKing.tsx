import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { danceById } from "../../data/kingDance";
import { reduced } from "../../lib/anim";
import { useRoom } from "../../online/RoomContext";
import type { DrawView, KingView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { RoundTag, TvShow, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { Replay } from "../draw/Replay";
import { Court } from "./Court";
import { castOf, DanceAct, NO_STAGE } from "./DanceAct";
import { DanceMark } from "./DanceSheet";
import { Edict, OrderWords, plainWords, type Named } from "./Edict";
import { FateMark, FateWords, useTold } from "./Fate";
import { Curtain } from "./play/Curtain";
import { LentTv, useLentTv } from "./play/LentTv";
import { outcome } from "./play/outcome";
import { castLine, PlayMark } from "./play/Played";
import { useInk } from "./play/useInk";
import { useSwap } from "./play/useSwap";
import { Say } from "./Say";
import { useKingShow } from "./useKingShow";
import { useTheirDance } from "./useTheirDance";
import "./king.css";
import "../../styles/tv-king.css";

/**
 * 国王游戏 on the big screen: the whole court. Slips leave the cup as the phones pull them (never whose
 * number is whose), the crown goes round to everyone's drumming, the king takes the throne, the edict
 * is read, the lamps find the ones called.
 */
export default function TvKing({ v, sound }: TvViewProps<KingView>) {
  const { tx, lang, zh } = useLang();
  const { name } = useSeats();
  const { now, room } = useRoom();
  const pen = usePenaltyText();
  const s = useKingShow(v, null);
  const calm = reduced();
  const Name = ({ id }: { id: string | null | undefined }) => <b style={{ color: s.colorOf(id) }}>{name(id)}</b>;
  const names = (ids: string[]) => ids.map((id, i) => <span key={id}>{i > 0 && (zh ? "、" : " & ")}<Name id={id} /></span>);
  const ids = [...new Set(s.called.map((c) => c.id))];
  const people: Named[] = s.called.map((c) => ({ n: c.n, name: name(c.id), color: s.colorOf(c.id) }));
  const words = v.cmd?.raw ?? v.cmd?.text ?? null;
  const inBlanks = v.cmd?.raw ? v.cmd.nums.map((n) => people.find((p) => p.n === n)) : [];

  const fate = v.cmd?.fate;
  const [told, tell] = useTold(`${v.at}`, fate, s.found, now() - (v.at ?? 0) > 20_000);

  // an order that's a dance: 一起跳's stage comes up over all of this when the king says go
  const dance = danceById(v.cmd?.dance);
  const all = !!v.cmd?.all;
  // (a phone that lies on its side as the big screen: the stage lies down with it. Beside a real one it dances along, silent)
  const [turn, setTurn] = useState<Element | null>(null);
  const says = useRef<HTMLDivElement>(null);
  useEffect(() => setTurn(says.current?.closest(".watch-turn") ?? null), []);
  const second = !!turn && (room?.screens ?? 0) > 0;
  const theirs = useTheirDance(v, (d) => !!d.tv, !second);
  const left = s.called.filter((c) => !v.refused.includes(c.id)).length;

  // or a turn of 你画我猜 or 猜歌名: that game's own picture is up in place of this one, and then how it came out
  const play = v.cmd?.play;
  const p = v.play ?? null;
  const [lent, setLent] = useState(play?.game);
  if (play && play.game !== lent) setLent(play.game);
  const swap = useSwap(!!p?.v, useLentTv(lent));
  const over = play && swap.back ? (p?.over ?? null) : null;
  const ink = useInk(p?.over?.word ? p.at : null);
  const ended = over && play ? outcome({ play, over, called: s.called.map((c) => c.id), king: v.king, all, lang, custom: pen.isCustom, name: (x) => names([...x]) }) : null;

  // how tall the edict turns out: the court shows above it
  const edict = useRef<HTMLDivElement>(null);
  const reading = s.beat === "call";
  useLayoutEffect(() => {
    const el = edict.current;
    if (!reading || !el) return;
    const read = () => el.parentElement?.style.setProperty("--edict", `${el.offsetHeight}px`);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [reading]);

  let say: ReactNode;
  let hint: ReactNode = null;
  let key: string = s.beat;
  let big = false;
  if (s.beat === "deal") {
    say = tx("每人拔一支签", "Everyone, pull a stick");
    hint = tx(`在自己手机上拔，只有自己能看　${v.ready.length} / ${v.count}`, `On your own phone, for your eyes only. ${v.ready.length} / ${v.count}`);
  } else if (s.beat === "drum" || (s.beat === "crown" && !s.landed)) {
    key = "drum";
    say = tx("谁是国王？", "Who's the king?");
    hint = tx("大家一起敲手机！", "Everyone, drum on your phones!");
  } else if (s.beat === "crown") {
    key = "king";
    big = true;
    const again = v.last === v.king;
    say = zh ? <><Name id={v.king} />{again ? " 连任国王！" : " 是国王！"}</> : <><Name id={v.king} />{again ? " is king again!" : " is king!"}</>;
  } else if (s.beat === "order") {
    say = zh ? <>国王 <Name id={v.king} /> 在拟旨</> : <>King <Name id={v.king} /> is thinking</>;
    hint = tx("只点号码，不点名字。说不定点到自己", "Numbers only, no names. The king may call himself");
  } else if (s.beat === "toss") {
    const r = v.revolt!;
    if (s.landed) {
      key = "won";
      big = true;
      say = r.wins ? tx("造反成功！", "Overthrown!") : tx("造反失败！", "The revolt failed!");
      const who = r.wins ? v.king : r.who;
      hint = zh ? <><Name id={who} />{pen.isCustom ? " 受罚两次" : " 喝两口"}</> : <><Name id={who} />{pen.isCustom ? " takes it twice" : " takes two sips"}</>;
    } else {
      say = zh ? <><Name id={r.who} /> 造反！</> : <><Name id={r.who} /> revolts!</>;
      hint = tx("皇冠落在谁头上，谁就赢", "Whoever the crown lands on wins");
    }
  } else if (s.found && theirs.done && left) {
    key = "danced";
    say = theirs.lost ? NO_STAGE.say[lang] : tx("跳得怎么样？", "How was that?");
    hint = theirs.lost ? NO_STAGE.hint[lang] : tx("算不算数，国王说了算", "The king says if it counts");
  } else if (s.found && ended) {
    key = `played-${p!.at}`;
    big = true;
    say = ended.say;
    hint = ended.hint;
  } else if (all && play) {
    key = s.found ? "found" : "hunt";
    big = true;
    say = s.found ? tx("人人有份！", "Everyone's in!") : tx("全体竖起耳朵！", "Everyone, ears up!");
  } else if (all) {
    key = s.found ? "found" : "hunt";
    big = true;
    say = s.found ? tx("跟着国王跳！", "Follow the king!") : tx("全体起立！", "Everyone up!");
  } else if (!s.found) {
    key = "hunt";
    const nums = v.cmd?.nums ?? [];
    say = tx(`谁是 ${nums.join("、")} 号？`, nums.length > 1 ? `Who are ${nums.join(" and ")}?` : `Who's No. ${nums[0]}?`);
  } else {
    key = "found";
    say = ids.length === 1 && ids[0] === v.king ? tx("国王点到了自己！", "The king's own number!") : <>{names(ids)}{tx("，接旨！", ", you're up!")}</>;
  }
  if (s.beat === "call" && s.found && dance && !v.dance && left) hint = tx("国王一喊开跳，老师就上台", "The coach comes on when the king says go");
  if (s.beat === "call" && s.found && play && !ended && !p?.over && left) hint = play.game === "draw" ? tx("国王一喊开画，这里就变成画板", "When the king says go, this turns into the drawing board") : tx("国王一喊开抢，歌就响", "The music starts when the king says go");

  return (
    <>
    <TvShow game="king" className={`tvk2 is-${s.beat}${swap.away ? " is-away" : ""}`} phase={v.phase} round={<RoundTag>{tx(`第 ${v.round} 轮`, `Round ${v.round}`)}</RoundTag>}>
      <Court tv guests={s.guests} show={ended && s.show.at === "call" && !over!.off ? { ...s.show, won: ended.glad } : s.show} sound={sound} asleep={theirs.open} away={swap.away} onDone={s.onDone} onCue={s.onCue} label={tx("国王的大殿", "The king's court")} />
      <div className="tvk2-says" aria-live="polite" ref={says}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={key} initial={calm ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={calm ? { opacity: 0 } : { opacity: 0, y: -20 }} transition={{ type: "spring", duration: 0.5, bounce: big ? 0.42 : 0.14 }}>
            <Say className={`tvk2-say${big ? " is-big" : ""}`}>{say}</Say>
            {hint && <p className="tvk2-hint">{hint}</p>}
          </motion.div>
        </AnimatePresence>
      </div>
      {s.beat === "call" && words && (
        <div className="tvk2-edict" ref={edict}>
          <Edict lang={lang} sealed slam={!s.found} say={plainWords(fate && !told ? fate.tease : words, lang, v.cmd!.nums, s.found ? inBlanks : [])} from={v.cmd!.from} over={fate ? <FateMark lang={lang} /> : dance ? <DanceMark lang={lang} /> : play && <PlayMark game={play.game} lang={lang} />} size={fate && plainWords(words, lang, v.cmd!.nums)}>
            {fate ? <FateWords fate={fate} words={words} lang={lang} nums={v.cmd!.nums} who={s.found ? inBlanks : []} found={s.found} told={told} quiet={!sound} onTold={tell} /> : <OrderWords text={words} lang={lang} nums={v.cmd!.nums} who={s.found ? inBlanks : []} />}
          </Edict>
        </div>
      )}
      {/* (what was drawn, hung in the court beside the edict) */}
      {ended && over!.word && s.beat === "call" && (
        <figure className="kp-hung">
          {!!ink?.length && <Replay ink={ink} ms={1800} delay={500} label={over!.word[lang]} />}
          <figcaption lang={zh ? "zh-CN" : "en"}>{over!.word[lang]}</figcaption>
        </figure>
      )}
      {dance && s.beat === "call" && (theirs.up || (s.found && !v.dance && left > 0)) && (
        <DanceAct
          key={`${v.at}:${theirs.take}`}
          dance={dance.id}
          who={castOf(s.called, { all, king: v.king, guests: s.guests, name, out: v.refused })}
          lang={lang}
          // (a dance is nothing without its music, even on a TV kept quiet for the rest)
          sound={!second}
          by={tx(`国王 ${name(v.king)} 有旨`, `By order of King ${name(v.king)}`)}
          tv={!turn}
          box={turn}
          open={theirs.open}
          quick={theirs.quick}
          skip={!!v.dance?.skip}
          onStep={theirs.onStep}
          onClose={theirs.onClose}
        />
      )}
    </TvShow>
    {swap.away && <LentTv play={p} sound={sound} />}
    {lent && <Curtain tv at={swap.cloth} game={lent} going={swap.going} lang={lang} who={p && castLine({ game: lent, who: p.who, lead: (p.v as DrawView | null)?.drawer, only: play?.only, all, lang, name })} />}
    </>
  );
}
