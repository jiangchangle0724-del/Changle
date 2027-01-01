import { Check, CirclePlay, Clapperboard, Mic, MonitorX, PartyPopper, Play } from "lucide-react";
import { useState } from "react";
import { haptic } from "../../lib/sfx";
import { afterTap } from "../../lib/tick";
import { EVE_STEPS, LAMP_CHARS, lampCut, type EveSong, type EveStep } from "../../shared/eve";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Tabs } from "../../ui/Tabs";
import { onTv } from "../onTv";
import { useRoom } from "../RoomContext";
import { Lantern } from "./scenes";
import { SONG } from "./sing";
import { filmFrom, STEP_NAMES, useNye } from "./useNye";
import "./eve-phone.css";

/** what people wish for, for whoever can't think of one */
const IDEAS = [
  { zh: "身体健康", en: "Good health" },
  { zh: "发财", en: "Get rich" },
  { zh: "遇到喜欢的人", en: "Meet someone" },
  { zh: "多回几次家", en: "Go home more often" },
  { zh: "少加班", en: "Less overtime" },
  { zh: "去没去过的地方", en: "Go somewhere new" },
];

/** 写愿望: one line on a lantern; nobody else sees it before it goes up at midnight. */
export function LampSheet({ open, onClose, year }: { open: boolean; onClose: () => void; year: string }) {
  const { room, me, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const mine = room?.eve?.lamps.find((l) => l.id === me)?.t ?? "";
  const [text, setText] = useState(mine);
  const says = text.trim();
  const save = () => {
    haptic([10, 30, 14]);
    act({ a: "lamp", t: says });
    afterTap(onClose);
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={zh ? `写给 ${year} 的愿望` : `A wish for ${year}`}
      footer={
        <Button block size="lg" onClick={save} disabled={!says || says === mine}>
          {says && says === mine ? (zh ? "写好了，零点放上天" : "It's ready for midnight") : zh ? "写好了" : "Save it"}
        </Button>
      }
    >
      <div className="eve-write">
        <Lantern text={says || (zh ? "写在这里" : "Your wish")} />
        <input value={text} onChange={(e) => setText(lampCut(e.target.value))} maxLength={LAMP_CHARS} placeholder={zh ? `${year} 想要什么？` : `What do you want from ${year}?`} aria-label={zh ? "你的愿望" : "Your wish"} enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && says && save()} />
        <div className="eve-ideas">
          {IDEAS.map((i) => (
            <button key={i.en} type="button" onClick={() => setText(i[lang])}>
              {i[lang]}
            </button>
          ))}
        </div>
        <p>{zh ? "零点前谁也看不到。到时候手机往上一推，它就飞到大屏的天上。" : "Nobody sees it before midnight. Then push it up on your phone, and it flies over the city on the big screen."}</p>
        {mine && (
          <button type="button" className="link-btn" onClick={() => { act({ a: "lamp", t: "" }); setText(""); }}>
            {zh ? "不写了，擦掉" : "Never mind, wipe it off"}
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** 今晚的安排, the host's: what comes as the year turns, what is ready, and all of it (or one part) tried out beforehand. */
export function EveDesk({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { room, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const nye = useNye();
  const eve = room?.eve;
  const tv = onTv(room);
  const dj = room?.playing === "dj";
  const wishes = eve?.lamps.length ?? 0;
  const film = eve?.has?.film ?? 0;
  const secs = Math.round(film);
  const song: EveSong = eve?.song ?? "voice";
  const says: Record<EveStep, { text: string; ok: boolean }> = {
    sky: { text: film && tv ? (zh ? "短片的最后十秒，每块屏幕一起数" : "The film's last ten seconds, on every screen") : zh ? "最后一分钟起，每块屏幕一起数" : "From the last minute, on every screen", ok: true },
    lamps: { text: wishes ? (zh ? `${wishes} 个人写好了愿望` : `${wishes} ${wishes === 1 ? "wish is" : "wishes are"} written`) : zh ? "还没人写愿望，没人写就跳过" : "No wishes yet. Without any, it's skipped", ok: wishes > 0 },
    film: { text: film && tv ? `${zh ? `${filmFrom(film)} 自己开始，正好放到零点` : `Starts by itself at ${filmFrom(film)} and ends at midnight`} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : zh ? "在大屏左下角「零点节目」里选" : "Choose it on the big screen: Midnight program", ok: !!film && tv },
    words: { text: film && tv ? (zh ? "短片里有，这段跳过" : "It's in the film, so this is skipped") : zh ? "没有短片就放这段" : "Shown when there is no film", ok: !film || !tv },
    toast: { text: zh ? "三二一，大家一起倒满" : "Three, two, one, and everybody pours", ok: true },
    sing: { text: eve?.has?.sing && tv ? (zh ? "大屏上准备好了" : "Ready on the big screen") : zh ? "在大屏「零点节目」里点一下那个视频" : "Tap its video once in Midnight program on the big screen", ok: !!eve?.has?.sing && tv },
    bye: { text: zh ? "都到大屏前面拍一张" : "Everyone in front of the big screen", ok: true },
  };
  const play = (go: EveStep | "test") => {
    haptic(16);
    act({ a: "show", go: go === "sky" ? "test" : go, ...(go === "film" && nye ? { at: nye.at } : {}) });
    afterTap(onClose);
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={zh ? "零点节目" : "The midnight program"}
      footer={
        <Button block size="lg" icon={PartyPopper} onClick={() => play("test")} disabled={dj}>
          {zh ? "从倒数开始彩排一遍" : "Rehearse all of it"}
        </Button>
      }
    >
      <div className="eve-desk">
        <p>{film && tv ? (zh ? "短片自己开始，数到零点，后面一段接一段。零点以后，你的手机上随时能按「下一个」。" : "The film starts by itself and counts down to midnight, then one part follows another. After midnight your phone has a Next button.") : zh ? "零点一到自己开始，一段接一段。你的手机上随时能按「下一个」。" : "It starts by itself at midnight, one part after another. Your phone always has a Next button."}</p>
        {!tv && (
          <p className="is-note">
            <MonitorX size={20} aria-hidden="true" />
            {zh ? "这桌还没有大屏：短片和大合唱要有大屏才放" : "No big screen at this table yet: the film and the song need one"}
          </p>
        )}
        {dj && (
          <p className="is-note">
            <Clapperboard size={20} aria-hidden="true" />
            {zh ? "打碟开着的时候，零点放的是打碟自己的倒数。想要这套节目，零点前先收掉打碟" : "With the DJ booth on, midnight is the booth's own countdown. For this program, close it before midnight"}
          </p>
        )}
        <ol>
          {EVE_STEPS.map((s) => (
            <li key={s} data-ok={says[s].ok || undefined}>
              <i aria-hidden="true">{says[s].ok ? <Check size={17} /> : s === "sing" ? <Mic size={17} /> : s === "film" ? <CirclePlay size={17} /> : null}</i>
              <span>
                <b>{s === "sing" ? `${STEP_NAMES[s][lang]}：${SONG.name}` : STEP_NAMES[s][lang]}</b>
                <small>{says[s].text}</small>
              </span>
              <button type="button" onClick={() => play(s)} disabled={dj || ((s === "film" || s === "sing") && !tv) || (s === "film" && !film) || (s === "lamps" && !wishes)} aria-label={zh ? `只看这段：${STEP_NAMES[s].zh}` : `Only this part: ${STEP_NAMES[s].en}`}>
                <Play size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <Tabs
          variant="segmented"
          label={zh ? "这首歌放哪种" : "Which version of the song"}
          items={[
            { key: "voice", label: zh ? "有原唱，带歌词" : "With the singer" },
            { key: "music", label: zh ? "伴奏，自己唱" : "Karaoke" },
          ]}
          value={song}
          onChange={(k) => act({ a: "show", song: k })}
        />
        <p className="is-small">{zh ? "彩排时大家的手机和大屏会一起动，愿望不会用掉。" : "In a rehearsal every phone and the big screen play along. The wishes stay for the real one."}</p>
      </div>
    </Sheet>
  );
}
