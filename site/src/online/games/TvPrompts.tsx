import { useEffect, useRef, useState } from "react";
import { isFamily } from "../../data/prompts";
import { CoverCard, PromptCard, PromptDeck, ShowCard } from "../../games/PromptCard";
import { useLot } from "../../games/promptsLot";
import { PromptSay } from "../../games/PromptSay";
import { useTwistSays } from "../../games/PromptTwist";
import { reduced } from "../../lib/anim";
import { sfx } from "../../lib/sfx";
import type { PromptsView, SeatView } from "../../shared/protocol";
import { asFingers, fingersLeft, PROMPTS_FLIP, PROMPTS_STAGE } from "../../shared/prompts";
import { usePenaltyText } from "../../store";
import { Bi, FacesIn, joinNames, RoundTag, TvBoard, TvClock, TvLineup, TvShow, useArrivals, useLang, useSeats, type Person } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { prop } from "../../ui/props";
import { useCue, useRoom } from "../RoomContext";
import { TvWho } from "./TvWho";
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
 * likely, and who picked whom. With 数手指 everyone stands under the card all game with a hand up, as
 * many fingers as they have left, and the one who folds their last loses the game; at a family table
 * they're called on stage, with a little act to do. 谁干的 has a screen of its own (TvWho.tsx).
 */
export default function TvPrompts({ v, sound }: TvViewProps<PromptsView>) {
  return v.hunt ? <TvWho v={v} h={v.hunt} sound={sound} /> : <TvCards v={v} sound={sound} />;
}

function TvCards({ v, sound }: { v: PromptsView; sound: boolean }) {
  const { zh, tx } = useLang();
  const lang = zh ? "zh" : "en";
  const { players, seat, name } = useSeats();
  const { room: table } = useRoom();
  const pen = usePenaltyText();
  const never = v.mode === "never";
  // 全家版: a card costs a finger, nobody drinks
  const family = isFamily(v.packs ?? []);
  const fingers = asFingers(v.fingers);
  const lost = v.lost ?? {};
  useArrivals(v.answered, sound);
  const r = v.phase === "reveal" ? v.result : null;
  const twist = v.trick ?? v.twist ?? null;
  const flip = twist === "flip";
  const twistSays = useTwistSays(lang);
  const hits = r ? (r.yes ?? r.top ?? []) : [];
  const drink = r?.drink ?? hits;
  const turned = useTurned(v.phase === "reveal", players.length, (i) => {
    if (!sound) return;
    const s = players[i];
    if (s && hits.includes(s.id)) sfx.pluck(4 + players.slice(0, i + 1).filter((x) => hits.includes(x.id)).length, 0.9);
    else sfx.woodblock(0.9, 0.4);
  });
  // 替罪羊: every face has turned, then the light goes round everyone who has
  const up = v.phase === "reveal" && turned >= players.length;
  const among = twist === "one" && drink.length === 1 && !reduced() ? players.map((s) => s.id).filter((id) => hits.includes(id)) : [];
  const lot = useLot();
  const [drawn, setDrawn] = useState(false);
  const draws = up && among.length > 1;
  useEffect(() => {
    if (!draws) return (setDrawn(false), lot.stop());
    lot.run(among, drink[0], () => setDrawn(true), (k, last) => sound && sfx.woodblock(last ? 1.5 : 1 + k * 0.03, last ? 1 : 0.6));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draws]);
  const told = up && (!draws || drawn);
  // a card with a twist; and everybody has
  useCue(v.phase === "answer", () => sound && twist && window.setTimeout(() => sfx.rimshot(0.6), 120));
  useCue(told && never && !!r && "all" in r && !!r.all, () => sound && sfx.cheer(1.6));
  const calls = family && told && !!r?.out?.length;
  const [staged, setStaged] = useState(false);
  useEffect(() => {
    if (!calls) return setStaged(false);
    const roll = window.setTimeout(() => sound && sfx.drumroll(1), 700);
    const up = window.setTimeout(() => {
      setStaged(true);
      if (sound) sfx.showtime();
    }, PROMPTS_STAGE);
    return () => (window.clearTimeout(roll), window.clearTimeout(up));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls]);
  const tag = <RoundTag>{never ? tx("我从来没有", "Never have I ever") : tx("谁最有可能", "Most likely to")}</RoundTag>;
  const reader = seat(v.reader);
  const out = r?.out ?? [];
  const names = (ids: string[]) => joinNames(ids.map((pid) => name(pid)), zh);
  const hands = fingers > 0;
  /** Their hand beside them: a finger folds as their face turns over, not before. */
  const hand = (s: SeatView, i: number) => {
    if (!hands) return undefined;
    const left = fingersLeft(fingers, lost, s.id) + (v.phase === "reveal" && i >= turned && drink.includes(s.id) ? 1 : 0);
    return (
      <span key={left} className={`tvpr-hand${left <= 1 ? " is-last" : ""}`}>
        <img src={prop(`hand-${Math.min(5, left)}`)} alt="" width={288} height={288} />
        <b className="tabular">{left}</b>
      </span>
    );
  };
  const answering = players.length - (never && v.who ? 1 : 0);
  const room = `tvpr${hands ? ` has-hands${never ? "" : " is-votes"}` : ""}`;
  // (a long row stops short of the corner with the table's code)
  const row = `tvpr-line-up${hands || players.length > 6 ? " is-long" : ""}`;
  // under the card all game, so no taller than what's left there, hat and all (in 谁最有可能 a row for whoever picked them comes off it)
  const tall = never ? 174 : 160;
  const big = !hands ? 226 : players.length <= 4 ? tall : players.length <= 6 ? tall / 0.86 : 200;
  const under = (from: SeatView[] = []) => (hands && !never ? <span className="tvpr-from">{from.length > 0 && <FacesIn seats={from} size={36} max={players.length > 8 ? 3 : 5} />}</span> : undefined);
  // 加料卡: what whoever it lands on does besides drinking
  const landed = drink.filter((id) => !r?.slow?.includes(id));
  const does = !drink.length ? null : twistSays({ twist, mode: v.mode, names: names(landed), some: landed.length > 3 ? (never ? tx("做过的", "Whoever has") : tx("票最多的", "The top picks")) : undefined, ask: r?.ask, slow: r?.slow?.length ? names(r.slow.slice(0, 3)) : undefined });
  const sip = twist === "double" || twist === "one" ? pen.line({ zh: "喝两口", en: "two sips" }, { zh: "罚两次", en: "the penalty twice" }) : family ? tx("弯一根手指", "a finger down") : pen.line({ zh: "喝一口", en: "a sip" }, { zh: "受罚", en: "the penalty" });

  if (v.phase === "draw" || !v.card) {
    const turn = tx(`轮到 ${name(v.reader)} 抽一张，念出来`, `${name(v.reader)} draws one and reads it out`);
    return (
      <TvShow game="prompts" className={`${room} is-draw`} phase={v.phase} round={tag}>
        <div className="tvpr-main is-row">
          <div className="tvpr-deck">
            <PromptDeck>
              <CoverCard mode={v.mode} lang={lang} family={family} fest={v.festive !== false ? v.fest : null} how={never ? tx("偷偷选做过没做过，一张脸一张脸翻开", "Answer in secret, then the faces turn over one by one") : tx("偷偷点一个人，看谁点了谁", "Secretly tap someone, then see who picked whom")} />
            </PromptDeck>
          </div>
          {hands ? (
            <div className="tvpr-says">
              <h1 className="tvpr-verdict">{family ? tx(`每人 ${fingers} 根手指`, `${fingers} fingers each`) : tx(`数 ${fingers} 根手指`, `${fingers} fingers each`)}</h1>
              <p className="tvpr-line"><PromptSay lang={lang}>{turn}</PromptSay></p>
            </div>
          ) : (
            <div className="tvpr-turn">
              {reader && <TvLineup people={[{ seat: reader, state: "speaking" }]} big={280} className="tvpr-who" />}
              <p className="tvpr-line"><PromptSay lang={lang}>{turn}</PromptSay></p>
            </div>
          )}
        </div>
        {hands && <TvLineup people={players.map((s, i) => ({ seat: s, state: s.id === v.reader ? "speaking" : "idle", badge: hand(s, i), under: under() }))} big={big} className={row} />}
      </TvShow>
    );
  }

  const own = (table?.penalty ?? "").trim();
  const act = r?.act ?? (own ? { zh: own, en: own } : null);
  if (staged && act)
    return (
      <TvShow game="prompts" className="tvpr is-draw is-stage" phase="stage" round={tag}>
        <div className="tvpr-main is-row">
          <div className="tvpr-deck" key={act.zh}>
            <PromptDeck>
              <ShowCard lang={lang} who={names(out)} act={act} />
            </PromptDeck>
          </div>
          <div className="tvpr-turn">
            <TvLineup people={out.flatMap((pid) => seat(pid) ?? []).map((s) => ({ seat: s, state: "win" as const }))} big={300} className="tvpr-who" />
            <p className="tvpr-line">{tx("掌声！", "Give it up!")}</p>
          </div>
        </div>
      </TvShow>
    );

  const card = (
    <div className="tvpr-deck" key={`${v.n ?? 0}:${v.card.zh}`}>
      <PromptDeck>
        <PromptCard mode={v.mode} card={v.card} lang={lang} name={v.who ? name(v.who) : ""} from={v.ai ? "ai" : v.own ? "own" : "deck"} twist={twist} />
      </PromptDeck>
    </div>
  );

  if (v.phase === "answer") {
    const ask = never ? tx("在手机上偷偷选", "In secret, on your phone") : flip ? tx("在手机上偷偷点一个最不可能的", "On your phone, tap the least likely") : tx("在手机上偷偷点一个人", "On your phone, tap someone");
    const count = `${v.answered.length}/${answering}`;
    return (
      <TvShow game="prompts" className={`${room} is-answer`} phase={v.phase} round={tag} clock={<TvClock endsAt={v.endsAt} total={ANSWER_MS} sound={sound} />}>
        {hands ? (
          <>
            <div className="tvpr-main is-row">
              {card}
              <div className="tvpr-says">
                <h1 className="tvpr-verdict tabular">{count}</h1>
                <p className="tvpr-line"><PromptSay lang={lang}>{ask}</PromptSay></p>
              </div>
            </div>
            <TvLineup people={players.map((s, i) => ({ seat: s, state: v.answered.includes(s.id) ? "done" : "idle", tag: s.id === v.who ? <span className="tvpr-named">{tx("说的是 TA", "It's them")}</span> : undefined, badge: hand(s, i), under: under() }))} big={big} className={row} />
          </>
        ) : (
          <div className="tvpr-main">
            {card}
            <p className="tvpr-answered" data-crowd={players.length > 12 || undefined}>
              <span>{ask}</span>
              <FacesIn seats={v.answered.map((pid) => seat(pid))} size={players.length > 12 ? 46 : 64} />
              <span className="tabular">{count}</span>
            </p>
          </div>
        )}
      </TvShow>
    );
  }

  // the reveal: who just lost the game comes before anything else
  const lostLine = told && out.length ? <h1 className="tvpr-verdict is-out"><PromptSay lang={lang}>{tx(`${names(out)} 输了！`, `${names(out)}: out of fingers!`)}</PromptSay></h1> : null;
  if (never) {
    const yes = r?.yes ?? [];
    const only = r && "only" in r ? r.only : null;
    const all = !!(r && "all" in r && r.all);
    const people: Person[] = players.map((s, i) => {
      const seen = i < turned;
      const has = yes.includes(s.id);
      return {
        seat: s,
        badge: hand(s, i),
        state: !seen ? "idle" : (lot.on ? s.id === lot.on : twist === "one" && told ? drink.includes(s.id) : has || drink.includes(s.id)) ? "spot" : "dim",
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
    const small = does ? does : flip ? null : !yes.length ? family ? tx("没人做过，手指都留着", "Nobody has. Every finger stays up") : tx("没人做过，都不用喝", "Nobody has, nobody drinks") : only ? tx("讲讲是怎么回事", "Story time: tell us everything") : all ? (family ? tx("一起弯一根", "A finger down each") : pen.line({ zh: "一起举杯", en: "Raise your glasses" }, { zh: "一起受罚", en: "Everyone pays" })) : sip;
    return (
      <TvShow game="prompts" className={`${room} is-reveal`} phase={v.phase} round={tag}>
        <div className="tvpr-main is-row">
          {card}
          <div className="tvpr-says">
            {told && (
              <>
                {lostLine ?? <h1 className="tvpr-verdict"><PromptSay lang={lang}>{verdict}</PromptSay></h1>}
                {(lostLine ? verdict : small) && <p className="tvpr-line"><PromptSay lang={lang}>{lostLine ? verdict : small}</PromptSay></p>}
              </>
            )}
          </div>
        </div>
        <TvLineup people={people} big={big} className={row} />
      </TvShow>
    );
  }
  const top = r?.top ?? [];
  const votes = r?.votes ?? {};
  // every vote counted so far: the faces under each name are whoever picked them
  const cast = players.slice(0, turned).filter((s) => votes[s.id]);
  const it = told && top.length ? (flip ? tx(`最不可能：${names(top)}`, `Least likely: ${names(top)}`) : tx(`就是 ${names(top)}！`, `It's ${names(top)}!`)) : tx("没人投票", "No votes");
  if (hands)
    return (
      <TvShow game="prompts" className={`${room} is-reveal`} phase={v.phase} round={tag}>
        <div className="tvpr-main is-row">
          {card}
          <div className="tvpr-says">
            {told && (
              <>
                {lostLine ?? <h1 className="tvpr-verdict"><PromptSay lang={lang}>{it}</PromptSay></h1>}
                {top.length > 0 && <p className="tvpr-line"><PromptSay lang={lang}>{lostLine ? it : (does ?? sip)}</PromptSay></p>}
              </>
            )}
          </div>
        </div>
        {/* whoever picked each of them stands under their name */}
        <TvLineup
          people={players.map((s, i) => {
            const from = cast.filter((x) => votes[x.id] === s.id);
            return {
              seat: s,
              state: !told ? "idle" : top.includes(s.id) ? "spot" : "dim",
              badge: hand(s, told ? i : players.length),
              tag: from.length ? <span className="tvpr-named tabular">{tx(`${from.length} 票`, `${from.length} vote${from.length > 1 ? "s" : ""}`)}</span> : undefined,
              under: under(from),
            };
          })}
          big={big}
          className={row}
        />
      </TvShow>
    );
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
                <h1 className="tvpr-verdict"><PromptSay lang={lang}>{it}</PromptSay></h1>
                {drink.length > 0 && <p className="tvpr-line"><PromptSay lang={lang}>{does ?? sip}</PromptSay></p>}
              </>
            )}
          </div>
        </div>
        <TvBoard rows={rows} unit={tx("票", "votes")} title={<Bi t={{ zh: "谁点了谁", en: "Who picked whom" }} />} max={4} className="tvpr-board" />
      </div>
    </TvShow>
  );
}
