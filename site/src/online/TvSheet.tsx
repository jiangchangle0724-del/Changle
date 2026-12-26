import { ExternalLink, MonitorSmartphone, Plus, ScanLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Sheet } from "../components/Sheet";
import { haptic, sfx } from "../lib/sfx";
import { Tick } from "../lib/tick";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { CodeBoxes } from "./CodeBoxes";
import { showOn } from "./config";
import { useBeTv } from "./beTv";
import { howToMirror } from "./mirror";
import { useRoom } from "./RoomContext";
import { readScan } from "./scan";
import { Sitter } from "./table/Sitter";
import { TvSet } from "./table/TvSet";
import { Viewfinder } from "./Viewfinder";

type Say = { zh: string; en: string };
const LOOKING: Say = { zh: "把电视上的二维码放进框里", en: "Fit the TV's QR code in the frame" };
const FOREIGN: Say = { zh: "这不是电视上的那个码", en: "That isn't the code on the TV" };
const OWN: Say = { zh: "这是你们自己这桌的码，要电视上的那个", en: "That's this table's own code. You want the one on the TV" };
const TAKEN: Say = { zh: "有人已经坐到那块屏幕前了。在电视上刷新一下，再来一次", en: "Someone has already sat down at that screen. Reload it on the TV, then try again" };
const NONE: Say = { zh: "没有电视在显示这个桌号，看看有没有输错", en: "No TV is showing that code. Is it typed right?" };
const LOST: Say = { zh: "没搬成，网络不太好。再试一次", en: "That didn't go through. Try again" };
const STUCK: Say = { zh: "电视没跟上。刷新一下电视，再来一次", en: "The TV didn't follow. Reload it, then try again" };

/** The TV has this long to come over to the table before the phone says it hasn't. */
const COMES_MS = 9000;
/** how long the sheet stays, once everyone is on the TV */
const DONE_MS = 2600;

/** The table on a TV's or a computer's own browser: open the site on it, point this phone at it, and the whole table moves onto it. */
function OnTheTv({ open, onDone }: { open: boolean; onDone: () => void }) {
  const { room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [step, setStep] = useState<"idle" | "scan" | "type" | "moving" | "done">("idle");
  const [why, setWhy] = useState<Say | null>(null);
  const [more, setMore] = useState(false);
  const code = room?.code ?? "";
  const screens = room?.screens ?? 0;
  const before = useRef(0);
  const box = useRef<HTMLElement>(null);
  const now = useRef(screens);
  now.current = screens;

  useEffect(() => {
    if (open) return;
    // (as it goes, it stays as it was)
    const id = window.setTimeout(() => (setStep("idle"), setWhy(null), setMore(false)), 300);
    return () => window.clearTimeout(id);
  }, [open]);

  const put = useCallback(
    async (screen: string): Promise<true | Say> => {
      if (screen === code) return OWN;
      before.current = now.current;
      const how = await showOn(screen, code);
      if (how !== "ok") return how === "taken" ? TAKEN : how === "none" ? NONE : LOST;
      setWhy(null);
      setStep("moving");
      return true;
    },
    [code],
  );
  const read = useCallback(
    (text: string) => {
      const what = readScan(text, window.location.origin);
      return what?.kind === "table" ? put(what.code) : FOREIGN;
    },
    [put],
  );
  // (on a small phone the button may have been scrolled to: the camera's picture has to be seen whole)
  useEffect(() => {
    if (step === "scan" || step === "done") box.current?.scrollIntoView({ block: "start" });
  }, [step]);
  useEffect(() => {
    if (step !== "moving") return;
    if (screens > before.current) return setStep("done");
    const id = window.setTimeout(() => (setWhy(STUCK), setStep("idle")), COMES_MS);
    return () => window.clearTimeout(id);
  }, [step, screens]);
  useEffect(() => {
    if (step !== "done") return;
    haptic([10, 40, 18]);
    sfx.sit(room?.seats.length ?? 2);
    const id = window.setTimeout(onDone, DONE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // (an iPhone brings its keyboard only for a field that is there while the tap is still going on)
  const type = () => {
    flushSync(() => (setWhy(null), setStep("type")));
    document.getElementById("cast-code")?.focus();
  };

  if (!room) return null;
  const there = step === "done" || (step === "idle" && screens > 0 && !more);
  // (a computer at the table can simply be the screen)
  const computer = window.matchMedia("(min-width: 900px) and (hover: hover)").matches;
  const site = `${window.location.host.replace(/^www\./, "")}/tv`;
  return (
    <section className="cast-tv" ref={box}>
      <TvSet seats={room.seats} host={room.host} on={there} small={step === "type"}>
        {step === "scan" && open ? <Viewfinder looking={LOOKING} onText={read} /> : undefined}
      </TvSet>
      {there ? (
        <>
          <h3>{step === "done" ? (zh ? "上电视了" : "It's on the TV") : zh ? "电视正在显示这桌" : "A TV is showing this table"}</h3>
          <p>{zh ? "大家看大屏，手机当遥控器" : "Eyes on the big screen, phones in hand"}</p>
          {step === "idle" && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMore(true)}>
              <Plus size={16} aria-hidden="true" />
              {zh ? "再加一块屏幕" : "Add another screen"}
            </button>
          )}
        </>
      ) : step === "scan" || step === "moving" ? (
        <button type="button" className="link-btn" disabled={step === "moving"} onClick={type}>
          {step === "moving" ? (zh ? "正在搬上去" : "Moving everyone over") : zh ? "扫不了？输入电视上的桌号" : "Can't scan? Type the code on the TV"}
        </button>
      ) : (
        <>
          <p>{zh ? "用电视或电脑的浏览器打开" : "Open this on the TV or a computer"}</p>
          <strong>{site}</strong>
          {step === "type" ? (
            <div className="cast-code">
              <label htmlFor="cast-code">{zh ? "再输入它上面的桌号" : "Then type the code it shows"}</label>
              <CodeBoxes id="cast-code" label={zh ? "电视上的四位桌号" : "The four-letter code on the TV"} onCode={(c) => void put(c).then((said) => said !== true && setWhy(said))} />
            </div>
          ) : computer ? (
            <div className="cast-do">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => window.open(`${window.location.origin}/tv/${room.code}`, "_blank")}>
                <ExternalLink size={20} aria-hidden="true" />
                {zh ? "就在这台电脑打开" : "Open it on this computer"}
              </button>
              <button type="button" className="link-btn" onClick={type}>
                {zh ? "用电视？输入它上面的桌号" : "On a TV? Type the code it shows"}
              </button>
            </div>
          ) : (
            <div className="cast-do">
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => (setWhy(null), setStep("scan"))}>
                <ScanLine size={22} aria-hidden="true" />
                {zh ? "扫它上面的码，整桌搬过去" : "Scan it, bring everyone over"}
                <Tick />
              </button>
              <button type="button" className="link-btn" onClick={type}>
                {zh ? "扫不了？输入桌号" : "Can't scan? Type its code"}
              </button>
            </div>
          )}
          {why && (
            <p className="cast-why" role="status">
              {why[lang]}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * 投到电视: the table's own big screen in a TV's or a computer's browser, or a phone that shows the big
 * screen's view to be mirrored. The host picks whose phone (Steve 2026-11-18); anyone can pick their own.
 */
export function TvSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { room, me, isHost, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const beTv = useBeTv();
  if (!room) return null;
  const mine = room.seats.find((s) => s.id === me);
  const phones = isHost ? room.seats : mine ? [mine] : [];
  const pick = (s: SeatView) => {
    sfx.tap();
    haptic(10);
    // (the DJ booth's big screen is its speaker, a page of its own: this phone goes straight there)
    if (s.id === me && !s.watch && room.game?.id === "dj") return beTv();
    act(s.id === me ? { a: "watch", on: !s.watch } : { a: "watch", pid: s.id, on: !s.watch });
  };
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "投到电视" : "On the TV"}>
      <div className="cast">
        <OnTheTv open={open} onDone={onClose} />

        <section className={`cast-way ${room.seats.some((s) => s.watch) ? "is-on" : ""}`}>
          <MonitorSmartphone aria-hidden="true" />
          <div>
            <h3>{zh ? "电视不能上网？拿一台手机或平板投上去" : "No browser on the TV? Put a phone or tablet on it"}</h3>
            <p>
              {isHost && room.seats.length > 1
                ? zh
                  ? "AirPlay 或 HDMI 线都行。点谁，谁的屏幕就当电视，不参加游戏"
                  : "By AirPlay, casting or HDMI. Tap whose: that screen is the TV, and sits the games out"
                : zh
                  ? "AirPlay 或 HDMI 线都行。点一下，你的屏幕就当电视，不参加游戏"
                  : "By AirPlay, casting or HDMI. Tap it, and your screen is the TV and sits the games out"}
            </p>
            <ul className="cast-phones">
              {phones.map((s) => (
                <li key={s.id}>
                  <button type="button" className="ts-person cast-phone" aria-pressed={!!s.watch} onClick={() => pick(s)}>
                    <Sitter seat={s} crown={s.id === room.host} mood={s.on ? "idle" : "sleep"} />
                    <b>{s.id === me ? (zh ? "我的手机" : "My phone") : s.name}</b>
                    <small>{s.watch ? (zh ? "投屏中" : "On the TV") : s.id === room.host ? (zh ? "主人，不建议" : "Host, better not") : ""}</small>
                  </button>
                </li>
              ))}
            </ul>
            {mine?.watch && (
              <p className="cast-how">{howToMirror(zh)}</p>
            )}
          </div>
        </section>
      </div>
    </Sheet>
  );
}
