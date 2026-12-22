/**
 * 打碟 · DJ Booth: the site's own 3D toys (docs/ART.md) where these pages used the phone's emoji: what's
 * thrown, the moods songs come in, the sound board, 弹幕. The same on every phone and TV (many a TV has
 * no emoji of its own, or old ones), and one family with the rest of the site.
 */
import { Fragment, useEffect, useState } from "react";
import { art } from "../../lib/art";

/** One toy, as big as the text it stands in (1.3em) unless its place says otherwise. A decoration: the words beside it say what it is. */
export function Toy({ name, className }: { name: string; className?: string }) {
  return <img className={className ? `djx-toy ${className}` : "djx-toy"} src={art("thumb", name)} alt="" width={288} height={288} decoding="async" draggable={false} />;
}

/** The same, for one shown big on a phone: the small picture at once, the large one in its place once it's here. */
export function BigToy({ name }: { name: string }) {
  const [here, setHere] = useState(false);
  const large = art("hero", name);
  useEffect(() => {
    const im = new Image();
    im.onload = () => setHere(true);
    im.src = large;
    return () => {
      im.onload = null;
    };
  }, [large]);
  return <img className="djx-toy" src={here ? large : art("thumb", name)} alt="" width={288} height={288} decoding="async" draggable={false} />;
}

/** The emoji people type and the ready lines have, and the toy that stands for each. */
const TOYS: Record<string, string> = {
  "🔥": "fire",
  "👏": "clap",
  "❤": "heart",
  "💖": "heart",
  "💕": "heart",
  "🎉": "popper",
  "🎊": "popper",
  "🍻": "cheers",
  "🍺": "cheers",
  "🥂": "nye",
  "🍾": "nye",
  "😂": "laugh",
  "🤣": "laugh",
  "🌹": "rose",
  "🥶": "cold",
  "🎂": "cake",
  "🎤": "mic",
  "🎵": "tune",
  "🎶": "tune",
  "🎧": "dance",
  "💃": "dance",
  "🕺": "dance",
  "🎁": "gift",
  "🎄": "xmas",
  "🚀": "rocket",
  "🎸": "guitar",
};
const RE = new RegExp(`(${Object.keys(TOYS).join("|")})\\uFE0F?`, "gu");

/** A line of text with its emoji as toys. */
export function WithToys({ text }: { text: string }) {
  const bits: (string | { toy: string })[] = [];
  let at = 0;
  for (const m of text.matchAll(RE)) {
    if (m.index > at) bits.push(text.slice(at, m.index));
    bits.push({ toy: TOYS[m[1]] });
    at = m.index + m[0].length;
  }
  if (at < text.length) bits.push(text.slice(at));
  return (
    <>
      {bits.map((b, i) => (
        <Fragment key={i}>{typeof b === "string" ? b : <Toy name={b.toy} />}</Fragment>
      ))}
    </>
  );
}
