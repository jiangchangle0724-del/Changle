import { RotateCcw, Smartphone } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { DANCE_SONGS, GUESTS, type Guest } from "../../data/truthGuests";
import type { Lang } from "../../i18n";
import type { TruthShow, TruthShown } from "../../shared/protocol";
import { Art } from "../../ui/Art";
import "./guest.css";

/*
 * 串场: a dare played with a piece of another game (data/truthGuests.ts). On its card there is a small stage, lit in the song's colours,
 * with whoever is about to come on it, and light bulbs run round the card's edge. What the button then brings is GuestStage.tsx.
 */

/** the three that aren't songs, in their own games' colours */
const LOOKS = { freeze: ["#ffb64a", "#5a2a0a", "#ffe08a"], crack: ["#ffd23d", "#8f1450", "#ff9ec9"], topoff: ["#5fc8ff", "#1f2f9e", "#7ff0ff"] } as const;
/** the light it comes on in, as the styles take it */
export function lightOf(guest: Guest): CSSProperties {
  const song = guest.game === "dance" ? DANCE_SONGS[guest.song] : null;
  const [a, b, neon] = song ? [song.a, song.b, song.neon] : LOOKS[guest.game as keyof typeof LOOKS];
  return { "--a": a, "--b": b, "--neon": neon, "--beat": `${(60 / (song?.bpm ?? 100)).toFixed(3)}s` } as CSSProperties;
}
export const guestName = (guest: Guest, lang: Lang) => (guest.game === "dance" ? DANCE_SONGS[guest.song].name : GUESTS[guest.game].name)[lang];

/** Over the dance's title: whose dare it is. */
export const dareOf = (name: string, lang: Lang) => (lang === "zh" ? `${name} 的大冒险` : `${name}'s dare`);

/** Who comes on: a song's teacher in the clothes for it (一起跳's own pictures; its toy if they're out of reach), or the game's toy. `later`: not before it's in view. */
export function GuestPic({ guest, className, later = false }: { guest: Guest; className?: string; later?: boolean }) {
  const [lost, setLost] = useState(false);
  if (guest.game !== "dance" || lost) return <Art className={`${className ?? ""} is-toy`} name={guest.game} eager />;
  return <img className={className} loading={later ? "lazy" : undefined} src={`/party/covers/${guest.song}.webp`} alt="" width={480} height={600} decoding="async" draggable={false} onError={() => setLost(true)} />;
}

/** The bulbs round the card's edge. */
export const Bulbs = () => <span className="td-bulbs" aria-hidden="true" />;

/** The stage on the card, over its words. `also`: the big screen says the song's name in the other language too. */
export function TruthGuest({ guest, lang, also = false }: { guest: Guest; lang: Lang; also?: boolean }) {
  const name = guestName(guest, lang);
  const other = guestName(guest, lang === "zh" ? "en" : "zh");
  const game = GUESTS[guest.game].name;
  const by = [also && other !== name && other, guest.game === "dance" && DANCE_SONGS[guest.song].by].filter(Boolean).join(" · ");
  return (
    <div className="td-guest" style={lightOf(guest)}>
      <span className="td-guest-lights" aria-hidden="true" />
      <div className="td-guest-says">
        <p className="td-guest-tag">
          <b>{lang === "zh" ? "串场" : "Guest game"}</b>
          {guest.game === "dance" && <span>{game[lang]}</span>}
        </p>
        <p className="td-guest-name">{name}</p>
        {by && <p className="td-guest-by">{by}</p>}
      </div>
      <GuestPic guest={guest} className="td-guest-pic" />
    </div>
  );
}

/** ...no room for a stage (a small phone, a phone on its side): in the card's head, in its kind's place (`kind`: said to whoever can't see its color). */
export function TruthGuestLine({ guest, lang, kind }: { guest: Guest; lang: Lang; kind: string }) {
  return (
    <span className="td-guest-line" style={lightOf(guest)}>
      <span className="ui-visually-hidden">{kind}</span>
      <GuestPic guest={guest} />
      <b>{guestName(guest, lang)}</b>
    </span>
  );
}

/** While it plays somewhere else, what everybody else does. `by`: whose phone it is on. */
export function watchSays({ guest, on }: TruthShow, by: string, zh: boolean): string {
  if (guest.game === "crack") return zh ? `去逗 ${by} 笑！` : `Go make ${by} laugh!`;
  if (guest.game === "topoff") return zh ? `盯着 ${by}，看水洒了没！` : `Watch ${by}. Is the water spilling?`;
  const where = on === "tv" ? (zh ? "看电视" : "Watch the TV") : zh ? `看 ${by} 的手机` : `Watch ${by}'s phone`;
  if (guest.game === "dance") return zh ? `${where}，跟着一起跳！` : `${where} and dance along!`;
  return zh ? `${where}，音乐一停就别动！` : `${where}. When the music stops, don't move!`;
}

/** Under the words: what the button brings; while it plays somewhere else, where to look; once it has been played, how it went, and the way to have it again. */
export function GuestFoot({ guest, shown, watch, lang, onAgain, onPhone }: { guest: Guest; shown?: TruthShown; /** it's on: what to do meanwhile (watchSays) */ watch?: string; lang: Lang; onAgain?: () => void; /** nobody can see it there: onto this phone */ onPhone?: () => void }) {
  const g = GUESTS[guest.game];
  if (watch)
    return (
      <div className="td-guest-foot" data-how="on">
        <p role="status">{watch}</p>
        {onPhone && (
          <button type="button" className="td-swap" onClick={onPhone}>
            <Smartphone aria-hidden="true" />
            {lang === "zh" ? "用我的手机放" : "On my phone"}
          </button>
        )}
      </div>
    );
  return (
    <div className="td-guest-foot" data-how={shown}>
      <p role={shown ? "status" : undefined}>{shown ? (g[shown] ?? g.done)[lang] : g.brings[lang]}</p>
      {shown && onAgain && (
        <button type="button" className="td-swap" onClick={onAgain}>
          <RotateCcw aria-hidden="true" />
          {lang === "zh" ? "再来一遍" : "Again"}
        </button>
      )}
    </div>
  );
}
