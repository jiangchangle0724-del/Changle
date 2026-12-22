import { useEffect, useRef, useState } from "react";
import { CoverCard, PromptCard, PromptDeck } from "../../games/PromptCard";
import { reduced } from "../../lib/anim";
import { sfx } from "../../lib/sfx";
import type { PromptsView } from "../../shared/protocol";
import { asFingers, fingersLeft, PROMPTS_FLIP } from "../../shared/prompts";
import { usePenaltyText } from "../../store";
import { Bi, FacesIn, joinNames, RoundTag, TvBoard, TvClock, TvLineup, TvShow, useArrivals, useLang, useSeats, type Person } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import "../../styles/tv-prompts.css";

const ANSWER_MS = 30_000;

/** How many of `n` people have turned over so far, one after another, in step with the phones (all of them, on a screen that opens after the fact). */
function useTurned(on: boolean, n: number, play: (i: number) => void) {
  const [turned, setTurned] = useState(on ? n : 0);
  const before = useRef(on);
  const say = useRef(play);
  say.current = play;
  useEffect(() => {
    const was = before.current;
    before.current = on;
    if (!on) return setTurned(0);
    if (was || reduced()) return setTurned(n);
    const timers = Array.from({ length: n }, (_, i) =>
      window.setTimeout(() => {
        setTurned(i + 1);
        say.current(i);
      }, 260 + i * PROMPTS_FLIP),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // (someone sitting down mid-reveal doesn't start it over)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  return turned;
}

/**
 * 我从来没有 (and 谁最有可能) on the big screen: the same card as on the phones, as large as it goes,
 * who has answered (never what) and the clock; then everyone turns over one by one: who has done it
 * (nobody, everybody, or the only one, who tells the story), or who the table thinks is the most
 * likely, and who picked whom. With 数手指 everyone's fingers stand at the side, and the one who
 * folds their last loses the game.
 */
export default function TvPrompts({ v, sound }: TvViewProps<PromptsView>) {
  const { zh, tx } = useLang();
  const lang = zh ? "zh" : "en";
  const { players, seat, name } = useSeats();
  const pen = usePenaltyText();
  const never = v.mode === "never";
  const fingers = asFingers(v.fingers);
  const lost = v.lost ?? {};
  useArrivals(v.answered, sound);
  const r = v.phase === "reveal" ? v.result : null;
  const flip = v.twist === "flip";
  const hits = r ? (r.yes ?? r.top ?? []) : [];
  const drink = r?.drink ?? hits;
  const turned = useTurned(v.phase === "reveal", players.length, (i) => {
    if (!sound) return;
    const s = players[i];
    if (s && hits.includes(s.id)) sfx.pluck(4 + players.slice(0, i + 1).filter((x) => hits.includes(x.id)).length, 0.9);
    else sfx.woodblock(0.9, 0.4);
  });
  const told = v.phase === "reveal" && turned >= players.length;
  const tag = <RoundTag>{never ? tx("我从来没有", "Never have I ever") : tx("谁最有可能", "Most likely to")}</RoundTag>;
  const reader = seat(v.reader);
  const out = r?.out ?? [];
  const names = (ids: string[]) => joinNames(ids.map((pid) => name(pid)), zh);
  const hands =
    fingers > 0 ? (
      <TvBoard
        rows={players.map((s) => ({ seat: s, score: fingersLeft(fingers, lost, s.id), hot: told && drink.includes(s.id) }))}
        unit={tx("根", "left")}
        title={<Bi t={{ zh: "手指", en: "Fingers" }} />}
        className="tvpr-hands"
      />
    ) : null;
  const answering = players.length - (never && v.who ? 1 : 0);
  const room = `tvpr${hands ? " has-hands" : ""}`;
  const sip = v.twist === "double" ? pen.line({ zh: "喝两口", en: "two sips" }, { zh: "罚两次", en: "the penalty twice" }) : pen.line({ zh: "喝一口", en: "a sip" }, { zh: "受罚", en: "the penalty" });

  if (v.phase === "draw" || !v.card)
    return (
      <TvShow game="prompts" className={`${room} is-draw`} phase={v.phase} round={tag}>
        <div className="tvpr-main is-row">
          <div className="tvpr-deck">
            <PromptDeck>
              <CoverCard mode={v.mode} lang={lang} how={never ? tx("偷偷选做过没做过，一张脸一张脸翻开", "Answer in secret, then the faces turn over one by one") : tx("偷偷点一个人，看谁点了谁", "Secretly tap someone, then see who picked whom")} />
            </PromptDeck>
          </div>
          <div className="tvpr-turn">
            {reader && <TvLineup people={[{ seat: reader, state: "speaking" }]} big={280} className="tvpr-who" />}
            <p className="tvpr-line">{tx(`轮到 ${name(v.reader)} 抽一张，念出来`, `${name(v.reader)} draws one and reads it out`)}</p>
          </div>
        </div>
        {hands}
      </TvShow>
    );

  const card = (
    <div className="tvpr-deck" key={`${v.n ?? 0}:${v.card.zh}`}>
      <PromptDeck>
        <PromptCard mode={v.mode} card={v.card} lang={lang} name={v.who ? name(v.who) : ""} from={v.ai ? "ai" : v.own ? "own" : "deck"} twist={v.twist ?? null} />
      </PromptDeck>
    </div>
  );

  if (v.phase === "answer")
    return (
      <TvShow game="prompts" className={`${room} is-answer`} phase={v.phase} round={tag} clock={<TvClock endsAt={v.endsAt} total={ANSWER_MS} sound={sound} />}>
        <div className="tvpr-main">
          {card}
          <p className="tvpr-answered">
            <span>{never ? tx("在手机上偷偷选", "In secret, on your phone") : flip ? tx("在手机上偷偷点一个最不可能的", "On your phone, tap the least likely") : tx("在手机上偷偷点一个人", "On your phone, tap someone")}</span>
            <FacesIn seats={v.answered.map((pid) => seat(pid))} size={64} />
            <span className="tabular">{tx(`${v.answered.length}/${answering}`, `${v.answered.length}/${answering}`)}</span>
          </p>
        </div>
        {hands}
      </TvShow>
    );

  // the reveal: who just lost the game comes before anything else
  const lostLine = told && out.length ? <h1 className="tvpr-verdict is-out">{tx(`${names(out)} 输了！`, `${names(out)}: out of fingers!`)}</h1> : null;
  if (never) {
    const yes = r?.yes ?? [];
    const only = r && "only" in r ? r.only : null;
    const all = !!(r && "all" in r && r.all);
    const people: Person[] = players.map((s, i) => {
      const seen = i < turned;
      const has = yes.includes(s.id);
      return {
        seat: s,
        state: !seen ? "idle" : has || drink.includes(s.id) ? "spot" : "dim",
        tag: s.id === v.who ? <span className="tvpr-named">{tx("说的是 TA", "It's them")}</span> : seen && has ? <span className="tvpr-yes">{tx("做过", "Has")}</span> : seen && flip && drink.includes(s.id) ? <span className="tvpr-yes is-flip">{tx("没做过，喝", "Never: drinks")}</span> : undefined,
      };
    });
    const verdict = flip
      ? drink.length
        ? tx(`没做过的，${sip}`, `Never have? ${sip}`)
        : tx("全都做过，谁都不用喝", "Every one of you has")
      : !yes.length
        ? tx("全场清白", "Clean sweep")
        : all
          ? tx("全员沦陷！", "Every one of you!")
          : only
            ? tx(`只有 ${name(only)} 做过！`, `Only ${name(only)} has!`)
            : tx(`${yes.length} 个人做过`, `${yes.length} of you have`);
    const small = flip ? null : !yes.length ? tx("没人做过，都不用喝", "Nobody has, nobody drinks") : only ? tx("讲讲是怎么回事", "Story time: tell us everything") : all ? pen.line({ zh: "一起举杯", en: "Raise your glasses" }, { zh: "一起受罚", en: "Everyone pays" }) : sip;
    return (
      <TvShow game="prompts" className={`${room} is-reveal`} phase={v.phase} round={tag}>
        <div className="tvpr-main is-row">
          {card}
          <div className="tvpr-says">
            {told && (
              <>
                {lostLine ?? <h1 className="tvpr-verdict">{verdict}</h1>}
                {(lostLine ? verdict : small) && <p className="tvpr-line">{lostLine ? verdict : small}</p>}
              </>
            )}
          </div>
        </div>
        <TvLineup people={people} big={226} className="tvpr-line-up" />
        {hands}
      </TvShow>
    );
  }
  const top = r?.top ?? [];
  const votes = r?.votes ?? {};
  // every vote counted so far: the faces under each name are whoever picked them
  const cast = players.slice(0, turned).filter((s) => votes[s.id]);
  const rows = players.map((s) => {
    const from = cast.filter((x) => votes[x.id] === s.id);
    return { seat: s, score: from.length, hot: told && top.includes(s.id), note: from.length ? <FacesIn seats={from} size={34} max={9} /> : undefined };
  });
  return (
    <TvShow game="prompts" className={`${room} is-reveal is-likely`} phase={v.phase} round={tag}>
      <div className="tvpr-main is-split">
        <div className="tvpr-left">
          {card}
          <div className="tvpr-says">
            {told && (
              <>
                {lostLine ?? <h1 className="tvpr-verdict">{top.length ? (flip ? tx(`最不可能：${names(top)}`, `Least likely: ${names(top)}`) : tx(`就是 ${names(top)}！`, `It's ${names(top)}!`)) : tx("没人投票", "No votes")}</h1>}
                {top.length > 0 && !lostLine && <p className="tvpr-line">{sip}</p>}
              </>
            )}
          </div>
        </div>
        <TvBoard rows={rows} unit={tx("票", "votes")} title={<Bi t={{ zh: "谁点了谁", en: "Who picked whom" }} />} max={4} className="tvpr-board" />
      </div>
    </TvShow>
  );
}
