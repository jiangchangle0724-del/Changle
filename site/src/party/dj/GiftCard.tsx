/**
 * 点给谁 on the big screen (Steve on Dec 2): when a song someone dedicated comes on, who asked for it,
 * who it's for and their line, big over the room for a few seconds; a birthday song adds a cake, a
 * banner and confetti over everything. A picture with words in it, said once (role status): the
 * phones say it too. With reduced motion, the card only, still.
 */
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { useRoom } from "../../online/RoomContext";
import type { DjView } from "../../shared/protocol";
import { songName } from "./deck/words";
import { Toy } from "./toys";

/** how long the card stays up (ms) */
const SHOW_MS = 9000;
/** a drop's party on the TV (DropParty in deck/TvDeck.tsx), which the card waits out */
const PARTY_MS = 3000;
/** the confetti's colours: the gels */
const GELS = ["--gel-pink", "--gel-amber", "--gel-cyan", "--gel-lime", "--gel-orchid", "--gel-lemon", "--gel-coral"];

export function GiftCard({ v, zh, nameOf }: { v: DjView; zh: boolean; nameOf: (pid: string) => string }) {
  const now = v.deck?.now ?? null;
  const gift = now && (now.to || now.note || now.bday) ? now : null;
  // each dedicated song once, when it comes on, for SHOW_MS: after the drop's party (DropParty, who
  // pressed it) when a drop brought it in
  const { now: clock } = useRoom();
  const giftId = gift ? gift.id : null;
  const [up, setUp] = useState<string | null>(null);
  useEffect(() => {
    if (!giftId) return;
    const last = v.deck?.last;
    const since = last ? clock() - last.at : Infinity;
    const wait = last && !last.quiet && since < PARTY_MS ? PARTY_MS - since : 0;
    const a = window.setTimeout(() => setUp(giftId), wait);
    const b = window.setTimeout(() => setUp((u) => (u === giftId ? null : u)), wait + SHOW_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [giftId]);
  const bits = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: ((i * 53) % 40) / 10,
        fall: 3.2 + ((i * 29) % 18) / 10,
        turn: (i * 71) % 360,
        gel: GELS[i % GELS.length],
        wide: i % 3 === 0,
      })),
    [],
  );
  if (!gift || up !== gift.id) return null;
  const from = nameOf(gift.by);
  const song = songName(gift, zh);
  // (a birthday's ready line says what the banner says already)
  const note = gift.note && !(gift.bday && /^(生日快乐|happy birthday)[!！.。~～]*$/i.test(gift.note.trim())) ? gift.note : null;
  return (
    <div className={`dj-gift${gift.bday ? " is-bday" : ""}`} role="status" style={{ "--gift-ms": `${SHOW_MS}ms` } as CSSProperties}>
      {gift.bday && (
        <div className="dj-gift-confetti" aria-hidden="true">
          {bits.map((b, i) => (
            <i key={i} className={b.wide ? "is-wide" : undefined} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.fall}s`, rotate: `${b.turn}deg`, background: `var(${b.gel})` }} />
          ))}
        </div>
      )}
      <div className="dj-gift-card">
        {gift.bday && (
          <span className="dj-gift-cake" aria-hidden="true">
            <Toy name="cake" />
          </span>
        )}
        {gift.bday && <span className="dj-gift-bday">{zh ? "生日快乐" : "Happy birthday"}</span>}
        <span className="dj-gift-who">
          <span className="dj-gift-from">{zh ? from : `${from}'s song`}</span>
          <span className="dj-gift-for">{zh ? "点给" : "for"}</span>
          <span className="dj-gift-to">{gift.to ?? (zh ? "大家" : "everyone")}</span>
        </span>
        {note && <span className="dj-gift-note">{note}</span>}
        {song && <span className="dj-gift-song">♪ {song}</span>}
      </div>
    </div>
  );
}
