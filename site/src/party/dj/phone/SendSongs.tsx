import { Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRoom, useRoomEvent } from "../../../online/RoomContext";
import { useWakeLock } from "../../../lib/wakeLock";
import { AHEAD, decodeGot, encodePiece, fileNumber, PHONE_BYTES_MIN, PIECE_BYTES, SONG_BYTES } from "../../../shared/dj/songwire";
import { SONG_SENT, type SongSent } from "../../../shared/dj/types";
import type { DjView } from "../../../shared/protocol";

/** What the phone says about a song it sent: the TV's word on it, or why it never got there. */
const SAID: Record<SongSent | "big" | "old" | "line" | "quiet", { zh: string; en: string }> = {
  added: { zh: "加进歌单了", en: "On the playlist" },
  kind: { zh: "不是歌也不是视频", en: "Not a song or a video" },
  short: { zh: "太短了，歌要 45 秒以上，视频要 5 秒以上", en: "Too short: songs from 45 seconds, videos from 5" },
  long: { zh: "太长了，歌 15 分钟以内，视频 30 分钟以内", en: "Too long: songs up to 15 minutes, videos up to 30" },
  unreadable: { zh: "电视放不了，可能是加密的会员歌，或者它不认这种视频", en: "The TV can't play it: maybe a protected download, or a kind of video it doesn't know" },
  full: { zh: "电视上放不下更多了", en: "The TV can't take more" },
  there: { zh: "电视上已经有这首，也加进你的歌单了", en: "The TV had it already: on the playlist for you too" },
  big: { zh: "文件太大，超过 200 MB", en: "Too big, over 200 MB" },
  old: { zh: "电视的页面太旧，刷新一下电视再传", en: "The TV's page is out of date. Refresh the TV and send it again" },
  line: { zh: "断线了，没传完，再试一次", en: "The connection dropped before it was sent. Try again" },
  quiet: { zh: "电视没回应，再传一次试试", en: "The TV didn't answer. Try sending it again" },
};
type Said = keyof typeof SAID;

/** files waiting to be sent at most (one at a time) */
const QUEUE_MAX = 20;
/** the biggest file a TV page from before Dec 22 takes */
const OLD_BYTES = 30 * 1024 * 1024;
/** how long the TV may take to listen to a song before the phone gives up waiting */
const ANSWER_MS = 90_000;

const sleep = (ms: number) => new Promise((ok) => window.setTimeout(ok, ms));
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);

/**
 * 打碟 · DJ Booth: songs from this phone, on every phone (Steve on Nov 13: "要允许所有玩家都可以上传
 * 自己的歌上去，不仅是host"; before, the host's 我的歌 alone). Song files on this phone go to the big
 * screen's computer in pieces through the table (nothing kept on the way: songwire.ts), are
 * listened to there, and go on the 歌单 as this player's, played whole when their turn comes. Videos
 * too since Dec 22 (Steve: "我自己上传的MP4视频为什么直接没了"), with their picture.
 */
export function SendSongs({ v, zh }: { v: DjView; zh: boolean }) {
  const { me, room, sendBytes, bytesWaiting, onBytes } = useRoom();
  const L = (x: { zh: string; en: string }) => (zh ? x.zh : x.en);
  const pick = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [now, setNow] = useState<{ name: string; done: number; size: number; listening: boolean } | null>(null);
  const [sent, setSent] = useState<{ key: number; name: string; said: Said }[]>([]);
  const answers = useRef(new Map<number, (r: SongSent) => void>());
  const paced = useRef<{ at: number; bytes: number }[]>([]);
  const busy = useRef(false);
  /** how many pieces of a file the TV says it has */
  const got = useRef(new Map<string, number>());
  const screen = (room?.screens ?? 0) > 0;
  const ended = v.phase === "end";

  useEffect(
    () =>
      onBytes((data) => {
        const x = decodeGot(data);
        if (x) got.current.set(x.id, x.got);
      }),
    [onBytes],
  );
  // (a phone that goes to sleep stops sending)
  useWakeLock(!!now);

  // the TV's word on a song this phone sent
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "song" || e.pid !== me || !e.data) return;
    const r = SONG_SENT[e.data[0]];
    if (r) answers.current.get(e.data[1])?.(r);
  });

  /** A minute's worth already sent (the table takes PHONE_BYTES_MIN a minute from a phone). */
  const overMinute = (more: number) => {
    const t = Date.now();
    paced.current = paced.current.filter((x) => t - x.at < 60_000);
    return paced.current.reduce((n, x) => n + x.bytes, 0) + more > PHONE_BYTES_MIN * 0.9;
  };

  /** One file: its pieces as the line takes them, then the TV's word on it. */
  const sendOne = async (f: File): Promise<Said> => {
    if (f.size > SONG_BYTES) return "big";
    if (f.size < 1) return "kind";
    const id = newId();
    const num = fileNumber(id);
    const n = Math.ceil(f.size / PIECE_BYTES);
    let old = false;
    const answer = new Promise<SongSent>((ok) => answers.current.set(num, ok));
    try {
      setNow({ name: f.name, done: 0, size: f.size, listening: false });
      for (let i = 0; i < n; i++) {
        const bytes = new Uint8Array(await f.slice(i * PIECE_BYTES, Math.min(f.size, (i + 1) * PIECE_BYTES)).arrayBuffer());
        // the line takes a megabyte at a time, the table a minute's worth, and the TV a few pieces
        // more than it has said it got
        for (let t = 0; bytesWaiting() > 1_000_000 || overMinute(bytes.length) || (!old && i >= (got.current.get(id) ?? 0) + AHEAD); t++) {
          if (t > 900) return "line";
          if (t > 80 && i >= AHEAD && !got.current.has(id)) {
            // (not a word: a TV whose page is from before Dec 22. It takes songs, not big files)
            if (f.size > OLD_BYTES) return "old";
            old = true;
          }
          await sleep(t < 5 ? 20 : 100);
        }
        if (!sendBytes(encodePiece({ id, i, n, size: f.size, name: f.name.slice(0, 200), type: f.type.slice(0, 80) }, bytes))) return "line";
        paced.current.push({ at: Date.now(), bytes: bytes.length });
        setNow({ name: f.name, done: Math.min(f.size, (i + 1) * PIECE_BYTES), size: f.size, listening: false });
      }
      setNow({ name: f.name, done: f.size, size: f.size, listening: true });
      return await Promise.race([answer, sleep(ANSWER_MS).then(() => "quiet" as const)]);
    } finally {
      answers.current.delete(num);
      got.current.delete(id);
    }
  };

  useEffect(() => {
    if (busy.current || !queue.length) return;
    busy.current = true;
    const f = queue[0];
    void sendOne(f).then((said) => {
      setSent((l) => [...l.slice(-4), { key: Math.random(), name: f.name, said }]);
      setNow(null);
      busy.current = false;
      setQueue((q) => q.slice(1));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue]);

  const pct = now ? Math.round((100 * now.done) / Math.max(1, now.size)) : 0;
  const more = Math.max(0, queue.length - 1);

  return (
    <section className="djr-send" aria-label={zh ? "手机里的歌和视频" : "Songs and videos on this phone"}>
      <button type="button" className="djr-way" disabled={!screen || ended || queue.length >= QUEUE_MAX} onClick={() => pick.current?.click()}>
        <Upload size={22} aria-hidden="true" />
        <span>
          {zh ? "传手机里的歌或视频" : "Send a song or a video"}
          <small>
            {!screen
              ? zh
                ? "电视开着的时候才能传"
                : "Once the TV is on"
              : now
                ? now.listening
                  ? zh
                    ? `传到了，电视正在看：${now.name}`
                    : `It's there. The TV is reading it: ${now.name}`
                  : zh
                    ? `正在传 ${pct}%，先别关这一页：${now.name}`
                    : `Sending ${pct}%, keep this page open: ${now.name}`
                : zh
                  ? "MP3、MP4 都行。只存在电视上，7 天后自动清掉"
                  : "MP3 or MP4. Kept only on the TV, gone after 7 days"}
            {now && more > 0 && (zh ? `，还有 ${more} 首` : `, ${more} more`)}
          </small>
        </span>
      </button>
      <input
        ref={pick}
        type="file"
        multiple
        hidden
        accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.mp4,.m4v,.mov,.webm"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) setQueue((q) => [...q, ...files].slice(0, QUEUE_MAX));
        }}
      />
      {sent.length > 0 && (
        <ul className="djr-send-done" role="status">
          {sent.map((s) => (
            <li key={s.key} className={s.said === "added" || s.said === "there" ? "is-ok" : ""}>
              <span>{s.name}</span>
              <span>{L(SAID[s.said])}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
