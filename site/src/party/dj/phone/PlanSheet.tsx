/**
 * 打碟 · DJ 配歌 (Dec 21): say what tonight's like, in a few words or a few taps, and the DJ has eight
 * songs for it: a look at them, any put back, another go, and they play whenever nobody's song waits.
 * The one place on the page where a party starts itself: a host with their hands full says "爸妈也在，
 * 先吃饭再唱 K", and the night has music.
 */
import { ChevronRight, Crown, Mic, RotateCw, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DJ_MOODS, inSeason } from "../../../shared/dj/moods";
import { PLAN } from "../../../shared/dj/plan";
import type { DjView } from "../../../shared/protocol";
import { haptic } from "../../../lib/sfx";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { Sheet } from "../../../ui/Sheet";
import { Cover } from "../art";
import { BigToy, Toy } from "../toys";
import type { G } from "./ask";
import { pickPlan, type Picked } from "./plan";
import { useSpeech } from "./speech";

type Tap = { toy: string; zh: string; en: string };
/** who's there and what for, a tap each (the words go to the DJ as they are) */
const TAPS: Tap[] = [
  { toy: "cheers", zh: "老朋友聚会", en: "Old friends" },
  { toy: "tape", zh: "爸妈也在", en: "Parents are here" },
  { toy: "family", zh: "有小朋友", en: "Kids around" },
  { toy: "guitar", zh: "老外朋友", en: "Everyone sings in English" },
  { toy: "eat", zh: "边吃边聊", en: "Dinner and talk" },
  { toy: "mic", zh: "一起唱 K", en: "Karaoke together" },
  { toy: "speaker", zh: "跳起来", en: "Dancing" },
  { toy: "cake", zh: "有人过生日", en: "Someone's birthday" },
  { toy: "taxi", zh: "粤语歌", en: "Cantonese songs" },
  { toy: "lightstick", zh: "K-pop", en: "K-pop" },
];
/** (first while it's on) */
const DAYS: Record<string, Tap> = {
  xmas: { toy: "xmas", zh: "过圣诞", en: "Christmas" },
  nye: { toy: "nye", zh: "跨年夜", en: "New Year's Eve" },
  cny: { toy: "cny", zh: "过年", en: "Lunar New Year" },
};
/** the covers that riffle past while the DJ looks: long enough to be seen, never in the way of the answer */
const LOOK_MS = 900;

export function PlanSheet({ v, g, zh, gel, on, close, sent }: { v: DjView; g: G; zh: boolean; gel?: string; on: boolean; close: () => void; sent?: () => void }) {
  const { lang } = useStore();
  const [taps, setTaps] = useState<string[]>([]);
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<Picked | null>(null);
  const job = useRef<AbortController | null>(null);
  // (opened again: a new question; what was said stays, for another go at it)
  useEffect(() => {
    if (on) setGot(null);
    else {
      job.current?.abort();
      setBusy(false);
    }
  }, [on]);
  useEffect(() => () => job.current?.abort(), []);
  const [list] = useState(() => {
    const d = new Date();
    return [...DJ_MOODS.filter((m) => m.from !== undefined && inSeason(m, d.getMonth() + 1, d.getDate())).map((m) => DAYS[m.key]), ...TAPS];
  });
  const speech = useSpeech(zh, (words) => setOwn((w) => Array.from(w.trim() ? `${w.trim()}${zh ? "，" : ", "}${words}` : words).slice(0, PLAN.max).join("")), true);
  const said = [...list.filter((t) => taps.includes(t.toy)).map((t) => (zh ? t.zh : t.en)), own.trim()].filter(Boolean).join(zh ? "，" : ", ");
  const words = Array.from(said).slice(0, PLAN.max).join("");
  const ready = Array.from(words).length >= PLAN.min;

  const go = () => {
    if (!ready || busy) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    haptic(15);
    setBusy(true);
    setGot(null);
    job.current?.abort();
    const mine = new AbortController();
    job.current = mine;
    void Promise.all([pickPlan(v, words, zh, mine.signal), new Promise((ok) => window.setTimeout(ok, LOOK_MS))])
      .then(([p]) => {
        if (mine.signal.aborted) return;
        haptic([12, 40, 24]);
        setGot(p);
      })
      .catch(() => {})
      .finally(() => job.current === mine && setBusy(false));
  };
  const play = () => {
    if (!got) return;
    haptic([15, 50, 30]);
    g("plan", { songs: got.songs, ...(got.name ? { name: [got.name.zh, got.name.en] } : {}), ...(got.say ? { say: [got.say.zh, got.say.en] } : {}) });
    sent?.();
    close();
  };

  const name = got?.name ? (zh ? got.name.zh : got.name.en) : null;
  const footer = busy ? undefined : got ? (
    <div className="djr-plan-go">
      <span>
        <Button tone="quiet" size="lg" icon={RotateCw} onClick={go}>
          {zh ? "换一份" : "Again"}
        </Button>
        <Button tone="primary" size="lg" block onClick={play}>
          {zh ? "就放这些" : "Play these"}
        </Button>
      </span>
      {/* (Steve on Dec 22: what an AI does is the members'. Everyone has the list the rules pick) */}
      {got.why === "member" ? (
        <a className="djr-plan-vip" href="/member" target="_blank" rel="noopener">
          <Crown size={18} aria-hidden="true" />
          {zh ? "这份照关键词配的，会员由 AI 来挑" : "Picked by your words. For members, an AI picks"}
          <ChevronRight size={18} aria-hidden="true" />
        </a>
      ) : (
        <p>{got.why ? (zh ? "AI 这会儿没回应，这份是照关键词配的" : "The AI didn't answer: this one goes by your words") : zh ? "AI 配的" : "Picked by AI"}</p>
      )}
    </div>
  ) : (
    <div className="djr-plan-go">
      <Button tone="primary" size="lg" block icon={Sparkles} disabled={!ready} onClick={go}>
        {zh ? `DJ 来配 ${PLAN.songs} 首` : `Pick me ${PLAN.songs} songs`}
      </Button>
      <p>{zh ? "说一句就配好，会员由 AI 来挑" : "Say it and it's done. For members, an AI picks"}</p>
    </div>
  );

  return (
    <Sheet open={on} onClose={close} lang={lang} title={got ? (name ?? (zh ? "DJ 给今晚配的" : "The DJ's list for tonight")) : zh ? "今晚什么局？" : "What's tonight like?"} gel={gel} footer={footer}>
      {busy ? (
        <Looking zh={zh} />
      ) : got ? (
        <Got got={got} zh={zh} off={(yt) => setGot({ ...got, songs: got.songs.filter((s) => s[0] !== yt) })} />
      ) : (
        <div className="djr-plan">
          <div className="djr-plan-say">
            <textarea
              rows={2}
              value={own}
              maxLength={PLAN.max}
              placeholder={zh ? "说一句就行，比如：先吃饭再唱 K" : "Like: dinner first, then karaoke"}
              aria-label={zh ? "今晚什么局" : "What tonight is like"}
              enterKeyHint="go"
              onChange={(e) => setOwn(e.target.value.replace(/\n+/g, " "))}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                go();
              }}
            />
            {speech.can && (
              <button type="button" className={`djr-search-btn is-mic${speech.on ? " is-on" : ""}`} onClick={speech.toggle} aria-pressed={speech.on} aria-label={zh ? "说一句" : "Say it"}>
                <Mic size={22} aria-hidden="true" />
              </button>
            )}
          </div>
          {speech.on && (
            <p className="djr-hear" role="status">
              <i aria-hidden="true" />
              {speech.heard || (zh ? "说吧，今晚都有谁，想怎么玩" : "Go on: who's there, what's the plan")}
            </p>
          )}
          <div className="djr-chips" role="group" aria-label={zh ? "点几个也行" : "Or tap a few"}>
            {list.map((t) => (
              <button
                key={t.toy}
                type="button"
                className="djr-chip djr-tap"
                aria-pressed={taps.includes(t.toy)}
                onClick={() => {
                  haptic(8);
                  setTaps((x) => (x.includes(t.toy) ? x.filter((k) => k !== t.toy) : [...x, t.toy]));
                }}
              >
                <Toy name={t.toy} />
                {zh ? t.zh : t.en}
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** What the DJ came back with: the covers dealt out, what the DJ will say, and each song, to leave out if it isn't for tonight. */
function Got({ got, zh, off }: { got: Picked; zh: boolean; off: (yt: string) => void }) {
  const n = got.songs.length;
  return (
    <div className="djr-plan">
      <div className="djr-fan" aria-hidden="true" style={{ "--n": n } as CSSProperties}>
        {got.songs.map(([yt, t], i) => (
          <span key={yt} style={{ "--i": i } as CSSProperties}>
            <Cover yt={yt} name={t} />
          </span>
        ))}
      </div>
      {got.say && <p className="djr-plan-line">{zh ? `“${got.say.zh}”` : `“${got.say.en}”`}</p>}
      <p className="djr-plan-note" role="status">
        {zh ? `${n} 首，没人点歌的时候放。谁点歌，谁先` : `${n} songs, for when nobody's asked for one. Anyone's pick goes first`}
      </p>
      <ul className="djr-songs">
        {got.songs.map(([yt, t, a]) => (
          <li key={yt} className="djr-plan-row">
            <Cover yt={yt} name={t} />
            <span className="djr-song-text">
              <span className="djr-song-t">{t}</span>
              <span className="djr-song-a">{a}</span>
            </span>
            {n > 1 && (
              <button
                type="button"
                className="djr-plan-off"
                aria-label={zh ? `不要《${t}》` : `Leave out ${t}`}
                onClick={() => {
                  haptic(8);
                  off(yt);
                }}
              >
                <X size={20} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The DJ going through the crate: sleeves flipping past (still, with reduced motion). */
function Looking({ zh }: { zh: boolean }) {
  return (
    <div className="djr-looking" role="status">
      <span className="djr-crate" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ "--i": i } as CSSProperties} />
        ))}
        <BigToy name="crate" />
      </span>
      <b>{zh ? "DJ 在翻唱片…" : "Going through the crate…"}</b>
    </div>
  );
}
