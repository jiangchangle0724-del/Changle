import { Tv, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { renewAudio, unlockAudio } from "../../lib/audio/core";
import { sfx } from "../../lib/sfx";
import { setSoundEnabled } from "../../lib/sound";
import { useStore } from "../../store";
import { hears, onTv } from "../onTv";
import { useRoom } from "../RoomContext";

/** the new sound has its first moment, and then something to hear it by */
const clink = () => window.setTimeout(() => sfx.clink(1.6), 120);

/**
 * At the foot of 闹一闹's voices and sounds: where what is pressed is heard, and what to do when it isn't. Steve, 2026-12-26: 「里面放不了任何音效」.
 * It is on the TV when there is one, on the phones while nothing can be heard from the TV (tv/mute.ts), and nowhere on a phone whose sound is off.
 */
export function Heard() {
  const { room, me } = useRoom();
  const { lang, sound, setSound } = useStore();
  const zh = lang === "zh";
  /** what to try has been asked for */
  const [help, setHelp] = useState(false);
  const here = hears(room, me);
  const tv = onTv(room);
  if (here && !sound)
    return (
      <div className="ld-heard" data-off>
        <p role="status">
          <VolumeX aria-hidden="true" />
          {zh ? "这台手机的声音关着" : "Sound is off on this phone"}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setSound(true);
            setSoundEnabled(true);
            unlockAudio();
            clink();
          }}
        >
          {zh ? "打开声音" : "Turn it on"}
        </button>
      </div>
    );
  const said = !tv
    ? zh ? "每部手机都会响" : "It plays on every phone"
    : room?.mute
      ? zh ? "电视还没开声音，先从手机响" : "No sound from the TV yet, so the phones play it"
      : zh ? "声音从电视出来" : "It plays on the TV";
  const tips = !here
    ? zh ? "把电视的音量调大，再在电视上点一下。" : "Turn the TV up, then click once on the TV."
    : room?.mute
      ? zh ? "在电视上点一下，就从电视响。" : "Click once on the TV and it plays there."
      : zh ? "声音重开了，刚才碰了一下杯。还是没有：关掉手机的静音，再按音量加。连着蓝牙，声音在那边。" : "The sound has started again: that was a clink. Still nothing? Turn off silent mode, then press volume up. With Bluetooth on, it plays there.";
  return (
    <div className="ld-heard" data-tv={(tv && !room?.mute) || undefined}>
      <p role="status">
        {tv ? <Tv aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        {said}
      </p>
      <button
        type="button"
        aria-expanded={help}
        onClick={() => {
          setHelp(true);
          if (!here) return;
          renewAudio();
          clink();
        }}
      >
        {zh ? "没声音？" : "No sound?"}
      </button>
      {help && <small>{tips}</small>}
    </div>
  );
}
