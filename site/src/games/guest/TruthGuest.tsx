import { RotateCcw, Smartphone } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { DANCE_SONGS, GUESTS, PLAYS, saysOf, type Guest } from "../../data/truthGuests";
import type { Lang } from "../../i18n";
import type { TruthShow, TruthShown } from "../../shared/protocol";
import { Art } from "../../ui/Art";
import { marked } from "../truthRules";
import "./guest.css";

/*
 * 串场: a dare played with a piece of another game (data/truthGuests.ts). On its card there is a small stage, lit in the song's colours,
 * with whoever is about to come on it, and light bulbs run round the card's edge. What the button then brings is GuestStage.tsx.
 */

/** those that aren't songs or plays, in their own games' colours */
const LOOKS = { freeze: ["#ffb64a", "#5a2a0a", "#ffe08a"], crack: ["#ffd23d", "#8f1450", "#ff9ec9"], topoff: ["#5fc8ff", "#1f2f9e", "#7ff0ff"], draw: ["#ff5fa2", "#4a1a5c", "#7ff0ff"], tune: ["#3fd8d0", "#2b1a7a", "#ffd84d"] } as const;
/** a play's set, as 戏精大赏 has it */
const setOf = (guest: Guest) => (guest.game === "act" ? `/drama/${PLAYS[guest.play].set === "pk" ? "pk" : `scene-${PLAYS[guest.play].set}`}.webp` : null);
/** the light it comes on in, as the styles take it */
export function lightOf(guest: Guest): CSSProperties {
  const own = guest.game === "dance" ? DANCE_SONGS[guest.song] : guest.game === "act" ? PLAYS[guest.play] : null;
  const [a, b, neon] = own ? [own.a, own.b, own.neon] : LOOKS[guest.game as keyof typeof LOOKS];
  return { "--a": a, "--b": b, "--neon": neon, "--beat": `${(60 / (guest.game === "dance" ? DANCE_SONGS[guest.song].bpm : 100)).toFixed(3)}s` } as CSSProperties;
}
export const guestName = (guest: Guest, lang: Lang) => (guest.game === "dance" ? DANCE_SONGS[guest.song].name : guest.game === "act" ? PLAYS[guest.play].name : GUESTS[guest.game].name)[lang];

/** Over the dance's title: whose dare it is. */
export const dareOf = (name: string, lang: Lang) => (lang === "zh" ? `${name} 的大冒险` : `${name}'s dare`);

/** Who comes on: a song's teacher in the clothes for it (一起跳's own pictures; its toy if they're out of reach), or the game's toy. `later`: not before it's in view. */
export function GuestPic({ guest, className, later = false }: { guest: Guest; className?: string; later?: boolean }) {
  const [lost, setLost] = useState(false);
  if (guest.game !== "dance" || lost) return <Art className={`${className ?? ""} is-toy`} name={guest.game === "act" ? "drama" : guest.game} eager />;
  return <img className={className} loading={later ? "lazy" : undefined} src={`/party/covers/${guest.song}.webp`} alt="" width={480} height={600} decoding="async" draggable={false} onError={() => setLost(true)} />;
}

/** The bulbs round the card's edge. */
export const Bulbs = () => <span className="td-bulbs" aria-hidden="true" />;

/** The stage on the card, over its words. `also`: the big screen says the song's name in the other language too. */
export function TruthGuest({ guest, lang, also = false }: { guest: Guest; lang: Lang; also?: boolean }) {
  const name = guestName(guest, lang);
  const other = guestName(guest, lang === "zh" ? "en" : "zh");
  const game = GUESTS[guest.game].name;
  const by = [also && other !== name && other, guest.game === "dance" && DANCE_SONGS[guest.song].by[lang]].filter(Boolean).join(" · ");
  const set = setOf(guest);
  return (
    <div className="td-guest" style={lightOf(guest)} data-game={guest.game}>
      {/* (a play: the very set it is about to be played on) */}
      {set && (
        <span className="td-guest-set" aria-hidden="true">
          <img src={set} alt="" decoding="async" draggable={false} />
        </span>
      )}
      <span className="td-guest-lights" aria-hidden="true" />
      <div className="td-guest-says">
        <p className="td-guest-tag">
          <b>{lang === "zh" ? "串场" : "Guest game"}</b>
          {(guest.game === "dance" || guest.game === "act") && <span>{game[lang]}</span>}
        </p>
        <p className="td-guest-name">{lang === "zh" && guest.game === "act" ? marked(name, 5) : name}</p>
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
export function watchSays({ guest, on }: TruthShow, by: string, zh: boolean, tv = false): string {
  if (guest.game === "act") return zh ? `看 ${by} 演！忍住别笑` : `Watch ${by} act. Try not to laugh`;
  if (guest.game === "draw") {
    if (guest.what === "look") return zh ? `看看 ${by} 画得像不像！` : `See if ${by}'s picture looks like them!`;
    if (guest.what === "skin" || guest.what === "back") return zh ? "嘘！只有被画的人能猜" : "Shh! Only the one being drawn on may guess";
    return tv ? (zh ? "看电视，大声猜！" : "Watch the TV and shout it out!") : zh ? `${by} 在画，大声猜！` : `${by} is drawing. Shout it out!`;
  }
  if (guest.game === "tune") return zh ? "听！这是什么歌？" : "Listen! What song is it?";
  if (guest.game === "crack") return zh ? `去逗 ${by} 笑！` : `Go make ${by} laugh!`;
  if (guest.game === "topoff") return zh ? `盯着 ${by}，看水洒了没！` : `Watch ${by}. Is the water spilling?`;
  const where = on === "tv" ? (zh ? "看电视" : "Watch the TV") : zh ? `看 ${by} 的手机` : `Watch ${by}'s phone`;
  if (guest.game === "dance") return zh ? `${where}，跟着一起跳！` : `${where} and dance along!`;
  return zh ? `${where}，音乐一停就别动！` : `${where}. When the music stops, don't move!`;
}

/** Under the words: what the button brings; while it plays somewhere else, where to look; once it has been played, how it went, and the way to have it again. */
export function GuestFoot({ guest, shown, out, watch, lang, onAgain, onPhone }: { guest: Guest; shown?: TruthShown; /** ...said better than by the piece itself: who won, by name (TruthTune.tsx) */ out?: string; /** it's on: what to do meanwhile (watchSays) */ watch?: string; lang: Lang; onAgain?: () => void; /** nobody can see it there: onto this phone */ onPhone?: () => void }) {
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
  const says = saysOf(guest);
  return (
    <div className="td-guest-foot" data-how={shown}>
      <p role={shown ? "status" : undefined}>{(shown && out) || (shown ? (says[shown] ?? says.done) : says.brings)[lang]}</p>
      {shown && onAgain && (
        <button type="button" className="td-swap" onClick={onAgain}>
          <RotateCcw aria-hidden="true" />
          {lang === "zh" ? "再来一遍" : "Again"}
        </button>
      )}
    </div>
  );
}
