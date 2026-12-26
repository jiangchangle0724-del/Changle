import { useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { useRoom } from "../../online/RoomContext";
import { DECK, SHARED_BY } from "../../shared/dj/types";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { useDjNames } from "./names";
import { AskedCard, SongSheet } from "./phone/AskedCard";
import { useAsk } from "./phone/ask";
import { GiftSheet } from "./phone/GiftFields";
import { NeedSheet } from "./phone/NeedSheet";
import { PlanSheet } from "./phone/PlanSheet";
import { NowBody } from "./phone/Player";
import { QueueList } from "./phone/QueueList";
import { SongBox } from "./phone/SongBox";
import "../../styles/dj-remote.css";

/**
 * What the shared phone's 点歌 sheet holds (SharedPhone.tsx): the phones' own songs, playlist and
 * player, as the big screen's (SHARED_BY): its songs the table's (up to the table's limit), its own
 * taken back, 随机 switched.
 */
export default function SharedSongs({ v }: { v: DjView }) {
  const { g, code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const nameOf = useDjNames(zh);
  const ask = useAsk({ v, me: SHARED_BY, g, code, each: DECK.reqMax });
  const [pick, setPick] = useState<string | null>(null);
  const [gift, setGift] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);
  const plan = v.deck.local ? undefined : () => setPlanning(true);
  const find = (id: string | null) => (id ? (ask.line.find((r) => r.id === id) ?? null) : null);
  return (
    <div className="djr is-shared">
      <AskedCard ask={ask} g={g} zh={zh} gift={(r) => setGift(r.id)} />
      <SongBox v={v} g={g} zh={zh} ask={ask} shared plan={plan} />
      <QueueList v={v} me={SHARED_BY} g={g} zh={zh} ask={ask} host open={(r) => setPick(r.id)} plan={plan} />
      <NowBody v={v} me={SHARED_BY} g={g} zh={zh} nameOf={nameOf} />
      <SongSheet r={find(pick)} mine={find(pick)?.by === SHARED_BY} host g={g} zh={zh} close={() => setPick(null)} gift={(r) => setGift(r.id)} />
      <GiftSheet r={find(gift)} g={g} zh={zh} close={() => setGift(null)} />
      <NeedSheet ask={ask} zh={zh} />
      <PlanSheet v={v} g={g} zh={zh} gel={GAME_BY_ID.dj.gel} on={planning} close={() => setPlanning(false)} />
    </div>
  );
}
