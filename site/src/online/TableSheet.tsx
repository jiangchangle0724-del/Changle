import { ChevronDown, LogOut, Music, Tv, UserPlus, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { seatColor } from "../account/Avatar";
import { Sheet } from "../components/Sheet";
import type { T } from "../i18n";
import { setSoundEnabled } from "../lib/sound";
import { MAX_SEATS, type SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { LangSwitch } from "../ui/LangSwitch";
import { Switch } from "../ui/Switch";
import { useRoom } from "./RoomContext";
import { Guest } from "./table/Guest";
import "./table/sheets.css";

/** Penalties a table can take instead of drinking, ready to tap (24 characters at most, as the server keeps them). */
const PENALTIES: T[] = [
  { zh: "十个深蹲", en: "10 squats" },
  { zh: "学一声猫叫", en: "Meow like a cat" },
  { zh: "夸右边的人", en: "Praise your neighbour" },
  { zh: "讲个冷笑话", en: "Tell a bad joke" },
];

/**
 * Everything about the table that is not the game: who is seated (tap someone for more), what a
 * penalty is here, this phone's sound and language, the TV, and the way out.
 */
export function TableSheet({ open, onClose, onInvite, onLeave, onPerson, onDress }: { open: boolean; onClose: () => void; onInvite: () => void; onLeave: () => void; onPerson: (s: SeatView) => void; onDress: () => void }) {
  const { room, me, isHost, act } = useRoom();
  const { ui, sound, setSound, music, setMusic, lang, setLang } = useStore();
  const zh = lang === "zh";
  if (!room) return null;
  return (
    <Sheet open={open} onClose={onClose} title={`${ui("thisTable")} ${room.code}`}>
      <div className="ts">
        <ul className="ts-people" aria-label={ui("players")}>
          {room.seats.map((s) => {
            const mine = s.id === me;
            const tag = s.id === room.host ? ui("host") : !s.on ? ui("away") : s.watch ? (zh ? "投屏" : "TV") : mine ? ui("you") : "";
            return (
              <li key={s.id}>
                <button type="button" className="ts-person" onClick={() => (mine ? onDress() : onPerson(s))}>
                  <Guest c={seatColor(s)} hat={s.h} crown={s.id === room.host} mood={s.on ? "idle" : "sleep"} />
                  <b>{s.name}</b>
                  <small>{tag}</small>
                </button>
              </li>
            );
          })}
          {room.seats.length < MAX_SEATS && (
            <li>
              <button
                type="button"
                className="ts-person ts-add"
                onClick={() => {
                  onClose();
                  onInvite();
                }}
              >
                <i>
                  <UserPlus aria-hidden="true" />
                </i>
                <b>{ui("invite")}</b>
              </button>
            </li>
          )}
        </ul>

        <Penalty open={open} />

        <div className="ts-row">
          <button
            type="button"
            className="ts-toggle"
            aria-pressed={sound}
            onClick={() => {
              setSound(!sound);
              setSoundEnabled(!sound);
            }}
          >
            {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            {ui("sound")}
          </button>
          <button type="button" className="ts-toggle" aria-pressed={music && sound} disabled={!sound} onClick={() => setMusic(!music)}>
            <Music aria-hidden="true" />
            {ui("music")}
          </button>
          <span className="ts-lang">
            <LangSwitch lang={lang} onSwitch={() => setLang(zh ? "en" : "zh")} />
          </span>
        </div>

        <OnTv />

        <div className="ts-out">
          {isHost && room.game && (
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => {
                act({ a: "end" });
                onClose();
              }}
            >
              {ui("endGame")}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => {
              onClose();
              onLeave();
            }}
          >
            <LogOut size={16} />
            {ui("leaveTable")}
          </button>
        </div>
        <p className="hint ts-foot">
          {ui("adultsOnly")} · {ui("responsible")}
        </p>
      </div>
    </Sheet>
  );
}

/** What losing costs at this table: the host taps one (or writes one); everyone's phone then uses it. */
function Penalty({ open }: { open: boolean }) {
  const { room, isHost, act } = useRoom();
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const now = (room?.penalty ?? "").trim();
  const ready = PENALTIES.some((p) => p.zh === now || p.en === now);
  const [own, setOwn] = useState(false);
  const [text, setText] = useState("");
  useEffect(() => {
    if (!open) return;
    setOwn(!!now && !ready);
    setText(ready ? "" : now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const set = (t: string) => act({ a: "penalty", text: t });
  if (!isHost)
    return (
      <p className="ts-penalty-is">
        {ui("tablePenalty")}
        <b>{now || ui("penaltyDefault")}</b>
      </p>
    );
  return (
    <section className="ts-penalty">
      <h3>{ui("tablePenalty")}</h3>
      <div className="ts-chips" role="radiogroup" aria-label={ui("tablePenalty")}>
        <button type="button" role="radio" aria-checked={!now && !own} className="ts-chip" onClick={() => { setOwn(false); set(""); }}>
          {ui("penaltyDefault")}
        </button>
        {PENALTIES.map((p) => (
          <button key={p.en} type="button" role="radio" aria-checked={!own && (now === p.zh || now === p.en)} className="ts-chip" onClick={() => { setOwn(false); set(p[lang]); }}>
            {p[lang]}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={own} className="ts-chip" onClick={() => setOwn(true)}>
          {zh ? "自己写" : "Write one"}
        </button>
      </div>
      {own && (
        <form
          className="field"
          onSubmit={(e) => {
            e.preventDefault();
            set(text);
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={ui("penaltyCustomPlaceholder")} maxLength={24} enterKeyHint="done" aria-label={ui("tablePenalty")} />
          <button type="submit" className="btn btn-gold btn-sm" disabled={text.trim() === now}>
            {ui("save")}
          </button>
        </form>
      )}
    </section>
  );
}

/** The TV: another screen that shows this table, or this very phone mirrored to one. */
function OnTv() {
  const { room, me, isHost, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [more, setMore] = useState(false);
  if (!room) return null;
  const watching = !!room.seats.find((s) => s.id === me)?.watch;
  const address = `${window.location.host.replace(/^www\./, "")}/tv/${room.code}`;
  return (
    <section className="ts-tv">
      <button type="button" className="ts-tv-head" aria-expanded={more} onClick={() => setMore(!more)}>
        <Tv aria-hidden="true" />
        <span>
          <b>{zh ? "放到电视上" : "Put it on a TV"}</b>
          <small>{room.screens ? (zh ? "电视正在显示这桌" : "A TV is showing this table") : zh ? "整局大家一起看" : "Everyone watches together"}</small>
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      {more && (
        <div className="ts-tv-more">
          <p>
            {zh ? "电视或电脑的浏览器打开" : "On a TV or computer, open"}
            <b>{address}</b>
          </p>
          {window.matchMedia("(min-width: 900px) and (hover: hover)").matches && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.open(`${window.location.origin}/tv/${room.code}`, "_blank")}>
              {zh ? "在新窗口打开" : "Open it here"}
            </button>
          )}
          <div className="ts-tv-this">
            <Switch on={watching} onChange={(on) => act({ a: "watch", on })}>
              {zh ? "这台手机投屏" : "Mirror this phone"}
            </Switch>
            <small className="hint">
              {isHost && !watching
                ? zh
                  ? "手机改成大屏画面，你就不参加游戏了；你是主人，最好换一台手机投"
                  : "It shows the big screen's view and you sit the games out. You host, so another phone is the better pick"
                : zh
                  ? "手机改成大屏画面，再投到电视；你不参加游戏"
                  : "It shows the big screen's view for you to mirror. You sit the games out"}
            </small>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Back, from inside a game. For the host it ends the game and the whole table goes back to the
 * lobby to pick the next one (nobody leaves the table); leaving the table is the quieter choice.
 * Anyone else is asked whether they want to leave the table, and told the host can end the game.
 */
export function GameExitSheet({ open, onClose, onLeave }: { open: boolean; onClose: () => void; onLeave: () => void }) {
  const { ui, lang } = useStore();
  const { isHost, act } = useRoom();
  const zh = lang === "zh";
  if (!isHost)
    return (
      <Sheet open={open} onClose={onClose} title={ui("leaveTable")}>
        <p className="hint" style={{ fontSize: "var(--text-md)", marginBottom: 18 }}>
          {zh ? "想换个游戏的话，主人点左上角的返回，结束这局，大家会一起回到大厅。" : "Want a different game? The host taps back to end this one, and everyone goes back to the lobby together."}
        </p>
        <div className="row" style={{ gap: 10 }}>
          <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
            {ui("stay")}
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={onLeave}>
            <LogOut size={16} />
            {ui("leaveTable")}
          </button>
        </div>
      </Sheet>
    );
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "结束这局？" : "End this game?"}>
      <p className="hint" style={{ fontSize: "var(--text-md)", marginBottom: 18 }}>
        {zh ? "大家一起回到大厅，选下一个游戏。没有人会离开这桌。" : "Everyone goes back to the lobby to pick the next game. Nobody leaves the table."}
      </p>
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>
          {zh ? "接着玩" : "Keep playing"}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => {
            act({ a: "end" });
            onClose();
          }}
        >
          {zh ? "回大厅" : "To the lobby"}
        </button>
      </div>
      <button type="button" className="link-btn" style={{ marginTop: 16, alignSelf: "center" }} onClick={onLeave}>
        <LogOut size={14} /> {zh ? "我要离开这桌" : "I'm leaving the table"}
      </button>
    </Sheet>
  );
}

export function LeaveSheet({ open, onClose, onLeave }: { open: boolean; onClose: () => void; onLeave: () => void }) {
  const { ui } = useStore();
  return (
    <Sheet open={open} onClose={onClose} title={ui("leaveTable")}>
      <p className="hint" style={{ fontSize: "var(--text-md)", marginBottom: 18 }}>
        {ui("leaveConfirm")}
      </p>
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn-ghost btn-block" onClick={onLeave}>
          <LogOut size={16} />
          {ui("leaveTable")}
        </button>
        <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
          {ui("stay")}
        </button>
      </div>
    </Sheet>
  );
}
