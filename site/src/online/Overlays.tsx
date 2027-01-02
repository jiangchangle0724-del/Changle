import { Check } from "lucide-react";
import { AV_COLORS } from "../account/Avatar";
import { useEffect, useMemo, useRef, useState } from "react";
import { allBut, PenaltyStamp } from "../components/PenaltyStamp";
import { haptic } from "../lib/sfx";
import { afterTap, Tick } from "../lib/tick";
import { usePenaltyText, useStore } from "../store";
import { useRoom, useRoomEvent } from "./RoomContext";
import { SeatFace } from "./People";
import { Drinkers } from "../games/rogueDrinkers";
import { KissMark, Lady, LadyButton, LadyFace, ladyHeard, ladyNext, ladySaid, useLady } from "../games/rogueLady";
import { ladyLine, warmLady } from "../games/rogueLadyVoice";
import { tableColors } from "./games/rogueColors";
import { useStampOf } from "./ownStamp";
import { playersOf } from "./players";

// (the games ask for it here)
export { useReactionLabel } from "./reactions";

/* ---------------- the penalty, on every phone ---------------- */
/* (a file of its own: the stamp and its glass come with the first game, not with the table: OnlineRoom.tsx) */

export function NetPenaltyLayer() {
  const { pens, dismissPen, me, nameOf, room, act, drank, now } = useRoom();
  const { ui, tr, lang, sound } = useStore();
  const custom = usePenaltyText().isCustom;
  // (流氓十三张: one's own before anybody else's, or a phone could be watching while its owner owes a drink; of the others' only the
  // latest, or it could be showing who drank a card ago)
  const own1st = room?.game?.id === "rogue";
  const news = own1st ? pens.filter((p) => !p.who.includes(me) || p.kind === "safe") : [];
  const pen = (own1st ? pens.find((p) => p.who.includes(me) && p.kind !== "safe") ?? news[news.length - 1] : pens[0]) ?? null;
  const old = news.slice(0, -1).map((p) => p.id).join();
  useEffect(() => {
    if (old) old.split(",").forEach(dismissPen);
  }, [old, dismissPen]);
  const penId = pen?.id ?? "";
  const [called, setCalled] = useState<string | null>(null);
  const [mineDone, setMineDone] = useState<string | null>(null);

  const mine = !!pen && pen.who.includes(me) && pen.kind !== "safe";
  // 流氓十三张: only the phone of whoever drinks slams and turns red; the others watch them (Steve, 01-01: 人多之后玩起来就很混乱),
  // and at a big table nobody draws until they have drunk (慢慢来: data/rogue13.ts, PACE)
  const rogue = room?.game?.id === "rogue" ? room.game : null;
  const watches = !!rogue && !!pen && !mine && pen.kind !== "safe";
  const waits = watches && !!rogue.rest && pen.who.some((id) => rogue.rest!.who.includes(id));
  // (somebody answered 神经病 while this phone has a card to play, or a round is on: it isn't covered for that; the table shows who drinks)
  const round = rogue?.phase === "garden" || rogue?.phase === "grab" || rogue?.phase === "sevens";
  const busy = watches && (round || (rogue.drawer === me && rogue.phase !== "draw" && rogue.phase !== "done"));
  useEffect(() => {
    if (busy && penId) dismissPen(penId);
  }, [busy, penId, dismissPen]);
  const drankIds = pen ? drank[pen.id] ?? [] : [];
  const iDrank = !!pen && (drankIds.includes(me) || mineDone === pen.id);
  // One call per penalty. The stamp plays its entrance whenever its call changes, so a fresh
  // object on every render replayed the whole stamp each time someone tapped "I drank".
  const call = useMemo(
    () => (pen ? { who: pen.kind === "everyone" ? [] : pen.who.map((pid) => nameOf(pid)), kind: pen.kind, note: pen.note ? tr(pen.note) : undefined, say: pen.say ? tr(pen.say) : undefined, times: pen.times, much: pen.much ? tr(pen.much) : undefined, glass: pen.glass } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [penId],
  );

  // (七八九 shows the drinking itself, behind the words)
  const own = useStampOf(pen?.id);

  // 流氓十三张: whoever drew the 2 is 小姐 (games/rogueLady.tsx). On a stamp of somebody else's she can come over: from
  // her own phone, or when one of those drinking calls their buddy. Every phone with this stamp up sees her; she
  // speaks on the big screen when there is one, else on the phone that asked.
  const hosted = room?.playing === "rogue" && !!pen?.buddy && pen.kind !== "safe";
  const amHer = hosted && pen.buddy === me;
  const lady = useLady(hosted ? penId : null);
  const alone = sound && !room?.screens;
  // (her words are here before anybody drinks: she speaks at the first tap)
  const there = room?.game?.id === "rogue" && !!room.game.holders.buddy;
  useEffect(() => {
    if (!there) return;
    ladyNext(custom);
    if (alone) warmLady(lang, "more");
  }, [there, alone, custom, lang]);
  useRoomEvent((e) => {
    if (e.k !== "lady" || (e.by ?? e.pid) === me) return;
    ladyHeard(e.line, custom);
    if (hosted && e.pen === penId) lady.say(e.line, false);
  });
  const askedAt = useRef(0);
  /** She comes over with something to say: `a`, "buddy" the first time a drinker calls her. */
  const askLady = (a: "buddy" | "lady") => {
    if (!pen || (a === "lady" && performance.now() - askedAt.current < 700)) return;
    askedAt.current = performance.now();
    const line = ladyNext(custom);
    lady.say(line, alone);
    act({ a, pen: pen.id, line });
    ladySaid(custom);
  };

  // a phone that is only watching lets the stamp go by itself (a game that shows the drinking itself takes
  // it away when they are done: this is only in case it doesn't); with 小姐 on, once she has finished; and
  // whoever is her has time to come over
  const long = !!own;
  const waited = useRef("");
  const said = lady.now ? `${lady.now.n}${lady.now.talking}` : "";
  useEffect(() => {
    if (!pen || mine || lady.now?.talking) return;
    if (waits) {
      waited.current = pen.id;
      return;
    }
    const id = window.setTimeout(() => dismissPen(pen.id), waited.current === pen.id ? 900 : pen.kind === "safe" ? 2600 : long ? 40_000 : amHer ? 9000 : said ? 3000 : 4200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pen, mine, long, said, amHer, waits, dismissPen]);
  // (whoever is next may go ahead all the same, once they have waited a while)
  const [patient, setPatient] = useState("");
  useEffect(() => {
    if (!waits) return;
    const id = window.setTimeout(() => setPatient(penId), 5000);
    return () => window.clearTimeout(id);
  }, [waits, penId]);

  // 流氓十三张: the next player draws without waiting, and the new card takes other people's stamps off this phone
  const deal = room?.game?.id === "rogue" ? room.game.left : null;
  const others = useRef<string[]>([]);
  others.current = pens.filter((p) => !p.who.includes(me)).map((p) => p.id);
  useEffect(() => {
    if (deal !== null) others.current.forEach((id) => dismissPen(id));
  }, [deal, dismissPen]);

  if (!pen || !room || !call || busy) return null;
  const everyone = pen.kind === "everyone";
  // nobody drinks when the table has its own penalty (or the game named one): they did it
  const doneMark = custom || pen.say ? ui("doneMark") : ui("drankMark");

  // 流氓十三张, 最佳称号, 真心话大冒险 and 国王游戏 show whoever it landed on, drinking, in place of the glass
  const colors = (room.playing === "rogue" || room.playing === "superlatives" || room.playing === "truth" || room.playing === "king") && pen.kind !== "safe" ? tableColors(playersOf(room.seats)) : null;
  // (国王杯: the deck's last king has the whole cup, in both hands)
  const cup = pen.kind === "full" && room.game?.id === "rogue" && room.game.house?.K === "cup";
  const figure = colors ? <Drinkers colors={pen.who.map((id) => colors[id] ?? 0)} mood={lady.now?.talking ? "cheer" : custom || pen.say ? "wow" : cup ? "cup" : "drink"} hats={room.playing === "superlatives" ? pen.who.map((id) => room.seats.find((s) => s.id === id)?.h) : undefined} /> : undefined;

  // (最佳称号: whoever proves it has the whole table drink, and a dozen names would push the buttons off a small phone)
  const but = room.playing === "superlatives" && !everyone ? allBut(call.who, playersOf(room.seats).map((s) => s.name), lang === "zh") : null;
  const names = everyone || but ? (
    <span className="stamp-name-list">
      <span>{but ?? (custom ? ui("everyone") : ui("everyoneDrinks"))}</span>
      {drankIds.length > 0 && <span className="stamp-drank-count tabular">{`${drankIds.length}/${pen.who.length} ${doneMark}`}</span>}
    </span>
  ) : (
    <span className="stamp-name-list">
      {pen.who.map((pid) => {
        const done = drankIds.includes(pid);
        return (
          <span key={pid} className={`stamp-name ${done ? "is-done" : ""}`} style={watches && colors ? { color: AV_COLORS[colors[pid] ?? 0] } : undefined}>
            {!colors && <SeatFace seat={room?.seats.find((x) => x.id === pid)} size={34} className="stamp-face" />}
            {rogue && pid === me ? <b className="stamp-me">{lang === "zh" ? "你" : "You"}</b> : nameOf(pid)}
            {!rogue && pid === me && <span className="stamp-you">{ui("you")}</span>}
            {done && <Check size={22} strokeWidth={3} aria-label={doneMark} />}
          </span>
        );
      })}
    </span>
  );

  const buddyName = pen.buddy ? nameOf(pen.buddy) : "";
  const canBuddy = mine && !!pen.buddy && pen.buddy !== me && called !== pen.id;

  const askHer = amHer || (hosted && mine && called === pen.id) ? <LadyButton here={!!lady.now} onAsk={() => askLady("lady")} small={mine} /> : null;
  const company = hosted ? { button: askHer, stage: lady.now && ladyLine(lady.now.id) ? <Lady {...lady.now} lang={lang} name={buddyName} /> : null } : undefined;

  /** They will do it later: the table needn't wait for it. */
  const later = () => {
    // (an older one, with another to come: the table goes on waiting for that)
    if (rogue?.rest && now() >= rogue.rest.from - 300 && pens.filter((p) => p.who.includes(me)).length === 1) act({ a: "g", g: { x: "enough", me: true } });
    dismissPen(pen.id);
  };
  const next = rogue?.next;
  const upNext = watches && next && !askHer ? (
    next === me ? (
      waits && patient !== penId ? (
        <p className="stamp-next">{lang === "zh" ? (custom ? "罚完就轮到你" : "喝完就轮到你") : "You're up next"}</p>
      ) : (
        <button
          type="button"
          className={`btn btn-lg ${waits ? "btn-ghost" : "btn-porcelain"}`}
          onClick={() => {
            if (waits) act({ a: "g", g: { x: "enough" } });
            dismissPen(pen.id);
          }}
        >
          {waits ? (lang === "zh" ? "不等了，我先抽" : "I'll draw now") : lang === "zh" ? "轮到我了" : "My turn"}
        </button>
      )
    ) : rogue.slow ? (
      <p className="stamp-next">{pen!.who.length === 1 && pen!.who[0] === next ? (lang === "zh" ? (custom ? "罚完就轮到 TA 抽" : "喝完就轮到 TA 抽") : "Then it's their turn") : lang === "zh" ? `下一个抽牌：${nameOf(next)}` : `Draws next: ${nameOf(next)}`}</p>
    ) : null
  ) : null;

  const actions = mine && own?.button ? (
    own.button
  ) : mine ? (
    iDrank ? (
      <button type="button" className="btn btn-porcelain btn-lg stamp-done" onClick={() => afterTap(() => dismissPen(pen.id))}>
        {ui("continue")}
        <Tick />
      </button>
    ) : (
      <div className="stack" style={{ gap: 10, width: "100%", alignItems: "center" }}>
        <button
          type="button"
          className="btn btn-porcelain btn-lg stamp-done"
          onClick={() =>
            afterTap(() => {
              act({ a: "drank", pen: pen.id });
              setMineDone(pen.id);
              haptic(14);
              window.setTimeout(() => dismissPen(pen.id), 900);
            })
          }
        >
          <Check size={18} strokeWidth={3} />
          {pen.say || custom ? ui("iDidIt") : ui("iDrank")}
          <Tick />
        </button>
        {canBuddy && (
          <button
            type="button"
            className="btn btn-penalty stamp-done"
            onClick={() => {
              askLady("buddy");
              setCalled(pen.id);
            }}
          >
            <LadyFace />
            {custom ? ui("callBuddyPenalty", { name: buddyName }) : ui("callBuddy", { name: buddyName })}
          </button>
        )}
        {askHer ? (
          <div className="stamp-row">
            {askHer}
            <button type="button" className="btn btn-ghost" onClick={later}>
              {ui("later")}
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" onClick={later}>
            {ui("later")}
          </button>
        )}
      </div>
    )
  ) : (
    (watches && (askHer ?? upNext)) || undefined
  );

  return (
    <PenaltyStamp
      key={pen.id}
      call={call}
      onDone={() => dismissPen(pen.id)}
      customText={room.penalty}
      names={names}
      actions={actions}
      volume={mine ? 1 : 0.7}
      emptied={mine && iDrank}
      figure={lady.now?.kissed ? (
        <>
          {figure}
          <KissMark />
        </>
      ) : (
        figure
      )}
      company={company}
      scene={!!own}
      watch={watches ? document.querySelector(".rgp.is-net") : null}
    />
  );
}
