import { ChevronRight, Crown, House, Maximize, MessageCircleMore, MessageCircleOff, MonitorSpeaker, Music, Siren, Sparkles, Tv, UserPlus, Volume2, VolumeX, UsersRound } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import type { T } from "../i18n";
import { setSoundEnabled } from "../lib/sound";
import { otherHalves } from "../lib/tongues";
import { MAX_SEATS, type SeatView } from "../shared/protocol";
import { inBoth, tongueOf } from "../shared/tongue";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { LangSwitch } from "../ui/LangSwitch";
import { warmLoud } from "./loud/door";
import { useMay } from "./may";
import { TABLE_PENALTIES as PENALTIES } from "./penalty";
import { useRoom } from "./RoomContext";
import { AddHere } from "./table/AddHere";
import { Sitter } from "./table/Sitter";
import "./table/sheets.css";

/** What 回大厅 does, said before it: the seat is held (engine/room.ts), and where the way back is (table/BackToTable.tsx). */
const KEPT: T = { zh: "座位给你留半分钟。想回来，点大厅上面那颗黄色按钮。", en: "Your seat is kept for half a minute. To come back, tap the yellow button on the home page." };

/**
 * Everything about the table that is not the game: who is seated (tap someone for more), what a
 * penalty is here, this phone's sound and language, the TV, and the way out.
 */
export function TableSheet({ open, onClose, onInvite, onLeave, onPerson, onDress, onTv, onBigger, onFire, onLoud }: { open: boolean; onClose: () => void; onInvite: () => void; onLeave: () => void; onPerson: (s: SeatView) => void; onDress: () => void; onTv: () => void; /** 画面更大, on a phone whose browser has its bars on */ onBigger?: () => void; /** 放烟花, between games */ onFire?: () => void; /** 闹一闹 */ onLoud: () => void }) {
  const { room, me, isHost, act } = useRoom();
  const { ui, sound, tvSound, setSound, music, setMusic, lang, setLang } = useStore();
  const zh = lang === "zh";
  if (!room) return null;
  return (
    <Sheet open={open} onClose={onClose} title={`${ui("thisTable")} ${room.code}`}>
      <div className="ts">
        <ul className="ts-people" aria-label={ui("players")}>
          {room.seats.map((s) => {
            const mine = s.id === me;
            const tag = s.id === room.host ? ui("host") : s.quiet ? (zh ? "禁言中" : "Muted") : !s.on ? ui("away") : s.watch ? (zh ? "投屏" : "TV") : mine ? ui("you") : "";
            return (
              <li key={s.id}>
                <button type="button" className="ts-person" onClick={() => (mine ? onDress() : onPerson(s))}>
                  <Sitter seat={s} crown={s.id === room.host} mood={s.on ? "idle" : "sleep"} />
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

        {room.boss && !isHost && <TakeOver onDone={onClose} />}

        <AddHere seats={room.seats} />

        <Penalty open={open} />

        {isHost && <Lets />}

        <div className="ts-row">
          {tvSound ? (
            // (this phone's own switch does nothing meanwhile: online/oneSound.ts)
            <p className="ts-tvsound">
              <MonitorSpeaker aria-hidden="true" />
              {zh ? "声音都从大屏出来" : "All the sound is on the big screen"}
            </p>
          ) : (
            <>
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
                {zh ? ui("music") : "Music"}
              </button>
            </>
          )}
          <span className="ts-lang">
            <LangSwitch lang={lang} onSwitch={() => setLang(zh ? "en" : "zh")} />
          </span>
        </div>

        <button
          type="button"
          className="ts-fire is-loud"
          onPointerDown={warmLoud}
          onClick={() => {
            onClose();
            onLoud();
          }}
        >
          <Art name="megaphone" eager />
          <span>
            <b>{zh ? "闹一闹" : "Make some noise"}</b>
            <small>{room.playing === "dj" ? (zh ? "换个心情" : "Put on a mood") : zh ? "发弹幕、搞怪配音、音效，换心情" : "Lines, silly voices, sounds and moods"}</small>
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
        {isHost && !room.playing && room.seats.filter((s) => !s.watch).length > 2 && (
          <button
            type="button"
            className="ts-tv ts-count"
            onClick={() => {
              onClose();
              act({ a: "line" });
            }}
          >
            <UsersRound aria-hidden="true" />
            <span>
              <b>{room.placed ? (zh ? "重新报数排座位" : "Count off again") : zh ? "报数排座位" : "Count off for seats"}</b>
              <small>{room.placed ? (zh ? "有人换了位置" : "Somebody has moved") : zh ? "轮流玩的游戏，就照真人的座位来" : "Then every game goes round as you really sit"}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </button>
        )}
        {isHost && <HandOver key={String(open)} onDone={onClose} />}
        {onFire && (
          <button
            type="button"
            className="ts-fire"
            onClick={() => {
              onClose();
              onFire();
            }}
          >
            <Sparkles aria-hidden="true" />
            <span>
              <b>{zh ? "庆祝一下" : "Celebrate"}</b>
              <small>{zh ? "谁过生日，全桌手机一起放" : "A birthday? Every phone lights up at once"}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="ts-tv"
          onClick={() => {
            onClose();
            onTv();
          }}
        >
          <Tv aria-hidden="true" />
          <span>
            <b>{zh ? "投到电视" : "Put it on a TV"}</b>
            <small>{room.screens ? (zh ? "电视正在显示这桌" : "A TV is showing this table") : zh ? "整局大家一起看" : "Everyone watches together"}</small>
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
        {onBigger && (
          <button
            type="button"
            className="ts-tv"
            onClick={() => {
              onClose();
              onBigger();
            }}
          >
            <Maximize aria-hidden="true" />
            <span>
              <b>{zh ? "画面更大" : "A bigger picture"}</b>
              <small>{zh ? "藏起工具栏，或者放到桌面" : "Hide the toolbar, or put it on your Home Screen"}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </button>
        )}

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
            <House size={18} aria-hidden="true" />
            {zh ? "回大厅（离开这桌）" : "Home (leave the table)"}
          </button>
        </div>
        <p className="hint ts-foot">
          {ui("adultsOnly")} · {ui("responsible")}
        </p>
      </div>
    </Sheet>
  );
}

/** What everybody here may send: the host's two switches (Steve, 2027-01-01: 「房主也可以完全禁止音效」). One person: on their card (WhoSheet.tsx). */
function Lets() {
  const { act, g, room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const { off } = useMay();
  // (打碟's own switch for its lines, which anybody has: on here is on there too)
  const booth = room?.game?.id === "dj" ? room.game : null;
  const say = !off.say && booth?.danmuOn !== false;
  return (
    <section className="ts-lets">
      <h3>{zh ? "大家可以发" : "Everyone may send"}</h3>
      <div>
        <button
          type="button"
          className="ts-toggle"
          aria-pressed={say}
          onClick={() => {
            act({ a: "hush", what: "say", on: say });
            if (!say && booth?.danmuOn === false) g("danmu", { on: true });
          }}
        >
          {say ? <MessageCircleMore aria-hidden="true" /> : <MessageCircleOff aria-hidden="true" />}
          {say ? (zh ? "弹幕" : "Lines") : zh ? "弹幕关了" : "Lines off"}
        </button>
        <button type="button" className="ts-toggle" aria-pressed={!off.sound} onClick={() => act({ a: "hush", what: "sound", on: !off.sound })}>
          {off.sound ? <VolumeX aria-hidden="true" /> : <Siren aria-hidden="true" />}
          {off.sound ? (zh ? "音效关了" : "Sounds off") : zh ? "音效" : "Sounds"}
        </button>
      </div>
    </section>
  );
}

/** The site owner, at a table somebody else has: a tap, and it is his (RoomView.boss). */
function TakeOver({ onDone }: { onDone: () => void }) {
  const { act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <button
      type="button"
      className="ts-tv ts-host"
      onClick={() => {
        act({ a: "takeHost" });
        onDone();
      }}
    >
      <Crown aria-hidden="true" />
      <span>
        <b>{zh ? "我来当主人" : "I'll host"}</b>
        <small>{zh ? "你是站长，哪一桌都随时能拿回来" : "You run this site: any table is yours when you want it"}</small>
      </span>
      <ChevronRight aria-hidden="true" />
    </button>
  );
}

/** 换主人: somebody else picks the games and starts them from now on. A row that says so (a tap on a person does it too, for whoever knows). */
function HandOver({ onDone }: { onDone: () => void }) {
  const { room, me, act } = useRoom();
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const [asking, setAsking] = useState(false);
  const others = room?.seats.filter((s) => s.id !== me && s.on && !s.watch) ?? [];
  if (!others.length) return null;
  if (!asking)
    return (
      <button type="button" className="ts-tv ts-host" onClick={() => setAsking(true)}>
        <Crown aria-hidden="true" />
        <span>
          <b>{zh ? "换主人" : "Hand over the crown"}</b>
          <small>{zh ? "让别人来挑游戏、按开始" : "Someone else picks the games and starts them"}</small>
        </span>
        <ChevronRight aria-hidden="true" />
      </button>
    );
  return (
    <section className="ts-heir" aria-label={ui("makeHost")}>
      <h3>{zh ? "点一个人，TA 就是主人" : "Tap whoever is the host from now on"}</h3>
      <ul className="ts-people">
        {others.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className="ts-person"
              onClick={() => {
                act({ a: "makeHost", pid: s.id });
                onDone();
              }}
            >
              <Sitter seat={s} mood="wave" />
              <b>{s.name}</b>
            </button>
          </li>
        ))}
      </ul>
    </section>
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
  const last = useRef("");
  const set = (t: string) => act({ a: "penalty", text: (last.current = t) });
  /** one the host typed: in the other language too, for whoever reads that (the ready ones come with both) */
  const write = (t: string) => {
    set(t);
    const names = (room?.seats ?? []).map((s) => s.name);
    void otherHalves([{ kind: "penalty", text: t }], names).then(([too]) => too && last.current === t && act({ a: "penalty", text: t, both: inBoth(t, tongueOf(t, names), too) }));
  };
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
            write(text.replace(/\s+/g, " ").trim());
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

/**
 * 大厅 at the top left, from inside a game. The host is asked who goes (Steve on Dec 24: 「主持人回到大厅的时候，会有选项是
 * 单独回大厅还是带着大家一起回」): everybody, which ends the game and turns the whole table back to picking the next one
 * (nobody leaves it), or the host alone, the game going on with somebody else in charge.
 * Anyone else is asked whether they want to leave the table, and told who can bring everybody back.
 */
/** `children`: what the game still has for its host to do first (最佳称号: the group photo nobody has taken yet). */
export function GameExitSheet({ open, onClose, onLeave, way, children }: { open: boolean; onClose: () => void; onLeave: () => void; /** a nearer way out: back to the game this one is a turn in */ way?: ReactNode; children?: ReactNode }) {
  const { ui, lang } = useStore();
  const { isHost, act, room } = useRoom();
  const zh = lang === "zh";
  if (!isHost) {
    const host = room?.seats.find((s) => s.id === room.host)?.name ?? "";
    return (
      <Sheet open={open} onClose={onClose} title={zh ? "回大厅？" : "Go home?"}>
        <p className="hint" style={{ fontSize: "var(--text-md)", marginBottom: 18 }}>
          {KEPT[lang]}{zh ? `只是想换个游戏？叫主人${host ? `「${host}」` : ""}点左上角的「大厅」，选「带大家一起回」，不用离开。` : ` Only want a different game? Ask the host${host ? `, ${host},` : ""} to tap Home at the top left and bring everyone back to the table.`}
        </p>
        {(way || room?.boss) && (
          <div className="exit-ways">
            {way}
            {/* (the site owner: one tap, and this sheet is the host's) */}
            {room?.boss && (
              <button type="button" className="btn btn-ghost btn-block exit-way" onClick={() => act({ a: "takeHost" })}>
                <Crown size={24} aria-hidden="true" />
                <span>
                  {zh ? "我来当主人" : "I'll host"}
                  <small>{zh ? "然后就能带大家一起回，挑下一个游戏" : "Then you can bring everyone back and pick the next game"}</small>
                </span>
              </button>
            )}
          </div>
        )}
        <div className="row" style={{ gap: 10 }}>
          <button type="button" className="btn btn-ghost btn-block" onClick={onLeave}>
            <House size={18} aria-hidden="true" />
            {zh ? "回大厅" : "Home"}
          </button>
          <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
            {ui("stay")}
          </button>
        </div>
      </Sheet>
    );
  }
  const others = (room?.seats ?? []).filter((s) => s.id !== room?.host && s.on && !s.watch).length;
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "回大厅？" : "Go back?"}>
      {children}
      <div className="exit-ways">
        {way}
        <button
          type="button"
          className="btn btn-primary btn-block exit-way"
          onClick={() => {
            act({ a: "end" });
            onClose();
          }}
        >
          <UsersRound size={24} aria-hidden="true" />
          <span>
            {zh ? "带大家一起回" : "Bring everyone back"}
            <small>{zh ? "这局到这里，大家回到桌上挑下一个游戏" : "This game ends. Everyone goes back to the table to pick the next one"}</small>
          </span>
        </button>
        <button type="button" className="btn btn-ghost btn-block exit-way" onClick={onLeave}>
          <House size={24} aria-hidden="true" />
          <span>
            {zh ? "只有我回去" : "Just me"}
            <small>{others ? (zh ? "大家接着玩，主人换成下一位" : "They play on, and somebody else hosts") : zh ? "你离开这桌" : "You leave the table"}</small>
          </span>
        </button>
      </div>
      <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>
        {zh ? "接着玩" : "Keep playing"}
      </button>
    </Sheet>
  );
}

export function LeaveSheet({ open, onClose, onLeave }: { open: boolean; onClose: () => void; onLeave: () => void }) {
  const { ui, lang } = useStore();
  return (
    <Sheet open={open} onClose={onClose} title={lang === "zh" ? "回大厅？" : "Go home?"}>
      <p className="hint" style={{ fontSize: "var(--text-md)", marginBottom: 18 }}>
        {KEPT[lang]}
      </p>
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn-ghost btn-block" onClick={onLeave}>
          <House size={18} aria-hidden="true" />
          {lang === "zh" ? "回大厅" : "Home"}
        </button>
        <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
          {ui("stay")}
        </button>
      </div>
    </Sheet>
  );
}
