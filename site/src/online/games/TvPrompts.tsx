import { CATS } from "../../data/prompts";
import type { PromptsView } from "../../shared/protocol";
import { asFingers, fillWho, fingersLeft, WHO } from "../../shared/prompts";
import { Bi, FacesIn, joinNames, RoundTag, TvBoard, TvClock, TvLineup, TvShow, useArrivals, useLang, useSeats, type Person } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import "../../styles/tv-prompts.css";
import { warm } from "../../ui/props";

const ANSWER_MS = 30_000;

/**
 * 我从来没有 (and 谁最有可能) on the big screen: the card, large, who has answered (never what),
 * the clock; then, when every phone shows it, who has done it (nobody, everybody, or the only one,
 * who tells the story), or who the table thinks is the most likely and by how many votes. With
 * 数手指, everyone's fingers stand at the side, and the one who folds their last loses the game.
 */
export default function TvPrompts({ v, sound }: TvViewProps<PromptsView>) {
  const { zh, tx, tr, other } = useLang();
  const { players, seat, name } = useSeats();
  const never = v.mode === "never";
  // the card's 分类 prints in its corner; a 辣 card prints in Stop Red
  const cat = CATS.find((k) => k.id === v.card?.cat);
  const spicy = cat?.id === "spicy";
  const fingers = asFingers(v.fingers);
  const lost = v.lost ?? {};
  useArrivals(v.answered, sound);
  const tag = (
    <RoundTag>
      {never ? tx("我从来没有", "Never have I ever") : tx("谁最有可能", "Most likely to")}
    </RoundTag>
  );
  const reader = seat(v.reader);
  const r = v.result;
  const out = r?.out ?? [];
  const caught = v.phase === "reveal" && r ? (r.yes ?? r.top ?? []) : [];
  const names = (ids: string[]) => joinNames(ids.map((pid) => name(pid)), zh);
  const hands =
    fingers > 0 ? (
      <TvBoard
        rows={players.map((s) => ({ seat: s, score: fingersLeft(fingers, lost, s.id), hot: caught.includes(s.id) }))}
        unit={tx("根", "left")}
        title={<Bi t={{ zh: "手指", en: "Fingers" }} />}
        className="tvpr-hands"
      />
    ) : null;
  // 点名卡: the player the card names, lit up in its line; they sit the card out
  const whoName = v.who ? name(v.who) : "";
  const answering = players.length - (never && v.who ? 1 : 0);
  const lit = (text: string) => {
    const at = text.indexOf(WHO);
    if (at < 0) return text;
    return (
      <>
        {text.slice(0, at)}
        <span className="tvpr-lit">{whoName || tx("TA", "them")}</span>
        {text.slice(at + WHO.length)}
      </>
    );
  };
  const room = `tvpr${spicy ? " is-spicy" : ""}${hands ? " has-hands" : ""}`;

  if (v.phase === "draw" || !v.card)
    return (
      <TvShow game="prompts" className={`${room} is-draw`} phase={v.phase} round={tag}>
        <div className="tvpr-draw">
          <h1 className="tvpr-head">
            <Bi t={{ zh: "抽一张", en: "Draw a card" }} />
          </h1>
          {reader && <TvLineup people={[{ seat: reader, state: "speaking" }]} big={280} className="tvpr-who" />}
          <p className="tvpr-line">{tx(`轮到 ${name(v.reader)} 在手机上抽`, `${name(v.reader)} draws on their phone`)}</p>
          <p className="tvpr-note tabular">{tx(`还剩 ${v.left} 张`, `${v.left} cards left`)}</p>
        </div>
        {hands}
      </TvShow>
    );

  const card = (
    <div className={`tvpr-card ${v.phase === "reveal" ? "is-small" : ""}`}>
      {cat && <p className="tvpr-card-cat">{tx(cat.zh, cat.en)}</p>}
      <p className="tvpr-card-lead">{never ? tx("我曾经……", "Never have I ever…") : tx("在座谁最有可能……", "Who's most likely to…")}</p>
      <p className="tvpr-card-main">{lit(tr(v.card))}</p>
      <p className="tvpr-card-sub">
        {other(
          never
            ? { zh: `我曾经${fillWho(v.card.zh, whoName || "TA", "zh")}`, en: `Never have I ever ${fillWho(v.card.en, whoName || "them", "en")}` }
            : { zh: `在座谁最有可能${fillWho(v.card.zh, whoName || "TA", "zh")}`, en: `Who's most likely to ${fillWho(v.card.en, whoName || "them", "en")}` },
        )}
      </p>
    </div>
  );

  if (v.phase === "answer")
    return (
      <TvShow game="prompts" className={`${room} is-answer`} phase={v.phase} round={tag} clock={<TvClock endsAt={v.endsAt} total={ANSWER_MS} sound={sound} />}>
        <div className="tvpr-main">
          {card}
          <p className="tvpr-ask">{never ? tx("在手机上选：我做过，还是没做过", "On your phone: have you, or haven't you?") : tx("在手机上投：在座谁最有可能", "On your phone: who here is most likely to?")}</p>
          <p className="tvpr-answered">
            <FacesIn seats={v.answered.map((pid) => seat(pid))} size={64} />
            <span className="tabular">{tx(`${v.answered.length}/${answering} 人答了`, `${v.answered.length} of ${answering} in`)}</span>
          </p>
        </div>
        {hands}
      </TvShow>
    );

  // the reveal: who just lost the game comes before anything else
  const lostLine = out.length ? <h1 className="tvpr-verdict is-out">{tx(`${names(out)} 输了！`, `${names(out)}: out of fingers!`)}</h1> : null;
  if (never) {
    const yes = r?.yes ?? [];
    const only = r && "only" in r ? r.only : null;
    const all = !!(r && "all" in r && r.all);
    const people: Person[] = players.map((s) => ({ seat: s, state: yes.includes(s.id) ? "spot" : "dim", tag: yes.includes(s.id) ? <span className="tvpr-yes">{tx("做过", "Has")}</span> : s.id === v.who ? <span className="tvpr-named">{tx("被点名", "Named")}</span> : undefined }));
    const verdict = !yes.length ? tx("全场清白，谁都没做过", "Clean sweep: nobody has") : all ? tx("全员沦陷！", "Everyone has!") : only ? tx(`全场只有 ${name(only)} 做过！`, `Only ${name(only)} has!`) : tx(`${names(yes)} 做过！`, `${names(yes)}: guilty!`);
    return (
      <TvShow game="prompts" className={`${room} is-reveal`} phase={v.phase} round={tag}>
        <div className="tvpr-main">
          {card}
          {lostLine ?? <h1 className="tvpr-verdict">{verdict}</h1>}
          {lostLine && <p className="tvpr-line">{verdict}</p>}
          {only && !lostLine && <p className="tvpr-line">{tx("请 TA 讲讲是怎么回事", "Story time: tell us everything")}</p>}
        </div>
        <TvLineup people={people} big={230} className="tvpr-line-up" />
        {hands}
      </TvShow>
    );
  }
  const top = r?.top ?? [];
  const rows = players.map((s) => ({ seat: s, score: r?.counts?.[s.id] ?? 0, hot: top.includes(s.id) }));
  return (
    <TvShow game="prompts" className={`${room} is-reveal is-likely`} phase={v.phase} round={tag}>
      <div className="tvpr-main is-split">
        <div className="tvpr-left">
          {card}
          {lostLine ?? <h1 className="tvpr-verdict">{top.length ? tx(`最有可能：${names(top)}`, `Most likely: ${names(top)}`) : tx("没人投票", "No votes")}</h1>}
          {top.length > 0 && <TvLineup people={top.map((pid) => ({ seat: seat(pid)!, state: "spot" as const })).filter((p) => p.seat)} big={220} className="tvpr-top" />}
        </div>
        <TvBoard rows={rows} unit={tx("票", "votes")} title={<Bi t={{ zh: "票数", en: "Votes" }} />} className="tvpr-board" />
      </div>
    </TvShow>
  );
}
TvPrompts.ahead = () => warm(["hand-5"]);
