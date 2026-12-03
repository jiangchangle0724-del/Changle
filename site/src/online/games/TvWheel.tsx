import { useRef } from "react";
import { sliceLabel } from "../../data/wheel";
import { WHEEL_COLORS, WheelDisc } from "../../games/wheelUi";
import type { WheelSliceView, WheelView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, TvLineup, TvShow, useLang, useSeats, type PersonState } from "../../tv/show";
import { useScreenSpin } from "../../tv/spin";
import type { TvViewProps } from "../../tv/views";
import { useReached } from "../RoomContext";
import "../../styles/tv-wheel.css";

/**
 * 命运转盘 on the big screen: the wheel, large, turning when the phone whose turn it is spins it
 * and stopping where every phone's wheel stops; beside it whose turn it is and what the slice
 * says. A truth or a dare it lands on is on every phone at once, so it's up here too.
 */
export default function TvWheel({ v, sound }: TvViewProps<WheelView>) {
  const { tx, tr, other } = useLang();
  const { seat, name } = useSeats();
  const custom = usePenaltyText().isCustom;
  const label = (s: WheelSliceView) => sliceLabel(s, custom);
  const count = v.slices.length;

  const last = useRef(0);
  if (v.result !== null) last.current = v.result;
  const rest = Math.min(last.current, count - 1);
  const table = useScreenSpin({ scope: "wheel", count, rest, sound, friction: 1.2, tick: 0.7 });
  const landed = useReached(v.revealAt) && !table.spinning;

  const result = v.result !== null ? v.slices[v.result] : null;
  const shown = v.phase !== "spin" && v.phase !== "spinning" && landed && result;
  const color = v.result !== null ? WHEEL_COLORS[v.result % WHEEL_COLORS.length] : undefined;
  const who = seat(v.turn);
  const state: PersonState = !shown ? "speaking" : result.kind === "safe" ? "win" : result.kind === "again" ? "speaking" : "spot";

  let side;
  if (!shown)
    side = (
      <div className="tvw-side" key={`spin-${v.turn}`}>
        <h1 className="tvw-head">{v.phase === "spin" ? <Bi t={{ zh: "转转盘", en: "Spin the wheel" }} /> : <Bi t={{ zh: "转呀转……", en: "Round and round…" }} />}</h1>
        {who && <TvLineup people={[{ seat: who, state }]} big={240} className="tvw-who" />}
        <p className="tvw-line">{v.phase === "spin" ? tx(`${name(v.turn)} 在手机上转`, `${name(v.turn)} spins it on their phone`) : tx("指针停在哪一格，就是哪一格", "Wherever the pointer stops, that's it")}</p>
      </div>
    );
  else
    side = (
      <div className="tvw-side" key={`res-${v.turn}-${v.result}-${v.phase}`}>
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
        <p className="tvw-line">
          {v.phase === "pick"
            ? custom
              ? tx(`${name(v.turn)} 在挑谁受罚`, `${name(v.turn)} is choosing who takes the penalty`)
              : tx(`${name(v.turn)} 在挑谁喝`, `${name(v.turn)} is choosing who drinks`)
            : v.phase === "prompt"
              ? tx(`看 ${name(v.turn)} 做`, `Over to ${name(v.turn)}`)
              : result.kind === "safe"
                ? tx(`${name(v.turn)} 这次安全`, `${name(v.turn)} is safe this time`)
                : tx(`${name(v.turn)} 转到的`, `What ${name(v.turn)} spun`)}
        </p>
      </div>
    );

  return (
    <TvShow game="wheel" className={`tvw is-${v.phase}`} phase={v.phase}>
      <div className={`tvw-wheel ${shown ? "is-landed" : ""}`} aria-hidden="true">
        {/* the same disc the phones draw (pegs, the flapper, the chase, the landed slice lit), only bigger and not for the hand */}
        <WheelDisc slices={v.slices} labelOf={(x) => tr(label(x))} rotation={table.rotation} step={table.step} rest={table.frontIndex} hit={shown && v.result !== null ? v.result : null} grab={false} spinning={v.phase === "spinning" || table.spinning} sliceClass="tvw-slice" />
      </div>
      {side}
    </TvShow>
  );
}
