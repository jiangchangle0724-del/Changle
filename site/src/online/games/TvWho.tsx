import { useEffect, useRef, useState, type ReactNode } from "react";
import { isFamily } from "../../data/prompts";
import { PromptDeck, Stamp } from "../../games/PromptCard";
import { PromptSay } from "../../games/PromptSay";
import { Bag, ClosedCard, WhoCard, WhoCover, type Bagged } from "../../games/WhoCard";
import { reduced } from "../../lib/anim";
import { sfx } from "../../lib/sfx";
import type { HuntView, PromptsView, SeatView } from "../../shared/protocol";
import { PROMPTS_FLIP, promptsFlips } from "../../shared/prompts";
import { WHO_SHAKE } from "../../shared/whodid";
import { usePenaltyText } from "../../store";
import { FacesIn, joinNames, RoundTag, TvClock, TvLineup, TvShow, useArrivals, useConfetti, useLang, useSeats, type PersonState } from "../../tv/show";
import { Figure } from "../../components/Figure";

const GUESS_MS = 60_000;

/** Confetti over the stage it stands on, each time `n` goes up (not for what it was when this stage was set). */
function Pop({ n, x, y }: { n: number; x: number; y: number }) {
  const fire = useConfetti();
  const shoot = useRef(fire);
  shoot.current = fire;
  const last = useRef(n);
  useEffect(() => {
    if (n !== last.current) shoot.current({ x, y });
    last.current = n;
  }, [n, x, y]);
  return null;
}

/**
 * 谁干的 on the big screen: a paper bag over the head of everyone who has handed something in; then each one, as
 * large as it goes, with whoever did it standing on it in their bag. Everyone stands under it all the while. When
 * the phones have pointed, each one's face goes under whoever they picked, the bag shakes, and it comes off, or
 * it doesn't: then whoever nobody pointed at is still in the light.
 */
export function TvWho({ v, h, sound }: { v: PromptsView; h: HuntView; sound: boolean }) {
  const { zh, tx } = useLang();
  const lang = zh ? "zh" : "en";
  const { players, seat, name } = useSeats();
  const pen = usePenaltyText();
  const [pops, setPops] = useState(0);
  const family = isFamily(v.packs ?? []);
  const n = players.length;
  const names = (ids: readonly string[]) => joinNames(ids.map((id) => name(id)), zh);
  const say = useRef(sound);
  say.current = sound;

  // a rustle for each bag, a pop for each one who has pointed
  useArrivals(h.phase === "hand" ? h.gave : [], sound, () => sfx.sit(1, 0.9));
  useArrivals(h.phase === "guess" ? v.answered : [], sound);

  /* ---------- the reveal, in step with the phones (NetWho.tsx) ---------- */

  const told = h.phase === "told";
  const verdict = told ? h.verdict : null;
  const [turned, setTurned] = useState(told ? n : 0);
  const [step, setStep] = useState<"turning" | "shaking" | "out" | "stamped">(told ? "stamped" : "turning");
  const before = useRef(told);
  useEffect(() => {
    const was = before.current;
    before.current = told;
    if (!told) {
      setTurned(0);
      setStep("turning");
      return;
    }
    if (was) return;
    const still = reduced();
    const flips = still ? 0 : promptsFlips(n);
    const hold = still ? 500 : WHO_SHAKE;
    if (still) setTurned(n);
    const timers = still
      ? []
      : Array.from({ length: n }, (_, i) =>
          window.setTimeout(() => {
            setTurned(i + 1);
            if (say.current) sfx.pluck(4 + (i % 6), 0.8);
          }, 260 + i * PROMPTS_FLIP),
        );
    timers.push(
      window.setTimeout(() => {
        if (still) return;
        setStep("shaking");
        if (say.current) sfx.drumroll(WHO_SHAKE / 1000);
      }, flips + 80),
      window.setTimeout(() => setStep("out"), flips + hold),
      window.setTimeout(() => {
        setStep("stamped");
        if (say.current) sfx.stamp(1);
      }, flips + hold + 520),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // (someone sitting down mid-reveal doesn't start it over)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [told]);
  const out = step === "out" || step === "stamped";
  const by = out ? (verdict?.by ?? null) : null;
  const bag: Bagged = !told || step === "turning" ? "on" : step === "shaking" ? "shaking" : by ? "off" : "kept";
  // off it comes (at once, or once they own up), or it stays
  const open = told && out;
  const quiet = useRef(open);
  useEffect(() => {
    if (!open) {
      quiet.current = false;
      return;
    }
    // (a screen that opens after the fact only shows it)
    if (quiet.current) return;
    if (by) {
      if (say.current) sfx.reveal();
      setPops((k) => k + 1);
    } else if (say.current) sfx.sadTrombone(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, by]);
  useEffect(() => {
    if (h.phase !== "over") return;
    if (say.current) sfx.crown();
    setPops((k) => k + 1);
  }, [h.phase]);

  const tag = <RoundTag>{h.phase === "guess" || told ? tx(`谁干的 · ${h.n} / ${h.n + h.left}`, `Who did it? · ${h.n} of ${h.n + h.left}`) : tx("谁干的", "Who did it?")}</RoundTag>;
  const big = n <= 4 ? 160 : n <= 6 ? 186 : 200;
  const row = "tvpr-line-up is-long";
  const line = (state: (s: SeatView, i: number) => PersonState, more?: (s: SeatView, i: number) => { badge?: ReactNode; under?: ReactNode }) => (
    <TvLineup people={players.map((s, i) => ({ seat: s, state: state(s, i), under: <span className="tvpr-from" />, ...more?.(s, i) }))} big={big} className={row} />
  );
  const says = (head: ReactNode, small?: ReactNode, key?: string) => (
    <div className="tvpr-says" key={key}>
      <h1 className="tvpr-verdict tabular"><PromptSay lang={lang}>{head}</PromptSay></h1>
      {small && <p className="tvpr-line"><PromptSay lang={lang}>{small}</PromptSay></p>}
    </div>
  );
  const room = "tvpr has-hands is-votes is-who";

  if (h.phase === "over") {
    return (
      <TvShow game="prompts" className={`${room} is-draw is-over`} phase="over" round={tag}>
        <div className="tvpr-main">
          <div className="tvpr-deck">
            <PromptDeck>
              <ClosedCard lang={lang} of={h.n} people={players} tally={h.tally} cold={h.cold} stand={(id, mood) => { const s = seat(id); return s && <Figure seat={s} mood={mood} />; }} />
            </PromptDeck>
          </div>
        </div>
        <Pop n={pops} x={0.5} y={0.25} />
      </TvShow>
    );
  }

  if (h.phase === "hand" || !v.card) {
    const all = h.gave.length === n;
    return (
      <TvShow game="prompts" className={`${room} is-draw is-bags`} phase="hand" round={tag}>
        <div className="tvpr-main is-row">
          <div className="tvpr-deck">
            <PromptDeck>
              <WhoCover lang={lang} family={family} fest={v.festive !== false ? v.fest : null} how={tx("每人交一件真干过的事，大家猜是谁", "Everyone hands in something they've done. Guess whose it is")} />
            </PromptDeck>
          </div>
          {says(all ? tx("都交了！", "All in!") : `${h.gave.length} / ${n}`, all ? tx(`${name(v.reader)} 来念第一件`, `${name(v.reader)} reads the first one`) : tx("在自己手机上挑一件，谁也看不到", "On your own phone. Nobody sees which is yours"), all ? "all" : "some")}
        </div>
        {line(
          () => "idle",
          (s) => (h.gave.includes(s.id) ? { badge: <span className="tvpr-bag"><Bag small /></span> } : {}),
        )}
      </TvShow>
    );
  }

  const stamp = step !== "stamped" || !verdict ? null : verdict.how === "caught" ? tx("破案！", "Solved!") : verdict.how === "owned" ? tx("自首！", "Confessed!") : verdict.how === "last" ? tx("溜了！", "Got away!") : tx("悬案", "Unsolved");
  const them = by && seat(by);
  const card = (
    <div className="tvpr-deck" key={h.n}>
      <PromptDeck>
        <WhoCard card={v.card} lang={lang} tag={tx("匿名", "Anonymous")} bag={bag} who={them && <Figure seat={them} mood={verdict?.how === "caught" ? (step === "stamped" ? "squeeze" : "wow") : "cheer"} />}>
          {stamp && (
            <Stamp key={stamp} still={reduced()}>
              {stamp}
            </Stamp>
          )}
        </WhoCard>
      </PromptDeck>
    </div>
  );

  if (h.phase === "guess")
    return (
      <TvShow game="prompts" className={`${room} is-answer`} phase={`guess-${h.n}`} round={tag} clock={<TvClock endsAt={v.endsAt} total={GUESS_MS} sound={sound} />}>
        <div className="tvpr-main is-row">
          {card}
          {says(tx("谁干的？", "Who did it?"), tx(`在手机上偷偷点 · ${v.answered.length} / ${n}`, `Tap them on your phone · ${v.answered.length} of ${n}`))}
        </div>
        {line((s) => (v.answered.includes(s.id) ? "done" : "idle"))}
      </TvShow>
    );

  // (who drinks is on nobody's face up here, as it is on the phones: it says so)
  const all = family ? "" : pen.line({ zh: "全桌喝一口", en: "A sip for everyone" }, { zh: "全桌受罚", en: "Everyone pays" });
  const rest = family ? "" : pen.line({ zh: "，别人都喝一口", en: ". A sip for everyone else" }, { zh: "，别人都受罚", en: ". Everyone else pays" });
  const story = family ? tx("讲讲吧", "Story time") : pen.line({ zh: "喝一口，讲讲吧", en: "Take a sip, and tell us" }, { zh: "受罚，讲讲吧", en: "Pay up, and tell us" });
  const talk = (() => {
    if (!verdict || !out) return step === "shaking" ? says(tx("到底是……", "And it was…"), undefined, "and") : says(tx("都点了谁？", "Who picked whom?"), undefined, "who");
    const who = verdict.by ? name(verdict.by) : "";
    if (verdict.how === "caught") return says(tx(`是 ${who}！`, `It was ${who}!`), tx(`${names(verdict.right)} 猜中了。${story}`, `${names(verdict.right)} got it. ${story}`), "caught");
    if (verdict.how === "owned") return says(tx(`是 ${who}！`, `It was ${who}!`), tx("自己认了，讲讲吧", "Owned up. Story time"), "owned");
    if (verdict.how === "last") return says(tx(`只剩 ${who} 了！`, `That leaves ${who}!`), `${tx("没人猜中", "Nobody got it")}${rest}`, "last");
    return says(tx("没人猜中！", "Nobody got it!"), `${all}${all && tx("。", ". ")}${verdict.left.length < n ? tx(`就在这 ${verdict.left.length} 个人里`, `It's one of these ${verdict.left.length}`) : ""}`, "cold");
  })();
  const cast = verdict ? players.slice(0, turned).filter((s) => verdict.votes[s.id]) : [];
  return (
    <TvShow game="prompts" className={`${room} is-reveal`} phase={`told-${h.n}`} round={tag}>
      <div className="tvpr-main is-row">
        {card}
        {talk}
      </div>
      {line(
        (s) => (!out || !verdict ? "idle" : by ? (s.id === by ? "spot" : verdict.right.includes(s.id) ? "voted" : "dim") : verdict.left.includes(s.id) ? "spot" : "dim"),
        (s) => {
          const from = cast.filter((x) => verdict?.votes[x.id] === s.id);
          return { under: <span className="tvpr-from">{from.length > 0 && <FacesIn seats={from} size={36} max={n > 8 ? 3 : 5} />}</span> };
        },
      )}
      <Pop n={pops} x={0.42} y={0.3} />
    </TvShow>
  );
}
