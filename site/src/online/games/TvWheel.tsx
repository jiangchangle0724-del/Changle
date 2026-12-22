import { useEffect } from "react";
import { sliceLabel } from "../../data/wheel";
import { colorsFor } from "../../games/wheel/looks";
import { WheelStage } from "../../games/wheel/Stage";
import type { WheelSliceView, WheelView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, TvLineup, TvShow, useLang, useSeats, type PersonState } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { useNetWheel } from "../useNetWheel";
import "../../games/wheel.css";
import "../../styles/tv-wheel.css";

/**
 * 命运转盘 on the big screen: the same wheel as on the phones, turning with them click for click. At
 * rest it stands on the left with whose turn it is beside it; a spin takes the whole screen, right up
 * to the flapper; when it lands, the wheel moves over and what it means comes up on the right.
 */
export default function TvWheel({ v, sound }: TvViewProps<WheelView>) {
  const { tx, tr, other } = useLang();
  const { seat, name } = useSeats();
  const custom = usePenaltyText().isCustom;
  const label = (s: WheelSliceView) => sliceLabel(s, custom);
  const w = useNetWheel({ v, label: (s) => tr(label(s)), dry: custom, hand: false, sound, vol: 1 });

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

  const line = () => {
    if (!shown) return "";
    if (v.phase === "pick") return custom ? tx(`${name(v.turn)} 在挑谁受罚`, `${name(v.turn)} is choosing who takes the penalty`) : tx(`${name(v.turn)} 在挑谁喝`, `${name(v.turn)} is choosing who drinks`);
    if (v.phase === "prompt") return tx(`看 ${name(doer)} 的`, `Over to ${name(doer)}`);
    if (chosen) return tx(`命运点了 ${name(chosen)}`, `Fate picked ${name(chosen)}`);
    if (result.kind === "safe") return tx(`${name(v.turn)} 这次安全`, `${name(v.turn)} is safe this time`);
    if (result.kind === "again") return tx(`${name(v.turn)} 再来一次`, `${name(v.turn)} goes again`);
    return tx(`${name(v.turn)} 转到的`, `What ${name(v.turn)} spun`);
  };

  return (
    <TvShow game="wheel" className={`tvw is-${v.phase} ${w.close ? "is-close" : ""}`} phase={v.phase}>
      <WheelStage wheel={w.wheel} slices={w.faces} sizes={w.sizes} side={w.side} front={w.front} hand={false} zoom={0.92} className="tvw-wheel" label={tx("命运转盘", "Wheel of Fate")} />
      {shown ? (
        <div className="tvw-side is-up" key={`res-${v.turn}-${v.result}-${v.phase === "prompt"}-${chosen ?? ""}`}>
          <p className="tvw-chip" style={{ background: color }}>
            <Bi t={label(result)} />
          </p>
          {v.phase === "prompt" && v.prompt ? (
            <div className="tvw-prompt">
              <p className="tvw-prompt-main">{tr(v.prompt)}</p>
              <p className="tvw-prompt-sub">{other(v.prompt)}</p>
            </div>
          ) : (
            who && <TvLineup people={[{ seat: who, state }]} big={240} className="tvw-who" />
          )}
          <p className="tvw-line">{line()}</p>
        </div>
      ) : (
        <div className={`tvw-side ${w.close ? "is-away" : ""}`} key={`spin-${v.turn}-${v.again}`}>
          <h1 className="tvw-head">{v.again ? <Bi t={{ zh: "再转一次", en: "Spin again" }} /> : <Bi t={{ zh: "转转盘", en: "Spin the wheel" }} />}</h1>
          {who && <TvLineup people={[{ seat: who, state }]} big={240} className="tvw-who" />}
          <p className="tvw-line">{tx(`${name(v.turn)} 在手机上转`, `${name(v.turn)} spins it on their phone`)}</p>
        </div>
      )}
    </TvShow>
  );
}
