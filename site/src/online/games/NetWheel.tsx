import { ChevronDown, Shuffle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { sliceLabel, type Slice } from "../../data/wheel";
import { colorsFor } from "../../games/wheel/looks";
import { GoButton, WheelAsk, WheelCard, WheelToast } from "../../games/wheel/parts";
import { wheelName } from "../../games/wheel/presets";
import { WheelShop } from "../../games/wheel/Shop";
import { wheelSfx } from "../../games/wheel/sound";
import { useSideways, WheelStage } from "../../games/wheel/Stage";
import { WheelPulse } from "../../games/wheelUi";
import { UI } from "../../i18n";
import type { WheelSliceView, WheelView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { usePlayers } from "../players";
import { useRoom } from "../RoomContext";
import { useNetWheel } from "../useNetWheel";
import { HostButton, HostRow, SeatPicker, TurnLine, useYourTurn, Waiting } from "./common";
import "../../games/wheel.css";

/**
 * 命运转盘 at an online table: the same wheel as on one phone (games/wheel/Stage.tsx), turning on every
 * phone at once. Whoever's turn it is flings it; the cards, the names and what comes next stand over
 * its foot, and each turn hands over to the next by itself.
 */
export function NetWheel({ v, onLeave }: { v: WheelView; onLeave: () => void }) {
  const { me, isHost, g, nameOf, room } = useRoom();
  const { ui, tr, lang, sound, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  // a built-in drinking slice reads as the table's own penalty, when the host set one
  const label = (s: WheelSliceView) => tr(sliceLabel(s, custom));
  const players = usePlayers();
  const mine = v.turn === me;
  const canAct = mine || isHost;
  const mySpin = v.phase === "spin" && mine;
  const [editing, setEditing] = useState(false);
  const loud = (room?.screens ?? 0) > 0 ? 0.3 : 0.55;
  const w = useNetWheel({ v, label, dry: custom, hand: mySpin, sound, vol: mine ? 1 : loud });
  useYourTurn(mySpin);

  const result = v.result !== null ? v.slices[v.result] : null;
  const colors = colorsFor(v.slices.length);
  const tint = v.result !== null ? colors[v.result] : colors[0];
  /** what it stopped on is up, and the table has moved on to what that means */
  const shown = !w.moving && v.phase !== "spin" && v.phase !== "spinning" && v.phase !== "fate";
  const chosen = w.names && w.landed !== null ? w.names.list[w.landed] : null;
  const doer = v.doer ?? v.turn;
  const cards = v.slices.some((x) => x.kind === "truth" || x.kind === "dare");
  const others = players.filter((p) => p.id !== v.turn);

  const over = shown && (v.phase === "prompt" || v.phase === "pick");
  const sideways = useSideways();
  const beside = sideways && (over || (shown && canAct));
  useEffect(() => w.wheel.makeRoom(beside), [w.wheel, beside]);

  const rules = (
    <p>
      {zh
        ? "轮到谁谁转：用手指甩转盘，或者点按钮（按住能蓄力）。转盘在每部手机上一起转，指针停在哪一格就照那一格做，然后自动轮到下一个。主人点转盘下面的名字，可以换一套转盘、自己写每一格，也可以让转盘再转一次，点名谁来做。"
        : "Whoever's turn it is spins: fling the wheel, or tap the button (hold it to wind up). It turns on every phone at once. Do what the slice under the pointer says; then it's the next person's turn. The host can tap the wheel's name under it to swap wheels, write the slices, or have a second spin pick who does it."}
    </p>
  );

  return (
    <NetFrame title={UI.gameWheel} rules={rules} onLeave={onLeave} className="net-wheel">
      <TurnLine pid={v.turn} />
      <WheelPulse color={tint} on={shown && v.phase === "result" && result?.id === "all" && !w.still} />
      <WheelStage
        wheel={w.wheel}
        slices={w.faces}
        sizes={w.sizes}
        side={w.side}
        front={w.front}
        hand={mySpin && !w.moving && !editing}
        className={w.close ? "is-close" : ""}
        label={zh ? `转盘，${v.slices.length} 格：${v.slices.map(label).join("、")}` : `A wheel of ${v.slices.length}: ${v.slices.map(label).join(", ")}`}
        onPoke={() => {
          if (w.moving) return;
          w.wheel.poke(performance.now());
          if (sound) wheelSfx.poke();
        }}
      >
        <p className={`wheel-result ${w.still ? "" : "ui-visually-hidden"}`} style={{ color: chosen ? w.faces[w.landed!]?.color : tint }} role="status">
          {w.moving || !w.close ? "" : chosen ? nameOf(chosen) : result ? label(result) : ""}
        </p>
        <AnimatePresence>{w.nudged && mySpin && !w.moving && <WheelToast key="nudge">{zh ? "再用力一点" : "Harder than that"}</WheelToast>}</AnimatePresence>
      </WheelStage>

      <div className={`wheel-pick ${w.close ? "is-away" : ""}`}>
        <button type="button" className="wheel-pick-name" disabled={!isHost || w.close} onClick={() => setEditing(true)}>
          <span>{tr(wheelName(v.slices as Slice[]))}</span>
          {v.heat === 2 && cards && <span className="wheel-heat-mark">{ui("spicy")}</span>}
          {isHost && <ChevronDown size={18} aria-hidden="true" />}
        </button>
      </div>

      <div className={`wheel-foot ${w.moving || (w.close && !shown) || over ? "is-away" : ""}`}>
        {v.phase === "result" ? (
          canAct ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
              {ui("next")}
            </button>
          ) : null
        ) : mine ? (
          <GoButton wheel={w.wheel} sound={sound} disabled={!mySpin || w.moving} onGo={(speed) => w.wheel.fling(speed, performance.now())}>
            <span className="wheel-go-say">{v.again ? (zh ? "再转一次！" : "Spin again!") : zh ? "轮到你，转！" : "Your turn: spin!"}</span>
          </GoButton>
        ) : (
          <Waiting>{zh ? `等 ${nameOf(v.turn)} 转` : `Waiting for ${nameOf(v.turn)} to spin`}</Waiting>
        )}
      </div>

      <AnimatePresence>
        {shown && v.phase === "prompt" && v.prompt ? (
          <WheelCard
            key="card"
            kind={v.promptKind ?? "truth"}
            who={nameOf(doer)}
            title={result ? label(result) : ""}
            text={v.prompt}
            color={tint}
            deal={v.prompt.zh}
            foot={
              doer === me || canAct ? (
                <div className="wheel-card-ways">
                  {doer === me && (
                    <button type="button" className="btn btn-penalty btn-lg" onClick={() => g("pass")}>
                      {ui("pass")}
                    </button>
                  )}
                  <button type="button" className="btn btn-jade btn-lg" onClick={() => g("done")}>
                    {zh ? "做完了" : "Done"}
                  </button>
                </div>
              ) : (
                <p className="wheel-card-no">{zh ? `看 ${nameOf(doer)} 的` : `Over to ${nameOf(doer)}`}</p>
              )
            }
          />
        ) : shown && v.phase === "pick" ? (
          <WheelAsk key="ask" title={mine ? (custom ? (zh ? "你说罚谁？" : "Who takes the penalty?") : zh ? "你说谁喝？" : "Who drinks?") : custom ? (zh ? `${nameOf(v.turn)} 在挑谁受罚` : `${nameOf(v.turn)} is choosing who takes the penalty`) : zh ? `${nameOf(v.turn)} 在挑谁喝` : `${nameOf(v.turn)} is choosing who drinks`} color={tint}>
            {canAct && (
              <>
                <SeatPicker only={others.map((p) => p.id)} onPick={(pid) => g("pick", { target: pid })} />
                {others.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-lg wheel-fate" onClick={() => g("fate")}>
                    <Shuffle size={18} aria-hidden="true" /> {zh ? "让命运来挑" : "Let fate pick"}
                  </button>
                )}
              </>
            )}
          </WheelAsk>
        ) : null}
      </AnimatePresence>

      <HostRow>
        {v.phase !== "spinning" && v.phase !== "fate" && !w.moving && !mine && (
          <motion.span initial={false}>
            <HostButton onClick={() => g("skip", { at: `${v.phase}:${v.turn}` })}>{ui("skip")}</HostButton>
          </motion.span>
        )}
      </HostRow>

      {isHost && (
        <WheelShop
          open={editing}
          onClose={() => setEditing(false)}
          slices={v.slices as Slice[]}
          onUse={(list) => g("slices", { slices: list })}
          heat={v.heat}
          onHeat={(heat) => g("heat", { heat: family ? 1 : heat })}
          doer={v.who}
          onDoer={(who) => g("who", { who })}
        />
      )}
    </NetFrame>
  );
}
