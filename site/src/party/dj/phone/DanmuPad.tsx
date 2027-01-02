import { Camera, Loader2, SendHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { haptic } from "../../../lib/sfx";
import { useMay } from "../../../online/may";
import { DANMU, DANMU_READY } from "../../../shared/dj/danmu";
import type { DjView } from "../../../shared/protocol";
import { WithToys } from "../toys";
import type { G } from "./ask";
import { useSendPhotos } from "./SendPhotos";

/**
 * 弹幕 and 照片 on a phone, as a chat's own line (Dec 21; before, two cards with a paragraph each): a
 * camera, a line of one's own, 发; over it the ready ones, a tap each. Everything flies across the TV
 * with this player's face and name (Steve on Nov 13: "再加一个玩家可以发弹幕的功能，可以推荐几个弹幕表情
 * 之类的，也可以自定义"; the photos, Dec 2). One line a second and a half; the host can turn them off.
 */
export function Composer({ v, g, zh }: { v: DjView; g: G; zh: boolean }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState<{ n: number; said: string } | null>(null);
  const last = useRef(0);
  const seq = useRef(0);
  const pick = useRef<HTMLInputElement>(null);
  const on = useMay().say && v.danmuOn !== false;
  const ended = v.phase === "end";
  const tell = (said: string) => {
    const n = ++seq.current;
    setNote({ n, said });
    window.setTimeout(() => setNote((x) => (x?.n === n ? null : x)), 2600);
  };
  const photos = useSendPhotos(v, zh, tell);
  const say = (data: { p: number } | { t: string }) => {
    const t = performance.now();
    if (t - last.current < DANMU.gapMs) {
      tell(zh ? "慢一点，一秒半一条" : "Easy: one every second and a half");
      return false;
    }
    last.current = t;
    haptic(12);
    g("say", data);
    tell(zh ? "飘过电视了" : "On the TV");
    return true;
  };
  const own = text.trim();
  return (
    <section className="djr-say" aria-label={zh ? "发弹幕和照片" : "Lines and photos on the TV"}>
      {on && (
        <div className="djr-say-ready" role="group" aria-label={zh ? "现成的弹幕" : "Ready lines"}>
          {DANMU_READY.map((r, i) => (
            <button key={i} type="button" className="djr-chip" aria-label={zh ? r.zh : r.en} disabled={ended} onClick={() => say({ p: i })}>
              <WithToys text={zh ? r.zh : r.en} />
            </button>
          ))}
        </div>
      )}
      <form
        className="djr-say-own"
        onSubmit={(e) => {
          e.preventDefault();
          if (own && say({ t: own })) setText("");
        }}
      >
        <button type="button" className="djr-say-btn" onClick={() => pick.current?.click()} disabled={photos.busy || !photos.can} aria-label={zh ? "照片上电视" : "A photo on the TV"}>
          {photos.busy ? <Loader2 className="djr-spin" size={22} aria-hidden="true" /> : <Camera size={24} aria-hidden="true" />}
        </button>
        <input
          ref={pick}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void photos.send(files);
          }}
        />
        <input
          className={`djr-say-in${note ? " is-said" : ""}`}
          type="text"
          value={text}
          maxLength={DANMU.chars * 2}
          placeholder={note ? note.said : on ? (zh ? "说一句，飘过电视" : "Say something on the TV") : zh ? "弹幕关着，照片还能发" : "Lines are off; photos still work"}
          aria-label={zh ? "说一句，飘过电视" : "A line across the TV"}
          enterKeyHint="send"
          autoComplete="off"
          disabled={ended || !on}
          onChange={(e) => setText(Array.from(e.target.value).slice(0, DANMU.chars).join(""))}
        />
        <button type="submit" className="djr-say-btn is-send" disabled={!own || ended || !on} aria-label={zh ? "发送" : "Send"}>
          <SendHorizontal size={22} aria-hidden="true" />
        </button>
      </form>
      <span className="ui-visually-hidden" role="status">
        {note?.said ?? ""}
      </span>
    </section>
  );
}
