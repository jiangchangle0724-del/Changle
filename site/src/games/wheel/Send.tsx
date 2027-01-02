import { Check, Copy, Download, Image as Picture, QrCode, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "../../components/Sheet";
import { sliceLabel, widthOf, type Slice } from "../../data/wheel";
import type { ReadyId } from "../../data/wheelReady";
import { dataUrlOf } from "../../lib/handOut";
import { oops } from "../../lib/oops";
import { haptic } from "../../lib/sfx";
import { track } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { usePenaltyText, useStore } from "../../store";
import { wheelLink } from "./code";
import { copyText } from "./copyText";
import { slicesOf } from "./looks";
import type { Night, WheelPicture } from "./poster";
import { wheelName } from "./presets";
import { SmallWheel } from "./SmallWheel";
import "./send.css";

/**
 * 命运转盘 · giving a wheel away. What comes up is 今晚的转盘 itself, the picture (poster.ts) with a code on it
 * that puts this wheel on whoever's phone scans it: to a chat through the phone's own share sheet, pressed and
 * held in WeChat, saved on a computer. While the phone draws it the little wheel stands in its place with the
 * lights down. For a friend at the same table it turns over to one big code; a link is there too.
 */

/** Who is here tonight, whether they wrote the wheel themselves or it is a ready-made one, and how it has gone so far. */
export type Tonight = { people: WheelPicture["people"]; wrote?: boolean; ready?: ReadyId | null; night?: Night; /** at an online table */ net?: boolean };

/** What to draw: the wheel as this phone reads it. */
export function usePictureOf(slices: readonly Slice[], tonight: Tonight): WheelPicture {
  const { tr, lang } = useStore();
  const dry = usePenaltyText().isCustom;
  return { name: tr(wheelName(slices, tonight.wrote, tonight.ready)), slices, label: (s) => tr(sliceLabel(s, dry)), dry, lang, ...tonight };
}

export function SendWheel({ slices, tonight }: { slices: readonly Slice[]; tonight: Tonight }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const of = usePictureOf(slices, tonight);
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  /** no picture to be had: the code and the link do without it */
  const [failed, setFailed] = useState(false);
  const [turned, setTurned] = useState(false);
  const [refused, setRefused] = useState(false);
  const [done, setDone] = useState<"saved" | "copied" | null>(null);
  const [qr, setQr] = useState("");
  const holding = useRef(0);
  const list = slicesOf([...slices], of.label, of.dry);
  const key = JSON.stringify([of.name, slices, of.dry, lang]);

  useEffect(() => {
    let live = true;
    setMade(null);
    setFailed(false);
    // (the page comes up first: drawing keeps the phone busy for a moment)
    const id = window.setTimeout(async () => {
      try {
        const { drawWheel } = await import("./poster");
        const file = await drawWheel(of);
        const url = await dataUrlOf(file);
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => {});
        if (!live) return;
        setMade({ file, url });
        haptic(12);
      } catch (e) {
        if (!live) return;
        setFailed(true);
        oops("error", e);
      }
    }, 380);
    import("qrcode")
      .then((q) => q.default.toString(wheelLink(of.name, slices, "qr", lang, of.ready), { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0e0c22", light: "#00000000" } }))
      .then((svg) => live && setQr(svg))
      .catch(() => {});
    return () => {
      live = false;
      window.clearTimeout(id);
    };
    // (what it says, not which objects say it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const said = (what: "saved" | "copied") => {
    setDone(what);
    window.setTimeout(() => setDone((d) => (d === what ? null : d)), 1800);
  };
  const out = () => track("share", "wheel", tonight.net ? "net" : "one");
  const weChat = inWeChat();
  const shares = !!made && !refused && canShareFile(made.file);
  const send = async () => {
    if (!made) return;
    if (shares) {
      const how = await shareFile(made.file);
      if (how === "sent") out();
      if (how === "refused") setRefused(true);
      return;
    }
    saveFile(made.file);
    out();
    said("saved");
  };
  const release = () => window.clearTimeout(holding.current);
  const back = turned || failed;
  return (
    <div className="ws-send">
      <div className={`ws-card ${back ? "is-turned" : ""}`}>
        <div className="ws-card-front" aria-hidden={back}>
          <SmallWheel slices={list} sizes={slices.map(widthOf)} front={Math.max(0, tonight.night?.top?.i ?? slices.findIndex((s) => s.kind === "custom"))} />
          {!made && <p role="status">{zh ? "正在画…" : "Drawing it…"}</p>}
          {made && (
            <img
              src={made.url}
              alt={zh ? `一张图：${of.name}，${list.map((s) => s.label).join("、")}，扫码就能转` : `A picture: ${of.name}, ${list.map((s) => s.label).join(", ")}; its code opens the wheel`}
              onPointerDown={() => (holding.current = window.setTimeout(out, 500))}
              onPointerUp={release}
              onPointerCancel={release}
              onPointerLeave={release}
            />
          )}
        </div>
        <div className="ws-card-back" aria-hidden={!back}>
          {qr && <div className="ws-qr" role="img" aria-label={zh ? "二维码" : "A code to scan"} dangerouslySetInnerHTML={{ __html: qr }} />}
          <p>{zh ? "扫一下，这个转盘就到那部手机上" : "Scan it and the wheel is on that phone too"}</p>
        </div>
      </div>
      {weChat && !failed ? (
        <p className="ws-hold" data-on={made && !back ? "" : undefined}>
          <b>{zh ? "长按图片，发给朋友" : "Press and hold the picture to send it"}</b>
          <small>{zh ? "长按没反应的话，截个屏也行" : "If that does nothing, a screenshot will do"}</small>
        </p>
      ) : (
        !failed && (
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!made} onClick={() => void send()}>
            {shares ? <Share size={18} aria-hidden="true" /> : done === "saved" ? <Check size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}{" "}
            {made && !shares ? (done === "saved" ? (zh ? "存好了" : "Saved") : zh ? "保存图片" : "Save it") : zh ? "发给朋友" : "Send it"}
          </button>
        )
      )}
      <div className="ws-send-ways">
        {!failed && (
          <button type="button" className="btn btn-ghost btn-lg" aria-pressed={turned} onClick={() => setTurned((x) => !x)}>
            {turned ? <Picture size={18} aria-hidden="true" /> : <QrCode size={18} aria-hidden="true" />} <span>{turned ? (zh ? "看图" : "Picture") : zh ? "当面扫" : "Scan here"}</span>
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-lg"
          onClick={async () => {
            if (!(await copyText(wheelLink(of.name, slices, "friend", lang, of.ready)))) return;
            out();
            said("copied");
          }}
        >
          {done === "copied" ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} <span>{done === "copied" ? ui("copied") : ui("copyLink")}</span>
        </button>
      </div>
      {!weChat && shares && byFinger() && made && <p className="hint">{zh ? "长按图片也能存" : "Press and hold it to save it"}</p>}
    </div>
  );
}

/** The same on a sheet of its own, for a phone that has no shelf (a guest's, online). */
export function SendSheet({ open, onClose, gel, slices, tonight }: { open: boolean; onClose: () => void; gel?: string; slices: readonly Slice[]; tonight: Tonight }) {
  const { lang } = useStore();
  return (
    <Sheet open={open} onClose={onClose} gel={gel} title={lang === "zh" ? "今晚的转盘" : "Tonight's wheel"}>
      {open && <SendWheel slices={slices} tonight={tonight} />}
    </Sheet>
  );
}
