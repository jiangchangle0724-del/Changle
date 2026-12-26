import type { CSSProperties, ReactNode } from "react";
import "./roomSpring.css";

/** 新春快乐, a word to a sheet of red paper, hung by the big screen's window at the Lunar New Year (tv/Room.tsx). */
export default function RoomWords(): ReactNode {
  return (
    <div className="room-words">
      {["xin", "chun", "kuai", "le"].map((word, i) => (
        <span key={word} style={{ "--i": i } as CSSProperties}>
          <img src={`/art/cny/v1/word/${word}.webp`} alt="" width={208} height={208} draggable={false} />
        </span>
      ))}
    </div>
  );
}
