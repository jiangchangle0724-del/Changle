import { Pencil } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DareTimer } from "../../components/DareTimer";
import { durationOf } from "../../lib/duration";
import { sliceLabel } from "../../data/wheel";
import { FateButton, fatePick, HeatMark, liftWhenShown, SliceEditor, WHEEL_COLORS, WheelDisc, WheelPulse } from "../../games/wheelUi";
import { UI } from "../../i18n";
import type { WheelSliceView, WheelView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { usePlayers } from "../players";
import { useReached, useRoom } from "../RoomContext";
import { useNetSpin } from "../useNetSpin";
import { HostButton, HostRow, SeatPicker, TurnLine, useYourTurn, Waiting } from "./common";

export function NetWheel({ v, onLeave }: { v: WheelView; onLeave: () => void }) {
  const { me, isHost, g, nameOf } = useRoom();
  const { ui, tr, lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const still = useReducedMotion() ?? false;
  // a built-in drinking slice reads as the table's own penalty, when the host set one
  const label = (s: WheelSliceView) => tr(sliceLabel(s, custom));
  const mine = v.turn === me;
  const canAct = mine || isHost;
  const count = v.slices.length;
  const players = usePlayers();

  const last = useRef(0);
  if (v.result !== null) last.current = v.result;
  const rest = Math.min(last.current, count - 1);

  const mySpin = v.phase === "spin" && mine;
  const { table, weak } = useNetSpin({ scope: "wheel", count, canSpin: mySpin, rest, friction: 1.2, tick: 0.7, still });
  const landed = useReached(v.revealAt) && !table.spinning;
  useYourTurn(mySpin);

  const [nudged, setNudged] = useState(false);
  useEffect(() => {
    if (!weak) return;
    setNudged(true);
    const id = window.setTimeout(() => setNudged(false), 1800);
    return () => window.clearTimeout(id);
  }, [weak]);

  const [editing, setEditing] = useState(false);
  const result = v.result !== null ? v.slices[v.result] : null;
  const showResult = v.phase !== "spin" && v.phase !== "spinning" && landed;
  /** the landed slice's colour, for the result line, the card's edge and the screen's breath */
  const tint = showResult && v.result !== null ? WHEEL_COLORS[v.result % WHEEL_COLORS.length] : undefined;

  // on a short screen the card, or the names, come out under the wheel and off the bottom edge
  const under = useRef<HTMLDivElement>(null);
  const lift = liftWhenShown(() => under.current, !still);

  /** 指定一人喝: everyone but the spinner */
  const targets = players.filter((p) => p.id !== v.turn);

  const rules = (
    <p>
      {lang === "zh"
        ? "轮到谁谁转，转盘在每部手机上一起转，停在指针上的那一格就是惩罚。主人可以换一套现成的转盘（经典、清醒局、猛局）、改每一格的字，或者把真心话大冒险调辣一点。"
        : "Whoever's turn it is spins; the wheel turns on every phone at once. The slice that stops at the pointer is the penalty. The host can swap in a ready-made wheel (Classic, Sober, Heavy), rewrite any slice, or turn the truth and dare cards spicy."}
    </p>
  );

  return (
    <NetFrame title={UI.gameWheel} rules={rules} onLeave={onLeave}>
      <TurnLine pid={v.turn} extra={v.slices.some((x) => x.kind === "truth" || x.kind === "dare") ? <HeatMark heat={v.heat} lang={lang} /> : undefined} />

      <WheelPulse color={tint ?? ""} on={showResult && result?.id === "all" && !still} />
      <WheelDisc
        slices={v.slices}
        labelOf={label}
        rotation={table.rotation}
        step={table.step}
        handlers={table.handlers}
        rest={table.frontIndex}
        hit={showResult && v.result !== null ? v.result : null}
        grab={mySpin && !table.spinning}
        spinning={v.phase === "spinning" || table.spinning}
      />

      <AnimatePresence mode="wait">
        {showResult && v.phase === "prompt" && v.prompt ? (
          <motion.div ref={under} key="prompt" className="porcelain rule-card wheel-card" style={{ "--slice": tint } as CSSProperties} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onAnimationComplete={lift}>
            <p className="hint-ink">{result ? label(result) : ""}</p>
            <p className="prompt-text">{tr(v.prompt)}</p>
            <p className="hint-ink prompt-other">{lang === "zh" ? v.prompt.en : v.prompt.zh}</p>
            {durationOf(v.prompt) !== null && <DareTimer seconds={durationOf(v.prompt)!} lang={lang} resetKey={v.prompt.zh} />}
            {canAct ? (
              <div className="row" style={{ gap: 10, marginTop: 12 }}>
                {mine && (
                  <button type="button" className="btn btn-penalty btn-block" onClick={() => g("pass")}>
                    {ui("pass")}
                  </button>
                )}
                <button type="button" className="btn btn-jade btn-block" onClick={() => g("done")}>
                  {lang === "zh" ? "做完了" : "Done"}
                </button>
              </div>
            ) : (
              <p className="hint-ink" style={{ marginTop: 10 }}>
                {lang === "zh" ? `看 ${nameOf(v.turn)} 做` : `Over to ${nameOf(v.turn)}`}
              </p>
            )}
          </motion.div>
        ) : showResult && v.phase === "pick" ? (
          <motion.div ref={under} key="pick" className="stack" style={{ gap: 10 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onAnimationComplete={lift}>
            <p className={`wheel-result is-tinted ${lang === "zh" ? "zh-display" : "en-display"}`} style={{ "--slice": tint } as CSSProperties} role="status">
              {result ? label(result) : ""}
            </p>
            {canAct ? (
              <>
                <p className="hint" style={{ textAlign: "center" }}>
                  {ui("chooseTarget")}
                </p>
                <SeatPicker exclude={[v.turn]} onPick={(pid) => g("pick", { target: pid })} />
                {targets.length > 1 && (
                  <FateButton
                    lang={lang}
                    onPick={() => {
                      const p = fatePick(targets);
                      if (p) g("pick", { target: p.id });
                    }}
                  />
                )}
              </>
            ) : (
              <Waiting>
                {custom
                  ? lang === "zh"
                    ? `${nameOf(v.turn)} 在挑谁受罚`
                    : `${nameOf(v.turn)} is choosing who takes the penalty`
                  : lang === "zh"
                    ? `${nameOf(v.turn)} 在挑谁喝`
                    : `${nameOf(v.turn)} is choosing who drinks`}
              </Waiting>
            )}
          </motion.div>
        ) : showResult && v.phase === "result" ? (
          <motion.div
            key={`result-${v.result}`}
            className="stack"
            style={{ gap: 10, alignItems: "center" }}
            initial={{ opacity: 0, y: 10, scale: still ? 1 : 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={still ? { duration: 0.2 } : { type: "spring", stiffness: 420, damping: 26 }}
          >
            <p className={`wheel-result is-tinted ${lang === "zh" ? "zh-display" : "en-display"}`} style={{ "--slice": tint } as CSSProperties} role="status">
              {result ? label(result) : ""}
            </p>
            {canAct ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
                {ui("next")}
              </button>
            ) : (
              <Waiting>{ui("waitingFor", { name: nameOf(v.turn) })}</Waiting>
            )}
          </motion.div>
        ) : (
          <motion.div key="spin" className="stack" style={{ gap: 6 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {mySpin ? (
              <>
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => table.flick()} disabled={table.spinning}>
                  {table.spinning ? ui("spinning") : ui("spin")}
                </button>
                {nudged && (
                  <p className="hint" style={{ textAlign: "center" }} role="status">
                    {lang === "zh" ? "再用力一点" : "Harder than that"}
                  </p>
                )}
              </>
            ) : v.phase === "spin" ? (
              <Waiting>{lang === "zh" ? `等 ${nameOf(v.turn)} 转` : `Waiting for ${nameOf(v.turn)} to spin`}</Waiting>
            ) : (
              <Waiting>{ui("spinning")}</Waiting>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <HostRow>
        {v.phase !== "spinning" && !mine && <HostButton onClick={() => g("skip", { at: `${v.phase}:${v.turn}` })}>{ui("skip")}</HostButton>}
        {(v.phase === "spin" || v.phase === "result") && (
          <HostButton onClick={() => setEditing(true)}>
            <Pencil size={14} />
            {lang === "zh" ? "改转盘" : "Edit the wheel"}
          </HostButton>
        )}
      </HostRow>

      {isHost && (
        <SliceEditor
          open={editing}
          onClose={() => setEditing(false)}
          slices={v.slices}
          heat={v.heat}
          onSave={(list, heat) => {
            if (heat !== v.heat) g("heat", { heat });
            // (only a changed wheel goes to the table: saving an untouched one mid-result would wipe the result)
            if (JSON.stringify(list) !== JSON.stringify(v.slices)) g("slices", { slices: list });
          }}
          onReset={() => g("reset")}
          toSlice={(s) => ({ id: s.id, kind: s.kind, label: { ...s.label } })}
          newSlice={() => ({ id: `c${Date.now() % 100000}`, kind: "custom", label: { zh: "新惩罚", en: "New penalty" } })}
        />
      )}
    </NetFrame>
  );
}
