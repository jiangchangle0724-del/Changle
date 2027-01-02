import { Play } from "lucide-react";
import { DANCE_SONGS, GUESTS, type Guest } from "../../data/truthGuests";
import type { Lang } from "../../i18n";
import type { Season } from "../../shared/season";
import { Button, Sheet } from "../../ui";
import { GuestPic, guestName, lightOf } from "./TruthGuest";
import "./guest.css";

export const sameGuest = (a: Guest | null | undefined, b: Guest) => !!a && a.game === b.game && (a.game !== "dance" || b.game !== "dance" || a.song === b.song);

/** What the whole table can have at any time, between two spins: the songs (New Year's on those nights only, and then first) and 木头人. */
const forNow = (season?: Season): Guest[] => {
  const songs = Object.keys(DANCE_SONGS).filter((id) => !DANCE_SONGS[id].cny || season === "cny");
  if (season === "cny") songs.sort((a, b) => Number(!!DANCE_SONGS[b].cny) - Number(!!DANCE_SONGS[a].cny));
  const all: Guest[] = songs.map((song) => ({ game: "dance", song }));
  all.splice(1, 0, { game: "freeze" });
  return all;
};

/**
 * 来一段: no need to wait for the card. Whoever has the phone (online, the host) picks one, and the bottle goes on after it. Picked
 * first and started with the button under it: its page is there by then, and a tap starts it (GuestStage.tsx).
 */
export function GuestList({ open, onClose, lang, season, want, onWant, onStart }: { open: boolean; onClose: () => void; lang: Lang; season?: Season; want: Guest | null; onWant: (guest: Guest) => void; onStart: (guest: Guest) => void }) {
  const zh = lang === "zh";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={zh ? "全桌来一段" : "Dance break"}
      footer={
        <div className="tg-list-go">
          <Button size="lg" icon={Play} disabled={!want} onClick={() => want && onStart(want)}>
            {want ? GUESTS[want.game].go[lang] : zh ? "先挑一个" : "Pick one first"}
          </Button>
        </div>
      }
    >
      <p className="tg-list-says">{zh ? "老师先教两招，再一起跳。跳完接着转瓶子。" : "The coach shows you two moves, then everyone dances. After that, back to the bottle."}</p>
      <ul className="tg-list">
        {forNow(season).map((guest) => (
          <li key={guest.game === "dance" ? guest.song : guest.game}>
            <button type="button" className="tg-tile" style={lightOf(guest)} aria-pressed={sameGuest(want, guest)} onClick={() => onWant(guest)}>
              <GuestPic guest={guest} later />
              <b>{guestName(guest, lang)}</b>
              <small>{guest.game === "dance" ? DANCE_SONGS[guest.song].by[lang] : zh ? "音乐一停就别动" : "Don't move when it stops"}</small>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
