/**
 * DJ 配歌 on the big screen (Dec 21): someone had the DJ pick tonight's list, and the room sees it: its
 * name, whose idea it was, what the DJ has to say about it (out loud too: announce.ts), its records dealt
 * out like a hand of cards, for a few seconds. Once a list, and not for one from before this screen opened.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { useRoom } from "../../../online/RoomContext";
import type { Plan } from "../../../shared/dj/plan";
import { SHARED_BY } from "../../../shared/dj/types";
import type { DjView } from "../../../shared/protocol";
import { Cover } from "../art";
import { Toy } from "../toys";

const SHOW_MS = 7000;
/** About how wide a name is, in its own letters' height: a long one is set smaller, on one line. */
const wide = (name: string) => Array.from(name).reduce((w, c) => w + (/\p{Script=Han}|[，。！？、]/u.test(c) ? 1 : 0.68), 0);

export function PlanCard({ v, zh, nameOf }: { v: DjView; zh: boolean; nameOf: (pid: string) => string }) {
  const { now } = useRoom();
  const p = v.plan;
  const [up, setUp] = useState<Plan | null>(null);
  useEffect(() => {
    if (!p?.at) return;
    const left = SHOW_MS - (now() - p.at);
    if (left < 2500) return;
    // (its first song may be up next already: it's in the hand too)
    const first = v.deck.up;
    setUp({ ...p, songs: [...(first?.plan && first.yt ? [[first.yt, first.text ?? "", first.artist ?? ""] as [string, string, string]] : []), ...p.songs] });
    const t = window.setTimeout(() => setUp(null), left);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.at]);
  if (!up) return null;
  const n = Math.min(8, up.songs.length);
  const name = (up.name && (zh ? up.name.zh : up.name.en)) || (zh ? "DJ 给今晚配的" : "The DJ's list for tonight");
  return (
    <div className="tvx-plan" role="status" style={{ "--n": n, "--ms": `${SHOW_MS}ms` } as CSSProperties}>
      <div className="tvx-plan-hand" aria-hidden="true">
        {up.songs.slice(0, n).map(([yt, t], i) => (
          <span key={yt} style={{ "--i": i } as CSSProperties}>
            <Cover yt={yt} name={t} />
          </span>
        ))}
      </div>
      <p>
        <Toy name="crate" />
        <span>
          <small>{up.by === SHARED_BY ? (zh ? "今晚的歌单" : "Tonight's list") : zh ? `${nameOf(up.by)} 让 DJ 配的歌单` : `${nameOf(up.by)} had the DJ pick`}</small>
          <b style={{ "--w": wide(name) } as CSSProperties}>{name}</b>
          <em>{(up.say && (zh ? up.say.zh : up.say.en)) || (zh ? "扫码点歌的先放" : "Scan and pick one: yours goes first")}</em>
        </span>
      </p>
    </div>
  );
}
