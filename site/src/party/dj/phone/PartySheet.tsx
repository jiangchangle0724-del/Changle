/**
 * 派对设置 (Dec 21): the night's switches in one place, out of everyone's way (before, a card at the page's very
 * end), on everybody's phone since Dec 24 (Steve: "为什么只有我能看到shuffle 和设置，应该所有人都能看到"); and, the
 * host's alone, the night's end: 散场 brings tonight's poster to the TV and every
 * phone (till now it only came after four hours); and the sounds, on or off for everybody (Steve on Jan 1: "房主也可以完全禁止音效").
 */
import { Hourglass, Megaphone, MessageSquareText, PartyPopper, PersonStanding, Repeat, Shuffle, Siren, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useMay } from "../../../online/may";
import { useRoom } from "../../../online/RoomContext";
import type { DjView } from "../../../shared/protocol";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { Sheet } from "../../../ui/Sheet";
import { haptic } from "../../../lib/sfx";
import { useMidnight } from "../midnight/clock";
import type { G } from "./ask";

export function PartySheet({ v, g, zh, gel, on, close, host }: { v: DjView; g: G; zh: boolean; gel?: string; on: boolean; close: () => void; /** (only the host ends the night) */ host: boolean }) {
  const { lang } = useStore();
  const { act } = useRoom();
  const { off } = useMay();
  const [sure, setSure] = useState(false);
  const live = v.phase !== "wait" && v.phase !== "end";
  // (only on the evening before a new year, on or off)
  const season = (useMidnight(false, v.first?.off)?.left ?? 0) > 0;
  const shut = { zh2: "主人先关掉了", en2: "The host has turned them off" };
  const rows: { x: string; on: boolean; icon: LucideIcon; zh: string; en: string; zh2: string; en2: string; /** only the host's hand turns it */ theirs?: boolean }[] = [
    { x: "autonext", on: v.autoNext !== false, icon: Repeat, zh: "没人点歌就自动放", en: "Keep the songs coming", zh2: "歌单空了，DJ 照今晚的口味挑", en2: "Nobody asks: the DJ picks something like tonight's" },
    { x: "shuffle", on: v.shuffle, icon: Shuffle, zh: "歌单随机放", en: "Shuffle the playlist", zh2: "关掉就按点的顺序，大家轮着来", en2: "Off: in the order asked, taking turns" },
    { x: "voice", on: v.voice !== false, icon: Megaphone, zh: "语音报幕", en: "Announce the songs", zh2: "「下面这首来自 Mia」", en2: "\"Next up, a request from Mia\"" },
    { x: "danmu", on: !off.say && v.danmuOn !== false, icon: MessageSquareText, zh: "弹幕", en: "Lines on the TV", zh2: "大家的话从电视上飘过去", en2: "What people write flies across the TV", ...(off.say && !host ? { ...shut, theirs: true } : {}) },
    { x: "sound", on: !off.sound, icon: Siren, zh: "音效", en: "Sounds", zh2: "气笛、掌声、搞怪的，谁都能按", en2: "Air horns, applause and silly ones, for anyone to play", ...(host ? {} : off.sound ? { ...shut, theirs: true } : { zh2: "谁都能按，只有主人能关", en2: "For anyone to play. Only the host can turn them off", theirs: true }) },
    ...(season ? [{ x: "midnight", on: v.first?.on !== false, icon: Hourglass, zh: "零点倒数", en: "The countdown to midnight", zh2: "最后十秒，电视和每台手机一起数", en2: "The last ten seconds, on the TV and every phone" }] : []),
    { x: "dancer", on: v.dancer !== false, icon: PersonStanding, zh: "电视上的舞者", en: "The dancer on the TV", zh2: "左边一直跳舞的她", en2: "On the left, dancing all night" },
  ];
  return (
    <Sheet
      open={on}
      onClose={() => {
        setSure(false);
        close();
      }}
      lang={lang}
      title={zh ? "派对设置" : "Party settings"}
      gel={gel}
    >
      <div className="djr-party">
        {rows.map((r) => (
          <button
            key={r.x}
            type="button"
            role="switch"
            aria-checked={r.on}
            className="djr-switch"
            disabled={r.theirs}
            onClick={() => {
              haptic(8);
              if (r.x === "sound") return act({ a: "hush", what: "sound", on: r.on });
              // (the host's word on lines goes for every game; the booth's own switch is anybody's)
              if (r.x === "danmu" && off.say) act({ a: "hush", what: "say", on: false });
              if (r.x !== "danmu" || (v.danmuOn !== false) === r.on) g(r.x, { on: !r.on });
            }}
          >
            <r.icon size={22} aria-hidden="true" />
            <span>
              {zh ? r.zh : r.en}
              <small>{zh ? r.zh2 : r.en2}</small>
            </span>
            <i aria-hidden="true" />
          </button>
        ))}
        {live &&
          host &&
          (sure ? (
            <div className="djr-party-sure" role="alertdialog" aria-label={zh ? "散场？" : "Call it a night?"}>
              <p>{zh ? "音乐会停，今晚的海报出现在电视和每台手机上。之后还能再来一场。" : "The music stops, and tonight's poster comes up on the TV and every phone. You can start another set after."}</p>
              <span>
                <Button tone="quiet" onClick={() => setSure(false)}>
                  {zh ? "再玩会儿" : "Keep going"}
                </Button>
                <Button
                  tone="primary"
                  onClick={() => {
                    haptic(20);
                    g("phase", { phase: "end" });
                    setSure(false);
                    close();
                  }}
                >
                  {zh ? "散场" : "Call it a night"}
                </Button>
              </span>
            </div>
          ) : (
            <Button tone="quiet" size="lg" block icon={PartyPopper} onClick={() => setSure(true)}>
              {zh ? "散场，出今晚的海报" : "End the night with a poster"}
            </Button>
          ))}
      </div>
    </Sheet>
  );
}
