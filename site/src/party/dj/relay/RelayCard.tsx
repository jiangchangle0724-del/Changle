/** 禁词接歌 on a phone's 气氛 page: what it is in a line, and one press to play. */
import { ChevronRight } from "lucide-react";
import { haptic } from "../../../lib/sfx";
import { BigToy } from "../toys";
import { L, RELAY_NAME } from "./words";

export function RelayCard({ zh, open }: { zh: boolean; open: () => void }) {
  return (
    <button
      type="button"
      className="rl-card"
      onClick={() => {
        haptic(8);
        open();
      }}
    >
      <span className="rl-card-toy" aria-hidden="true">
        <BigToy name="duet" />
      </span>
      <span className="rl-card-text">
        <b>{zh ? RELAY_NAME.zh : RELAY_NAME.en}</b>
        <small>{L(zh, "两队轮流唱，别唱到禁词", "Two teams sing in turn. One word is forbidden")}</small>
      </span>
      <span className="rl-card-go">
        {L(zh, "来一局", "Play")}
        <ChevronRight size={18} aria-hidden="true" />
      </span>
    </button>
  );
}
