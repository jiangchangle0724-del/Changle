// After the meal: three taps, one question at a time, under ten seconds (/eat/r/1234/rate). A tap is the
// answer and brings the next question; the last one sends it (2026-12-21: no button to look for).
import { Frown, Meh, Smile } from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Rating } from "../../engine";
import { Mascot, type Face } from "../art/mascot";
import { t } from "../i18n";
import { buzz, play } from "../motion";
import { api } from "../net";
import { identity, prefs } from "../prefs";
import { toast } from "../store";
import { Btn, TopBar } from "./common";

interface Info {
  exists: boolean;
  winner?: string;
  ratings?: { n: number; liked: number };
}
type Answers = Partial<Rating>;

const FACES = { up: Smile, mid: Meh, down: Frown } as const;

export function Rate({ code, home }: { code: string; home: () => void }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [got, setGot] = useState<Answers>({});
  const [busy, setBusy] = useState(false);
  const [sentNow, setSent] = useState(false);
  const sent = sentNow || (!!info?.winner && prefs.rated(code, info.winner));
  const load = () => api<Info>(`/api/rooms/${code}`).then((r) => setInfo(r.data));
  useEffect(() => void load(), [code]);
  const host = useRef<HTMLSpanElement>(null);

  const submit = async (rating: Answers) => {
    setBusy(true);
    const res = await api<{ ok?: boolean }>(`/api/rooms/${code}/rate`, { method: "POST", body: JSON.stringify({ cid: identity().cid, ...rating }) });
    setBusy(false);
    // Already rated counts as done: the table answers 409 for this phone's second rating. A table
    // that answers 410 has nothing left to rate, or as many ratings as people.
    const done = res.ok || res.status === 409;
    if (!done) return toast(t(res.status === 410 ? "rateClosed" : "offline"));
    if (info?.winner) prefs.markRated(code, info.winner);
    setSent(true);
    void load();
  };
  const say = (a: Answers) => {
    const next = { ...got, ...a };
    setGot(next);
    buzz(8);
    if (host.current) play(host.current, "hop");
    if (next.overall !== undefined && next.liked !== undefined && next.wait !== undefined) void submit(next);
  };
  const step = got.overall === undefined ? 0 : got.liked === undefined ? 1 : 2;
  const face: Face = !info ? "think" : !info.exists || !info.winner ? "oops" : sent || got.overall === "up" ? "yum" : got.overall === "down" ? "oops" : "hi";
  const back = () => setGot(step === 2 ? { overall: got.overall } : {});

  return (
    <main class="page rate">
      <TopBar title="title" home={home} back={!sent && step > 0 && !busy ? back : undefined} />
      <div class="say-page">
        <span class="rate-host" ref={host} aria-hidden="true"><Mascot face={face} /></span>
        {!info ? <h2 role="status">{t("connecting")}</h2>
          : !info.exists ? <h2 role="alert">{t("noRoom")}</h2>
          : !info.winner ? <h2 role="status">{t("rateNotYet")}</h2>
          : sent ? (
            <>
              <h2 role="status">{t("thanks")}</h2>
              <p>{t("thanksWhy")}</p>
            </>
          ) : (
            <section class="rate-ask" key={step} aria-live="polite">
              <p>{info.winner}</p>
              <h2>{t(step === 0 ? "overall" : step === 1 ? "likedQ" : "waitedQ")}</h2>
              {step === 0 ? (
                <div class="rate-faces">
                  {(["up", "mid", "down"] as const).map((o) => {
                    const Icon = FACES[o];
                    return <button key={o} type="button" class={`rate-face ${o} press`} data-rate={o} onClick={() => say({ overall: o })}><Icon aria-hidden="true" /><span>{t(`rate_${o}`)}</span></button>;
                  })}
                </div>
              ) : step === 1 ? (
                <div class="two">
                  <Btn wide class="rate-yes" onClick={() => say({ liked: true })}>{t("yes")}</Btn>
                  <Btn wide class="rate-no" onClick={() => say({ liked: false })}>{t("no")}</Btn>
                </div>
              ) : (
                <div class="minutes four">
                  {([0, 15, 30, 45] as const).map((w) => (
                    <button key={w} type="button" class="minute press" data-waited={w} disabled={busy} aria-label={w ? t("minutesN", { n: w === 45 ? "45+" : w }) : t("waited0")} onClick={() => say({ wait: w })}>
                      <b>{w === 45 ? "45+" : w}</b>{t("minutesUnit")}
                    </button>
                  ))}
                </div>
              )}
              <ol class="pips" aria-hidden="true">{[0, 1, 2].map((i) => <li key={i} class={i < step ? "done" : i === step ? "now" : undefined} />)}</ol>
            </section>
          )}
        {info && (sent || !info.winner) && <Btn kind="primary" onClick={home}>{t("home")}</Btn>}
        {info?.ratings && info.ratings.n > 0 && <p class="small">{t("tableScore", { n: info.ratings.liked, m: info.ratings.n })}</p>}
      </div>
    </main>
  );
}
