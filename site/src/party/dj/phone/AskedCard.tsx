/**
 * 打碟 on a phone (Dec 21): the card over the player for a few seconds after a song's + : where it
 * stands, and what else to do with it, 我来唱 (its karaoke video found, the lyrics on the TV), 点给谁, or
 * 撤回. The same three for any song of theirs on the 歌单 (SongSheet, from a tap on its row).
 */
import { Gift, Loader2, ListStart, Mic, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReqView } from "../../../shared/protocol";
import { useStore } from "../../../store";
import { Sheet } from "../../../ui/Sheet";
import { haptic } from "../../../lib/sfx";
import { Cover } from "../art";
import { giftTag } from "../deck/words";
import { NO_KTV, singIt, type Ask, type G, type NoTube } from "./ask";
import { IN_PLACE } from "./youtube";

/** how long the card stays if nobody touches it, and once the song's on */
const STAY_MS = 9000;
const AIRED_MS = 2600;

/** 我来唱 on or off for a song of theirs: finding its karaoke video, or already theirs to sing. */
function SingButton({ r, g, zh, big = false, told }: { r: ReqView; g: G; zh: boolean; big?: boolean; /** what came of it: its KTV version, or why it's the original (null: not theirs to sing any more) */ told?: (how: "ktv" | NoTube | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [own, setOwn] = useState<NoTube | null>(null);
  const press = () => {
    if (busy) return;
    haptic(12);
    if (r.sing) {
      g("dress", { id: r.id, sing: false });
      setOwn(null);
      told?.(null);
      return;
    }
    setBusy(true);
    void singIt(g, r).then((how) => {
      setBusy(false);
      setOwn(how === "ktv" ? null : how);
      told?.(how);
    });
  };
  const said = busy ? (zh ? "在找 KTV 版…" : "Finding karaoke…") : r.sing ? (zh ? "你来唱" : "You sing") : zh ? "我来唱" : "I'll sing";
  return (
    <button type="button" className={`djr-act${big ? " is-big" : ""}`} aria-pressed={!!r.sing} onClick={press} disabled={!r.yt && !r.find}>
      {busy ? <Loader2 className="djr-spin" size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
      <span>
        {said}
        {big && <small>{own && r.sing ? NO_KTV[own][zh ? "zh" : "en"] : zh ? "电视出歌词，全场给你喝彩" : "Lyrics on the TV, cheers from the room"}</small>}
      </span>
    </button>
  );
}

export function AskedCard({ ask, g, zh, gift }: { ask: Ask; g: G; zh: boolean; gift: (r: ReqView) => void }) {
  const last = ask.last;
  const n = last ? ask.line.findIndex((r) => r.key === last.key) : -1;
  const r = n >= 0 ? ask.line[n] : null;
  const [held, setHeld] = useState(false);
  /** 我来唱 pressed here: what came of it */
  const [sung, setSung] = useState<{ key: string; how: "ktv" | NoTube | null } | null>(null);
  const dismiss = useRef(ask.dismiss);
  dismiss.current = ask.dismiss;
  const key = last?.key ?? null;
  useEffect(() => {
    if (!key || held) return;
    const t = window.setTimeout(() => dismiss.current(), ask.aired ? AIRED_MS : STAY_MS);
    return () => window.clearTimeout(t);
  }, [key, held, r?.sing, r?.to, r?.bday, ask.aired]);
  if (!last) return null;
  const p = last.pick;
  const dressed = r && (r.to || r.bday) ? giftTag(r, zh) : null;
  const where = ask.aired ? (zh ? "开始放了" : "It's on") : !r ? (zh ? "正在点…" : "Asking…") : n === 0 ? (zh ? "点上了，下一首就是它" : "It's in: up next") : zh ? `点上了，前面还有 ${n} 首` : `It's in: ${n} ahead of it`;
  // (KTV 模式: whether it's the KTV version, first)
  const how = sung && sung.key === last.key ? sung.how : (last.ktv ?? null);
  const ktv = how === "ktv" ? (zh ? "KTV 版" : "Karaoke") : how ? NO_KTV[how][zh ? "zh" : "en"] : null;
  return (
    <section key={last.key} className="djr-asked" role="status" onPointerDown={() => setHeld(true)}>
      <div className="djr-asked-top">
        <Cover yt={r?.yt ?? p.yt} name={p.t} />
        <span className="djr-asked-text">
          <b>{p.t}</b>
          {ktv && <span className={how === "ktv" ? "djr-asked-ktv" : "djr-asked-own"}>{ktv}</span>}
          {p.kept && <span className="djr-asked-own">{IN_PLACE[p.kept][zh ? "zh" : "en"]}</span>}
          <span>{dressed ?? where}</span>
        </span>
        <button type="button" className="djr-asked-x" onClick={ask.dismiss} aria-label={zh ? "收起" : "Close"}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="djr-acts" hidden={ask.aired}>
        {r ? (
          <>
            <SingButton key={r.id} r={r} g={g} zh={zh} told={(x) => setSung({ key: last.key, how: x })} />
            <button type="button" className="djr-act" aria-pressed={!!dressed} onClick={() => gift(r)}>
              <Gift size={20} aria-hidden="true" />
              <span>{zh ? "点给谁" : "Dedicate"}</span>
            </button>
            <button
              type="button"
              className="djr-act"
              onClick={() => {
                haptic(8);
                g("unreq", { id: r.id });
                ask.dismiss();
              }}
            >
              <Undo2 size={20} aria-hidden="true" />
              <span>{zh ? "撤回" : "Undo"}</span>
            </button>
          </>
        ) : (
          <span className="djr-acts-wait" />
        )}
      </div>
    </section>
  );
}

/** A song on the 歌单, tapped: its player's three, and the host's 下一首就放它. */
export function SongSheet({ r, mine, host, g, zh, gel, close, gift }: { r: ReqView | null; mine: boolean; host: boolean; g: G; zh: boolean; gel?: string; close: () => void; gift: (r: ReqView) => void }) {
  const { lang } = useStore();
  const act = (x: string) => {
    haptic(12);
    if (r) g(x, { id: r.id });
    close();
  };
  return (
    <Sheet open={!!r} onClose={close} lang={lang} title={r?.text ?? (zh ? "这首歌" : "This song")} gel={gel}>
      {r && (
        <div className="djr-sheet-acts">
          {mine && <SingButton r={r} g={g} zh={zh} big />}
          {mine && (
            <button
              type="button"
              className="djr-act is-big"
              onClick={() => {
                close();
                gift(r);
              }}
            >
              <Gift size={20} aria-hidden="true" />
              <span>
                {zh ? "点给谁" : "Dedicate it"}
                <small>{zh ? "写一句，电视上大字显示" : "A line, big on the TV"}</small>
              </span>
            </button>
          )}
          {host && (
            <button type="button" className="djr-act is-big" onClick={() => act("bump")}>
              <ListStart size={20} aria-hidden="true" />
              <span>
                {zh ? "下一首就放它" : "Play it next"}
                <small>{zh ? "插到最前面" : "To the front of the line"}</small>
              </span>
            </button>
          )}
          {(mine || host) && (
            <button type="button" className="djr-act is-big is-out" onClick={() => act("unreq")}>
              <Trash2 size={20} aria-hidden="true" />
              <span>{zh ? "从歌单拿掉" : "Take it off"}</span>
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
