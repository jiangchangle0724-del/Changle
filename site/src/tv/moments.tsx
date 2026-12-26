import { ROGUE_MS } from "../data/rogue13";
import { ladyComes } from "../games/rogueLadyVoice";
import { playPower } from "../games/rogueSounds";
import { sfx } from "../lib/sfx";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { useStore } from "../store";

/**
 * The game's moments that every phone at the table sounds (a card dealt, a reveal, a right answer,
 * the win), sounded on the big screen too while it shows a game's own view. A phone that only
 * watches hears them already, as every phone does, so the views themselves never play these.
 */
export function useScreenFx(on: boolean) {
  const { room } = useRoom();
  const { lang } = useStore();
  useRoomEvent((e) => {
    if (!on) return;
    if (e.k === "react") return sfx.reaction(e.r, 0.9);
    if (e.k !== "fx") return;
    switch (e.fx) {
      case "start":
        sfx.drum(0.8);
        window.setTimeout(() => sfx.gong("small", 0.9), 150);
        return;
      case "card":
        sfx.cardSlide();
        window.setTimeout(() => sfx.flip(), 160);
        return;
      case "reveal":
        sfx.reveal();
        return;
      case "correct":
        sfx.correct();
        return;
      case "wrong":
        sfx.wrong();
        return;
      case "crown":
        sfx.crown();
        return;
      case "win":
        sfx.win();
        return;
      // 流氓十三张's deck and powers, 七八九's dice (as every phone plays them: useTableSounds)
      case "shuffle":
        sfx.shuffle();
        return;
      case "camera":
        // (the shutter goes at the end of the freeze, as on the phones: useTableSounds)
        window.setTimeout(() => playPower("camera"), ROGUE_MS.freeze);
        return;
      case "nose":
        playPower("nose");
        return;
      case "wc":
        playPower("wc");
        return;
      case "trouble":
        playPower("trouble");
        return;
      case "buddy":
        window.setTimeout(() => ladyComes({ lang, custom: !!room?.penalty.trim() }), 1400);
        return;
      case "collide":
        sfx.clash();
        return;
      // 国王游戏: a number steps up for the order
      case "called":
        sfx.woodblock(1.2, 0.8);
        window.setTimeout(() => sfx.pop(), 90);
        return;
      case "grab":
        sfx.pluck(Math.min(10, Math.max(0, (e.data?.[0] ?? 2) - 2)), 0.9);
        return;
      // 林波舞: everyone got under the bar
      case "level":
        sfx.lift();
        return;
      // 尤克牌: a card lands on the table, then the trick is swept up
      case "play":
        sfx.cardSlide();
        window.setTimeout(() => sfx.flip(), 110);
        return;
      case "trick":
        sfx.whoosh(0.3, false);
        return;
      default:
        return;
    }
  });
}
