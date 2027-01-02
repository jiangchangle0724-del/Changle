import { lazy, Suspense, useEffect, useState } from "react";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import { sliceLabel, type Slice } from "../../data/wheel";
import { hitsOf } from "../../data/wheelNight";
import { Crew, nth, type Mate } from "../../games/wheel/Crew";
import type { Show } from "../../games/wheel/engine";
import { wordy } from "../../games/wheel/parts";
import { Rules } from "../../games/wheel/Plays";
import { colorsFor } from "../../games/wheel/looks";
import { WheelStage } from "../../games/wheel/Stage";
import type { WheelSliceView, WheelView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, TvLineup, TvShow, useLang, useSeats, type PersonState } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { Sitter } from "../table/Sitter";
import { useNetWheel } from "../useNetWheel";
import { first } from "../names";
import { useRoom } from "../RoomContext";
import { useHit } from "./wheelHit";
import "../../games/wheel.css";
import "../../styles/tv-wheel.css";

const loadFinale = () => import("../../games/wheel/finale/Finale");
const Finale = lazy(loadFinale);

/**
 * 命运转盘 on the big screen: the same wheel as on the phones, turning with them click for click. At
 * rest it stands on the left with whose turn it is beside it; a spin takes the whole screen, right up
 * to the flapper; when it lands, the wheel moves over and what it means comes up on the right.
 * 大家来写: everyone's name is on the disc while they write, whoever is done is cheering there, and
 * whoever isn't stands beside it.
 */
export default function TvWheel({ v, sound }: TvViewProps<WheelView>) {
  const { tx, tr, other, lang } = useLang();
  const { seat, name, players } = useSeats();
  const custom = usePenaltyText().isCustom;
  const label = (s: WheelSliceView) => sliceLabel(s, custom);
  const w = useNetWheel({ v, label: (s) => tr(label(s)), lang, dry: custom, hand: false, sound, vol: 1 });

  // 结束: the show, then the summary, from the same moment as on the phones
  const { now } = useRoom();
  const ended = v.phase === "end" ? (v.over ?? null) : null;
  const [ending, setEnding] = useState<{ show: Show; sum: boolean } | null>(null);
  const spun = (v.night?.spins ?? 0) > 0;
  useEffect(() => {
    if (spun) void loadFinale().catch(() => {});
  }, [spun]);

  const landed = !w.moving && w.landed !== null;
  const result = v.result !== null ? v.slices[v.result] : null;
  const chosen = w.names && landed ? w.names.list[w.landed!] : null;
  // the names' spin has its own landing: until then nothing is said about the slice's
  const shown = landed && !!result && !(w.names && !chosen) && v.phase !== "spin";
  const color = v.result !== null ? colorsFor(v.slices.length)[v.result] : undefined;
  const doer = chosen ?? v.doer ?? v.turn;
  const who = seat(shown ? doer : v.turn);
  const state: PersonState = !shown ? "speaking" : result.kind === "safe" ? "win" : result.kind === "again" ? "speaking" : "spot";

  useEffect(() => w.wheel.makeRoom(shown), [w.wheel, shown]);

  // 大家来写: who the table still waits for (five of them at most, then how many more)
  const write = v.phase === "write" ? (v.write ?? null) : null;
  const missing = write ? Object.keys(write.in).filter((id) => write.in[id] < write.each) : [];
  const waiting = missing.map(seat).filter((x) => !!x);

  // 被抽中几次: everybody's while the wheel waits, and this one's as it lands
  const mates: Mate[] = players.map((s) => ({ id: s.id, name: s.name, n: hitsOf(v.had?.[s.id]), color: AV_COLORS[seatColor(s)], away: !s.on, face: (mood) => <Sitter seat={s} mood={s.on ? mood : "sleep"} later /> }));
  const hit = useHit(v, w, players);
  // (掉线: the wheel turns for them)
  const gone = !!who && !who.on;
  const counted = mates.some((p) => p.n > 0);
  const times = hit && hit.who.length === 1 ? nth(hit.n(hit.who[0]), lang) : null;

  const line = () => {
    if (!shown) return "";
    if (v.phase === "pick") return custom ? tx(`${name(v.turn)} 在挑谁受罚`, `${name(v.turn)} is choosing who takes the penalty`) : tx(`${name(v.turn)} 在挑谁喝`, `${name(v.turn)} is choosing who drinks`);
    if (v.phase === "prompt" && v.promptKind === "game") {
      // (a big table's: the first few, and how many they are)
      const who = v.play?.in ?? [];
      const few = who.slice(0, who.length > 7 ? 5 : 7).map((id) => first(name(id)));
      if (who.length) return tx(`中招的：${few.join("、")}${who.length > 7 ? `，一共 ${who.length} 个人` : ""}`, `Caught: ${few.join(", ")}${who.length > 7 ? ` and ${who.length - 5} more` : ""}`);
      return tx("中招了，就在自己手机上点一下", "It caught you? Tap your own phone");
    }
    if (v.phase === "prompt" && v.promptKind === "rule") return tx("有人犯规，就在手机上点一下它", "Somebody breaks it? Tap it on your phone");
    if (v.phase === "prompt") return tx(`看 ${name(doer)} 的`, `Over to ${name(doer)}`);
    if (chosen) return tx(`命运点了 ${name(chosen)}`, `Fate picked ${name(chosen)}`);
    if (v.by) return v.by === v.turn ? tx(`${name(v.by)} 自己塞的！`, `${name(v.by)}'s own idea!`) : tx(`${name(v.by)} 塞的`, `${name(v.by)} put this in`);
    if (result.kind === "safe") return tx(`${name(v.turn)} 这次安全`, `${name(v.turn)} is safe this time`);
    if (result.kind === "again") return tx(`${name(v.turn)} 再来一次`, `${name(v.turn)} goes again`);
    return tx(`${name(v.turn)} 转到的`, `What ${name(v.turn)} spun`);
  };

  return (
    <TvShow game="wheel" className={`tvw is-${v.phase} ${w.close ? "is-close" : ""}`} phase={v.phase}>
      <WheelStage wheel={w.wheel} slices={w.faces} sizes={w.sizes} side={w.side} front={w.front} hand={false} zoom={0.92} show={ended ? (ending?.show ?? null) : null} className={`tvw-wheel ${ended ? (ending?.sum ? "is-sum" : "is-show") : ""}`} label={tx("命运转盘", "Wheel of Fate")} />
      {!!v.rules?.length && !ended && !write && (
        <div className={`tvw-rules ${w.close ? "is-away" : ""}`}>
          <Rules rules={v.rules} name={name} />
        </div>
      )}
      {ended ? (
        <Suspense fallback={null}>
          <Finale
            key={ended.at}
            guests={players.map((s) => ({ id: s.id, name: s.name, color: AV_COLORS[seatColor(s)], had: v.had?.[s.id] ?? {}, c: seatColor(s), h: s.h, seat: s }))}
            dry={custom}
            spins={v.night?.spins ?? 0}
            ms={ended.ms}
            most={v.night?.top ? { slice: v.slices[v.night.top.i] as Slice, n: v.night.top.n, by: v.night.top.by && name(v.night.top.by) } : null}
            clock={() => (now() - ended.at) / 1000}
            from={w.wheel.turned}
            loud={sound ? 1 : 0}
            onStage={setEnding}
            face={(id, mood) => {
              const s = seat(id);
              return s && <Sitter seat={s} mood={mood} later />;
            }}
            tv
          />
        </Suspense>
      ) : write ? (
        <div className="tvw-side" key="write">
          <h1 className="tvw-head">
            <Bi t={{ zh: "大家来写", en: "Fill the wheel" }} />
          </h1>
          <p className="tvw-line">
            {write.each === 1 ? tx("拿起手机，往转盘里塞一格", "Grab your phone and put a slice on") : tx(`拿起手机，每人塞 ${write.each} 格`, `Grab your phone: ${["", "", "two", "three", "four"][write.each] ?? write.each} slices each`)}
          </p>
          {waiting.length > 0 ? (
            <TvLineup people={waiting.slice(0, 5).map((x) => ({ seat: x, state: "speaking" as const }))} big={Math.min(200, Math.floor(620 / Math.min(5, waiting.length)))} className="tvw-who" />
          ) : (
            <p className="tvw-ready">{tx("人齐了，翻开！", "All in. Here it comes!")}</p>
          )}
          {waiting.length > 0 && <p className="tvw-line is-soft">{waiting.length > 5 ? tx(`还有 ${waiting.length - 5} 个人也在写`, `and ${waiting.length - 5} more are writing`) : tx("还在写", "still writing")}</p>}
        </div>
      ) : shown ? (
        <div className="tvw-side is-up" key={`res-${v.turn}-${v.result}-${v.phase === "prompt"}-${chosen ?? ""}`}>
          <p className="tvw-chip" style={{ background: color }}>
            <Bi t={label(result)} />
          </p>
          {v.phase === "prompt" && v.prompt ? (
            <div className="tvw-prompt" data-play={v.play ? wordy(tr(v.prompt)) : undefined}>
              <p className="tvw-prompt-main">{tr(v.prompt)}</p>
              <p className="tvw-prompt-sub">{other(v.prompt)}</p>
              {v.play && <p className="tvw-prompt-foot">{line()}</p>}
            </div>
          ) : (
            who && <TvLineup people={[{ seat: who, state }]} big={240} className="tvw-who" />
          )}
          {!(v.play && v.phase === "prompt") && <p className="tvw-line">{line()}</p>}
          {times && (
            <p className="tvw-times" key={hit!.who[0]}>
              {hit!.who[0] !== doer && <span>{name(hit!.who[0])}</span>}
              <span>
                {times.before} <b className="tabular">{times.n}</b> {times.after}
              </span>
            </p>
          )}
        </div>
      ) : (
        <div className={`tvw-side ${w.close ? "is-away" : ""}`} key={`spin-${v.turn}-${v.again}`}>
          {/* (once somebody has been picked, their numbers take the title's place) */}
          {(v.again || !counted) && <h1 className="tvw-head">{v.again ? <Bi t={{ zh: "再转一次", en: "Spin again" }} /> : <Bi t={{ zh: "转转盘", en: "Spin the wheel" }} />}</h1>}
          {who && <TvLineup people={[{ seat: who, state }]} big={players.length > 8 ? (counted && !v.again ? 180 : 150) : counted && v.again ? 180 : 230} className="tvw-who" />}
          <p className="tvw-line">
            {!gone
              ? tx(`${name(v.turn)} 在手机上转`, `${name(v.turn)} spins it on their phone`)
              : v.extra
                ? tx(`${first(name(v.turn))}掉线了，加转一把`, `${name(v.turn)}'s phone dropped: an extra spin`)
                : tx(`${first(name(v.turn))}掉线了，转盘替 TA 转`, `${name(v.turn)}'s phone dropped: the wheel spins for them`)}
          </p>
          {counted && !v.again && players.length < 13 && <p className="tvw-crew">{tx("被抽中几次", "Picked so far")}</p>}
          <Crew people={mates} turn={v.turn} hold={w.close} lang={lang} />
        </div>
      )}
    </TvShow>
  );
}
