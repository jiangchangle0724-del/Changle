/**
 * 打碟 · 歌单 on a phone (Dec 21): the songs coming up, their pictures and whose they are; a tap on one
 * of theirs (any, for the host) opens what can be done with it, a swipe to the left takes it off, with
 * a moment to put it back; 随机; then the songs played tonight, each a tap to ask for again.
 */
import { ExternalLink, Gift, ListMusic, Mic, MoreHorizontal, RotateCcw, Settings2, Shuffle, Trash2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import type { DjView, ReqView } from "../../../shared/protocol";
import { haptic } from "../../../lib/sfx";
import { Cover } from "../art";
import { Toy } from "../toys";
import { djBy } from "../deck/words";
import { useDjNames } from "../names";
import type { Ask, G } from "./ask";
import { SongRow } from "./SongBox";

/** how far (of its width) or how fast (px a ms) a row goes to be taken off */
const FAR = 0.38;
const FAST = 0.55;

const nameOfSong = (r: ReqView, zh: boolean) => r.text ?? (r.yt ? (zh ? "一首 YouTube 上的歌" : "A song from YouTube") : zh ? "一首歌" : "A song");

function Row({ r, n, me, host, zh, open, off }: { r: ReqView; n: number; me: string; host: boolean; zh: boolean; open: (r: ReqView) => void; off: (r: ReqView) => void }) {
  const { room } = useRoom();
  const nameOf = useDjNames(zh);
  const seat = room?.seats.find((s) => s.id === r.by);
  const mine = r.by === me && !r.auto;
  const can = mine || host;
  const el = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; id: number; on: boolean; at: number; last: { x: number; t: number }[] } | null>(null);
  const moved = useRef(false);
  const place = (x: number, ms = 0) => {
    const s = el.current;
    if (!s) return;
    s.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.32,0.72,0,1)` : "none";
    s.style.transform = x ? `translateX(${x}px)` : "";
  };
  const down = (e: PointerEvent) => {
    if (!can || e.button) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, at: 0, last: [{ x: e.clientX, t: e.timeStamp }] };
    moved.current = false;
  };
  const move = (e: PointerEvent) => {
    const g = drag.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    if (!g.on) {
      if (Math.abs(e.clientY - g.y) > 10 && Math.abs(e.clientY - g.y) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      if (Math.abs(dx) < 10) return;
      g.on = true;
      moved.current = true;
      el.current?.setPointerCapture(e.pointerId);
    }
    g.last = [...g.last.filter((p) => e.timeStamp - p.t < 90), { x: e.clientX, t: e.timeStamp }];
    // (to the right there's nothing: it gives a little and no more)
    g.at = dx < 0 ? dx : dx * 0.18;
    place(g.at);
  };
  const up = (e: PointerEvent) => {
    const g = drag.current;
    drag.current = null;
    if (!g?.on) return;
    const w = el.current?.clientWidth ?? 300;
    const a = g.last[0];
    const speed = (e.clientX - a.x) / Math.max(1, e.timeStamp - a.t);
    if (g.at < 0 && (-g.at > w * FAR || speed < -FAST) && e.type !== "pointercancel") {
      place(-w * 1.05, 180);
      haptic(15);
      window.setTimeout(() => off(r), 160);
    } else place(0, 260);
  };
  const tag = r.sing ? "sing" : r.bday || r.to ? "gift" : null;
  return (
    <li className={`djr-q${n === 0 ? " is-next" : ""}${mine ? " is-mine" : ""}`}>
      {can && (
        <span className="djr-q-off" aria-hidden="true">
          <Trash2 size={22} />
        </span>
      )}
      <div ref={el} className="djr-q-row" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <button type="button" className="djr-q-main" disabled={!can} onClick={() => !moved.current && open(r)}>
          <span className="djr-q-n tabular">{n === 0 ? <ListMusic size={18} aria-hidden="true" /> : n + 1}</span>
          <Cover yt={r.yt} name={nameOfSong(r, zh)} />
          <span className="djr-song-text">
            <span className="djr-song-t">{nameOfSong(r, zh)}</span>
            <span className="djr-q-by">
              {seat && <SeatFace seat={seat} size={20} />}
              <span>{r.auto ? djBy(r, zh) : mine ? (zh ? "你点的" : "Yours") : nameOf(r.by)}</span>
              {tag === "sing" && <Mic size={15} aria-label={zh ? "要唱" : "sings it"} />}
              {tag === "gift" && <Gift size={15} aria-label={zh ? "点给人的" : "dedicated"} />}
              {(r.to || r.bday) && <em>{r.to ?? (zh ? "生日" : "birthday")}</em>}
              {r.out && (
                <em>
                  <ExternalLink size={13} aria-hidden="true" /> {zh ? "在 YouTube 里放" : "plays on YouTube"}
                </em>
              )}
            </span>
          </span>
          {can && <MoreHorizontal size={22} aria-hidden="true" />}
        </button>
      </div>
    </li>
  );
}

/**
 * DJ 配歌 (Dec 21): what plays when nobody's song waits: the DJ's list for tonight, each a tap to ask for
 * as one's own (it comes sooner), or the button that has one picked.
 */
function PlanPart({ v, me, g, zh, ask, host, plan }: { v: DjView; me: string; g: G; zh: boolean; ask: Ask; host: boolean; plan: () => void }) {
  const p = v.plan;
  if (v.phase === "end" || v.deck.local) return null;
  if (!p?.songs.length)
    return (
      <button type="button" className="djr-way djr-plan-way" onClick={plan}>
        <Toy name="crate" />
        <span>
          {zh ? "让 DJ 配一份歌单" : "Have the DJ pick a list"}
          <small>{zh ? "说一句今晚什么局，没人点歌的时候就放它" : "Say what tonight is like. It plays when nobody's asked for a song"}</small>
        </span>
      </button>
    );
  return (
    <section className="djr-planned">
      <header>
        <Toy name="crate" />
        <h3>
          {(p.name && (zh ? p.name.zh : p.name.en)) || (zh ? "DJ 配的歌单" : "The DJ's list")}
          <small>{zh ? `没人点歌时放，${p.songs.length} 首` : `${p.songs.length} songs between requests`}</small>
        </h3>
        <button type="button" className="djr-head-btn" onClick={plan}>
          {zh ? "换一份" : "Change"}
        </button>
      </header>
      <ul className="djr-songs">
        {p.songs.map(([yt, t, a]) => (
          <SongRow key={yt} p={{ t, a, yt }} ask={ask} zh={zh} />
        ))}
      </ul>
      {(p.by === me || host) && (
        <button
          type="button"
          className="djr-turn"
          onClick={() => {
            haptic(12);
            g("unplan");
          }}
        >
          <Trash2 size={18} aria-hidden="true" />
          {zh ? "不放这份了" : "Drop this list"}
        </button>
      )}
    </section>
  );
}

export function QueueList({ v, me, g, zh, ask, host, open, settings, go, plan }: { v: DjView; me: string; g: G; zh: boolean; ask: Ask; host: boolean; open: (r: ReqView) => void; settings?: () => void; go?: () => void; plan?: () => void }) {
  const nameOf = useDjNames(zh);
  const [gone, setGone] = useState<ReqView | null>(null);
  const timer = useRef(0);
  const off = (r: ReqView) => {
    g("unreq", { id: r.id });
    setGone(r);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setGone(null), 6000);
  };
  const line = ask.line;
  const cur = v.deck.song ? v.deck.heard.at(-1)?.id : null;
  // (each song played tonight once, the latest first; the one on now is up in the player)
  const seen = new Set<string>();
  const played = [...v.deck.heard]
    .reverse()
    .filter((r) => r.id !== cur && (r.yt || r.song !== undefined || r.local))
    .filter((r) => {
      const k = r.yt ?? r.local ?? String(r.song);
      return !seen.has(k) && !!seen.add(k);
    });
  return (
    <div className="djr-queue">
      <header className="djr-head">
        <h2>
          {zh ? "接下来" : "Up next"}
          {line.length > 0 && <span className="tabular">{line.length}</span>}
        </h2>
        {line.length > 1 && (
          <button
            type="button"
            className="djr-head-btn"
            aria-pressed={v.shuffle}
            onClick={() => {
              haptic(8);
              g("shuffle", { on: !v.shuffle });
            }}
          >
            <Shuffle size={18} aria-hidden="true" />
            {zh ? "随机" : "Shuffle"}
          </button>
        )}
        {settings && (
          <button type="button" className="djr-head-btn" onClick={settings}>
            <Settings2 size={18} aria-hidden="true" />
            {zh ? "派对设置" : "Settings"}
          </button>
        )}
      </header>
      {line.length ? (
        <ol className="djr-qs">
          {line.map((r, n) => (
            <Row key={r.id} r={r} n={n} me={me} host={host} zh={zh} open={open} off={off} />
          ))}
        </ol>
      ) : (
        <button type="button" className="djr-empty" onClick={go}>
          <span className="djr-empty-art" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <b>{zh ? "歌单空着" : "Nothing lined up"}</b>
          <span>{v.autoNext !== false ? (zh ? "点几首吧。没人点的话，DJ 自己挑" : "Ask for a few. If nobody does, the DJ picks") : zh ? "点几首吧，一首接一首放" : "Ask for a few: they play one after another"}</span>
        </button>
      )}
      {gone && (
        <div className="djr-undo" role="status">
          <span>{zh ? `拿掉了《${nameOfSong(gone, zh)}》` : `Took off ${nameOfSong(gone, zh)}`}</span>
          {gone.by === me && (gone.yt || gone.song !== undefined) && (
            <button
              type="button"
              onClick={() => {
                window.clearTimeout(timer.current);
                ask.add({ t: gone.text ?? "", a: gone.artist ?? "", ...(gone.yt ? { yt: gone.yt } : {}), ...(gone.song !== undefined ? { song: gone.song } : {}), ...(gone.sing ? { ktv: true } : {}) });
                setGone(null);
              }}
            >
              {zh ? "放回去" : "Put back"}
            </button>
          )}
        </div>
      )}
      {plan && <PlanPart v={v} me={me} g={g} zh={zh} ask={ask} host={host} plan={plan} />}
      {played.length > 0 && (
        <section className="djr-played">
          <h3>{zh ? "今晚放过的" : "Played tonight"}</h3>
          <ul>
            {played.map((r) => {
              const at = ask.inLine({ t: r.text ?? "", a: r.artist ?? "", yt: r.yt, song: r.song, local: r.local });
              return (
                <li key={r.id}>
                  <Cover yt={r.yt} name={nameOfSong(r, zh)} />
                  <span className="djr-song-text">
                    <span className="djr-song-t">{nameOfSong(r, zh)}</span>
                    <span className="djr-song-a">{r.auto ? djBy(r, zh) : zh ? `${nameOf(r.by)} 点的` : `${nameOf(r.by)}'s`}</span>
                  </span>
                  <button type="button" className="djr-again" disabled={!!at || ask.shut} onClick={() => ask.add({ t: r.text ?? "", a: r.artist ?? "", yt: r.yt, song: r.song, again: r.id })}>
                    <RotateCcw size={18} aria-hidden="true" />
                    {at ? (zh ? "在歌单里" : "In line") : zh ? "再来一遍" : "Again"}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
