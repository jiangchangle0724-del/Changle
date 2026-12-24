import { useEffect, useMemo, useState } from "react";
import { TopBar } from "../components/TopBar";
import { haptic, sfx } from "../lib/sfx";
import { Tick } from "../lib/tick";
import { navigate } from "../router";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { HallButton } from "../ui/HallButton";
import { LangSwitch } from "../ui/LangSwitch";
import { fetchInfo, isCode, lastRoom, showOn, type RoomInfo } from "./config";
import { seatedLine } from "./table/BackToTable";
import { TablePage } from "./table/TablePage";
import { TvSet } from "./table/TvSet";
import "./sit.css";
import "./table/sheets.css";

/** On a slow line nobody is kept at the door for this question: after so long they just sit down, as ever. */
const PATIENCE_MS = 2500;
/** everyone gets to jump onto the TV before this phone goes back to the table */
const JUMP_MS = 1500;

/** Whether this phone, on its way to `code`, comes from another table: that one may want to go up on this screen. */
export const fromAnotherTable = (code: string) => {
  const last = lastRoom();
  return isCode(last) && last !== code;
};

/**
 * Someone who is at a table scans a big screen's code. Before, that sat them down at the screen's own empty
 * table, away from their friends. If nobody is at the screen and theirs is still going, it asks: bring
 * everyone over? Anything else, and `onSit`: they sit down here as anyone would.
 */
export function ScreenDoor({ code, onBack, onSit }: { code: string; onBack: () => void; onSit: () => void }) {
  const { lang, setLang } = useStore();
  const zh = lang === "zh";
  const [mine, setMine] = useState<{ code: string; info: RoomInfo } | null>(null);
  const [step, setStep] = useState<"ask" | "going" | "there" | "lost">("ask");
  useEffect(() => {
    const last = lastRoom();
    if (!isCode(last)) return onSit();
    const ctl = new AbortController();
    const late = window.setTimeout(() => ctl.abort(), PATIENCE_MS);
    let gone = false;
    Promise.all([fetchInfo(code, ctl.signal), fetchInfo(last, ctl.signal)]).then(
      ([here, there]) => {
        window.clearTimeout(late);
        if (gone) return;
        if (here.exists && !!here.screens && !here.online && there.exists && there.online > 0) setMine({ code: last, info: there });
        else onSit();
      },
      () => !gone && onSit(),
    );
    return () => {
      gone = true;
      window.clearTimeout(late);
      ctl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  const seats = useMemo<SeatView[]>(() => (mine?.info.table ?? []).map((s, i) => ({ id: `s${i}`, name: "", on: s.on, c: s.c, ...(s.h ? { h: s.h } : {}) })), [mine]);
  const host = `s${(mine?.info.table ?? []).findIndex((s) => s.host)}`;

  // (the same picture and words as the line being put through, which is what comes next for most)
  if (!mine) return <TablePage code={code} onBack={onBack} waiting title={zh ? "正在入座" : "Sitting down"} line=" " />;
  const bring = async () => {
    setStep("going");
    const how = await showOn(code, mine.code);
    // (somebody sat down at the screen meanwhile: then it's a table like any other)
    if (how === "taken") return onSit();
    if (how !== "ok") return setStep("lost");
    setStep("there");
    haptic([10, 40, 18]);
    sfx.sit(seats.length || 2);
    window.setTimeout(() => navigate(`/t/${mine.code}`, true), JUMP_MS);
  };
  const busy = step === "going" || step === "there";
  return (
    <div className="screen net-screen lobby-screen door screen-door">
      <TopBar lead={<HallButton lang={lang} onClick={onBack} />} right={<LangSwitch lang={lang} onSwitch={() => setLang(zh ? "en" : "zh")} />} />
      <div className="lobby">
        <div className="lobby-scene screen-door-set">
          <div className="lobby-light" aria-hidden="true" />
          <TvSet seats={seats} host={host} on={step === "there"} />
        </div>
        <div className="pick lobby-pick">
          <h1 className="pick-name">{step === "there" ? (zh ? "上电视了" : "It's on the TV") : zh ? "把整桌搬上来？" : "Bring everyone over?"}</h1>
          <p className="pick-line">{zh ? `你们的 ${mine.code} 桌，${seatedLine(mine.info, lang)}` : `Your table ${mine.code}: ${seatedLine(mine.info, lang)}`}</p>
        </div>
        <div className="door-body">
          <div className="join-card">
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={() => void bring()}>
              {step === "lost" ? (zh ? "再试一次" : "Try again") : zh ? "搬到这块屏幕" : "Put it on this screen"}
              <Tick />
            </button>
            <button type="button" className="link-btn" disabled={busy} onClick={onSit}>
              {zh ? "不搬，在这里另开一桌" : "No, start another table here"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
