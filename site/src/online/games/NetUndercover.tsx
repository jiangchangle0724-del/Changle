import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { UI } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { haptic, sfx } from "../../lib/sfx";
import { reduced } from "../../lib/motion";
import { castOnline, type Member } from "../../party/undercover/cast";
import { Choices, ChoicesLine, ChoicesSheet, OWN_MIN, saysOf, WordsRow } from "../../party/undercover/Choices";
import type { StageEngine, Shot } from "../../party/undercover/engine";
import type { FaceName } from "../../party/undercover/Face";
import { asTheySit } from "../../party/undercover/layout";
import { Left } from "../../party/undercover/Left";
import type { Look } from "../../party/undercover/Puppet";
import { Rounds, roundsOf } from "../../party/undercover/Rounds";
import { tellQuick } from "../../party/undercover/quick";
import { SecretCard } from "../../party/undercover/SecretCard";
import { ShareCase } from "../../party/undercover/ShareCase";
import { ucSfx } from "../../party/undercover/sounds";
import { Stage, type Light } from "../../party/undercover/Stage";
import { Stamp } from "../../party/undercover/Stamp";
import { useVerdict } from "../../party/undercover/useVerdict";
import { brief, Hints, Name, Say, useFree, WordPairCards } from "../../party/undercover/Words";
import { NO_PAIR, WriteWords, type OwnPair } from "../../party/undercover/WriteWords";
import { isPair, MAX_REDEALS, mostUc, READ_MS, saidBefore, saysWord, toCatch, WRITE_MS } from "../../shared/engine/games/undercover";
import type { UcRole, UndercoverView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { NetFrame } from "../NetFrame";
import { useRoom } from "../RoomContext";
import { usePlayers, useWatching } from "../players";
import { HostButton, HostRow, useYourTurn, Waiting } from "./common";

const TALK_MS = 40_000;
const VOTE_MS = 60_000;
const IDLE: FaceName[] = ["calm", "think", "calm", "sly", "calm", "worry", "calm", "happy"];

/** 谁是卧底 online: the same stage as on one phone, with your own word in your own hand. */
export function NetUndercover({ v, onLeave }: { v: UndercoverView; onLeave: () => void }) {
  const { room, me, isHost, g, offset } = useRoom();
  const { ui, tr, lang, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  const engine = useRef<StageEngine | null>(null);
  const words = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const free = useFree(words);

  const playing = v.phase !== "setup";
  // at the table: everyone who is playing; once the words are dealt, everyone who got one and is still here
  // (whoever wrote the words isn't in the game, but they're in the photo at the end)
  const judge = v.judge ?? null;
  const seated = useMemo(() => (room?.seats ?? []).filter((s) => (playing ? v.inGame.includes(s.id) || (v.phase === "end" && s.id === judge) : players.some((p) => p.id === s.id))), [room?.seats, playing, v.inGame, v.phase, judge, players]);
  const cast = useMemo(() => castOnline(seated, room?.host).map((m) => (m.id === me ? { ...m, name: ui("you") } : m)), [seated, room?.host, me, ui]);
  const round = useMemo(() => asTheySit(cast), [cast]);
  const writer = useMemo(() => castOnline((room?.seats ?? []).filter((s) => s.id === judge), room?.host)[0], [room?.seats, room?.host, judge]);
  const who = (id: string | null | undefined): Member | undefined => cast.find((m) => m.id === id) ?? (id && id === judge ? writer : undefined);
  const nameOf = (id: string | null | undefined) => who(id)?.name ?? "";
  const N = ({ id }: { id: string | null | undefined }) => {
    const m = who(id);
    return m ? <Name who={m} /> : null;
  };
  const names = (ids: string[]) =>
    ids.map((id, i) => (
      <span key={id}>
        {i > 0 && (zh ? "、" : i === ids.length - 1 ? " and " : ", ")}
        <N id={id} />
      </span>
    ));

  const inGame = v.inGame.includes(me);
  const alive = v.alive.includes(me);
  /** where the next deal's words come from (a rooms server from before 2026-12-22 only says whether it's 成人档) */
  const from = v.words ?? (v.adult ? "adult" : "daily");
  const judging = judge === me;
  // 快局 (from 2026-12-25): everyone writes at once, one vote, and as many are arrested as there are undercovers
  const quick = playing && !!v.quick;
  const writing = quick && v.phase === "talk";
  const wrote = v.wrote ?? [];
  const toWrite = writing && alive && !wrote.includes(me);
  const speaker = writing ? null : (v.order[v.speaker] ?? null);
  const speaking = v.phase === "talk" && !writing && speaker === me;
  // 平票加赛: the tied players describe again and everyone else votes between them
  const runoff = v.pk.length > 0;
  const voting = v.voters.includes(me);
  const guessing = v.phase === "guess" && v.out?.pid === me;
  useYourTurn(speaking || toWrite);
  useYourTurn(v.phase === "vote" && voting);
  useYourTurn(guessing);

  const verdict = useVerdict(v, engine);
  const { step } = verdict;

  /* ---- what only this phone knows ---- */
  const [peeking, setPeeking] = useState(false);
  const [seen, setSeen] = useState(false);
  const [desc, setDesc] = useState("");
  const [guess, setGuess] = useState("");
  const [suspect, setSuspect] = useState<string | null>(null);
  /** 可疑: a mark of your own on somebody, which nobody else sees */
  const [doubts, setDoubts] = useState<string[]>([]);
  const [log, setLog] = useState(false);
  const [choosing, setChoosing] = useState(false);
  /** 自己出题: the pair being written on this phone; a host may leave it to the others */
  const [typed, setTyped] = useState<OwnPair>(NO_PAIR);
  const [writes, setWrites] = useState(true);
  const [poked, setPoked] = useState<{ id: string; face: FaceName } | null>(null);
  const word = v.phase === "word";
  useEffect(() => {
    setSeen(false);
    if (word) setDoubts([]);
  }, [word, v.redeals]);
  useEffect(() => setDesc(""), [v.phase, v.speaker, v.round, runoff]);
  useEffect(() => setGuess(""), [v.phase]);
  // a game later there's a new pair to write, unless this phone's is still waiting
  useEffect(() => {
    if (v.phase !== "setup") return;
    setTyped(NO_PAIR);
    setWrites(true);
  }, [v.phase, from]);
  useEffect(() => setSuspect(null), [v.phase, v.round, runoff]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (v.phase === "setup") engine.current?.enter();
  }, [v.phase]);
  useEffect(() => {
    engine.current?.glance(v.phase === "setup" || word);
  }, [v.phase, word]);
  useEffect(() => {
    if (!poked) return;
    const t = window.setTimeout(() => setPoked(null), 900);
    return () => window.clearTimeout(t);
  }, [poked]);
  // whoever has just gone goes behind bars as the next round starts
  const cages = v.inGame.length - v.alive.length;
  const before = useRef(cages);
  useEffect(() => {
    if (v.phase === "talk" && cages > before.current) ucSfx.cage();
    if (v.phase === "talk" || v.phase === "setup" || word) before.current = cages;
  }, [v.phase, cages, word]);
  useEffect(() => {
    if (v.phase !== "end") return;
    const t = window.setTimeout(() => {
      haptic([20, 40, 60]);
      if (reduced()) return;
      confetti(paper.current, { x: 0.12, y: 0.62, angle: -62, spread: 50, count: 90 });
      confetti(paper.current, { x: 0.88, y: 0.62, angle: -118, spread: 50, count: 90 });
    }, 700);
    return () => window.clearTimeout(t);
  }, [v.phase]);

  // 忌爆字: a line with your own word in it gives the game away, so the phone won't send it; nor
  // one somebody already typed this game (忌跟描: say something of your own)
  const giveaway = saysWord(desc, v.myWord);
  const repeat = !giveaway && saidBefore(desc, [...v.said.flatMap((r) => Object.values(r.desc)), ...Object.entries(v.desc).filter(([id]) => id !== me).map(([, l]) => l)]);
  const badLine = giveaway || repeat;

  const tips = (v.tips ?? []).map(tr);
  const card = v.isBlank
    ? { title: zh ? "你是白板" : "You're the blank", word: zh ? "没有词" : "No word", second: null, note: zh ? "听别人说，跟着演" : "Listen, and play along", tips }
    : { title: zh ? "你的词" : "Your word", word: v.myWord ? tr(v.myWord) : "", second: v.myWord ? (zh ? v.myWord.en : v.myWord.zh) : null, note: null, tips };
  // the judge's own card, held the same way: who is who, and both words
  const secret = v.secret;
  const named = (r: UcRole) => (secret ? (room?.seats ?? []).filter((s) => secret.roles[s.id] === r).map((s) => s.name) : []);
  const file = secret && {
    title: zh ? "卧底是" : "Undercover",
    word: named("uc").join(zh ? "、" : ", "),
    second: null,
    note: [zh ? `平民 ${secret.civ.zh}` : `Civilians: ${secret.civ.en}`, zh ? `卧底 ${secret.uc.zh}` : `Undercover: ${secret.uc.en}`, named("blank").length > 0 && (zh ? `白板 ${named("blank").join("、")}` : `Blank: ${named("blank").join(", ")}`)].filter(Boolean).join("\n"),
  };
  const mineColor = (cast.find((m) => m.id === me) ?? writer)?.color ?? 0;
  const roleName = (r: UcRole) => (r === "civ" ? (zh ? "平民" : "Civilian") : r === "uc" ? (zh ? "卧底" : "Undercover") : zh ? "白板" : "Blank");
  const lost = (r: UcRole) => (v.winner === "civ" ? r !== "civ" : v.winner === "blank" ? r !== "blank" : r === "civ");

  /** everything somebody has typed this game, oldest first */
  const linesOf = (pid: string) => [...v.said.map((r) => ({ round: r.round, line: r.desc[pid] })), ...(v.phase === "talk" ? [{ round: v.round, line: v.desc[pid] }] : [])].filter((x) => x.line);

  const tap = (id: string) => {
    if (v.phase === "vote" && voting) {
      if (id === me || !(runoff ? v.pk : v.alive).includes(id)) return;
      haptic(10);
      sfx.vote(v.alive.indexOf(id));
      setSuspect(suspect === id ? null : id);
      return;
    }
    if (v.phase === "talk" && id !== me && v.alive.includes(id)) {
      // a private mark: 可疑
      const on = !doubts.includes(id);
      setDoubts(on ? [...doubts, id] : doubts.filter((x) => x !== id));
      engine.current?.hop(id, 0.3);
      haptic(8);
      sfx.pop();
      return;
    }
    engine.current?.hop(id);
    ucSfx.squeak(cast.findIndex((m) => m.id === id));
    haptic(8);
    setPoked({ id, face: (["happy", "shock", "sly", "dizzy"] as FaceName[])[Math.floor(Math.random() * 4)] });
  };

  /* ================================================================ the picture */
  const looks: Record<string, Look> = {};
  let shot: Shot = { kind: "ring", front: who(me) ? me : null };
  let light: Light = "on";
  let watch: string | null = null;
  const outId = v.out?.pid ?? null;
  const showing = v.phase === "reveal" || v.phase === "guess";
  for (const m of cast) if (playing && !v.alive.includes(m.id) && !(showing && m.id === outId)) looks[m.id] = { out: true, face: "dizzy", pose: "slump" };
  const each = (f: (id: string, i: number) => Look) => cast.forEach((m, i) => (v.alive.includes(m.id) || !playing) && (looks[m.id] = f(m.id, i)));
  if (v.phase === "setup") each((id, i) => (v.own?.wrote.includes(id) ? { face: "sly", badge: { text: "✓", tone: "ok" } } : { face: ["calm", "happy", "calm", "think", "sly"][i % 5] as FaceName }));
  else if (word) {
    light = peeking ? "low" : "on";
    each((id) => (id === me ? { face: peeking ? "think" : seen ? "happy" : "calm", pose: peeking ? "shy" : "rest", badge: v.ready.includes(id) ? { text: "✓", tone: "ok" } : null } : v.ready.includes(id) ? { face: "happy", badge: { text: "✓", tone: "ok" } } : { face: "think", pose: "shy" }));
  } else if (v.phase === "talk") {
    if (!writing) shot = { kind: "ring", front: speaker, centre: speaker };
    watch = speaker;
    if (writing) each((id) => (wrote.includes(id) ? { face: "happy", badge: { text: "✓", tone: "ok" } } : { face: "think" }));
    else each((id, i) => {
      const doubt: Look = { badge: doubts.includes(id) ? { text: zh ? "可疑" : "Hmm", tone: "doubt" } : null };
      return id === speaker ? { ...doubt, face: "talk", pose: "talk" } : { ...doubt, face: IDLE[(i + v.speaker + v.round) % IDLE.length] };
    });
  } else if (v.phase === "vote") {
    const pick = suspect ?? (voting ? null : null);
    shot = { kind: "line", ids: cast.filter((m) => v.alive.includes(m.id)).map((m) => m.id), pick, head: 24 };
    watch = pick;
    each((id, i) => ({
      face: id === suspect ? "worry" : runoff && v.pk.includes(id) ? "worry" : IDLE[(i * 5 + v.round) % IDLE.length],
      pose: id === suspect ? "shy" : "rest",
      badge: v.myVote === id ? { text: zh ? "我投的" : "My vote", tone: "vote" } : doubts.includes(id) && voting ? { text: zh ? "可疑" : "Hmm", tone: "doubt" } : v.voted.includes(id) ? { text: "✓", tone: "ok" } : null,
    }));
  } else if (showing) {
    const tied = !v.out;
    if (step === "count" || tied) {
      const ids = cast.filter((m) => v.alive.includes(m.id) || m.id === outId).map((m) => m.id);
      shot = { kind: "line", ids, head: 24 };
      for (const id of ids) looks[id] = { face: verdict.landed[id] ? "shock" : "calm", badge: verdict.landed[id] ? { text: zh ? `${verdict.landed[id]} 票` : String(verdict.landed[id]), tone: v.pk.includes(id) && step !== "count" ? "doubt" : "vote" } : null };
    } else if (v.out && outId) {
      const role = v.out.role;
      const dark = step === "dark";
      const right = v.guess?.right;
      shot = { kind: "close", id: outId };
      watch = outId;
      light = dark ? "off" : right ? "party" : v.phase === "guess" ? "low" : role === "uc" ? "siren" : role === "civ" ? "cold" : "on";
      each(() => (dark || role === "civ" ? { face: "shock" } : right ? { face: "worry" } : { face: "happy", pose: step === "told" ? "cheer" : "rest" }));
      looks[outId] = dark ? { face: "shock" } : { role, face: role === "uc" ? "sly" : "cry", pose: right || role === "uc" ? "cheer" : role === "civ" ? "slump" : "rest" };
      for (const id of Object.keys(looks)) if (id !== outId) looks[id] = { ...looks[id], nameless: true };
    }
  } else if (v.phase === "end" && v.roles) {
    const ids = cast.filter((m) => v.roles![m.id] || m.id === judge).map((m) => m.id);
    shot = { kind: "line", ids, label: 46 };
    light = "party";
    for (const id of ids) {
      if (id === judge) {
        looks[id] = { role: "judge", face: "happy", tag: zh ? "法官" : "Judge", tone: "judge" };
        continue;
      }
      const r = v.roles[id];
      looks[id] = { role: r, face: lost(r) ? "cry" : r === "uc" ? "sly" : "happy", pose: lost(r) ? "slump" : "cheer", tag: r === "civ" ? null : quick && (v.side ?? 0) > 1 && v.alive.includes(id) ? (zh ? "漏网" : "Got away") : roleName(r), tone: r };
    }
  }
  if (poked && looks[poked.id] && !looks[poked.id].out) looks[poked.id] = { ...looks[poked.id], face: poked.face };

  // the bulbs round the table are the clock
  const clock = useMemo(() => {
    const ms = v.phase === "talk" ? (quick ? WRITE_MS : TALK_MS) : v.phase === "vote" ? (quick ? READ_MS : VOTE_MS) : 0;
    return ms && v.endsAt ? { from: v.endsAt - offset - ms, ms } : null;
  }, [v.phase, v.endsAt, offset, quick]);

  /* ================================================================ the words and the buttons */
  const big = "btn btn-primary btn-lg";
  // (the host may be only watching, and so not at the table here)
  const hostName = room?.seats.find((s) => s.id === room.host)?.name ?? "";
  const past = roundsOf(v.said).length > 0;
  // (快局 has every line on the screen by the vote, and none before)
  const records = past && !quick && (v.phase === "talk" || v.phase === "vote" || showing) && (
    <button type="button" className="uc-quiet" onClick={() => setLog(true)}>
      {zh ? "前几轮说了什么" : "Earlier rounds"}
    </button>
  );
  const left = v.alive.length;
  const now = { people: players.length, uc: v.uc, blank: v.blank, words: from, pace: v.pace };
  const say = (() => {
    if (v.phase === "setup") {
      const own = from === "own" ? v.own : null;
      const need = (own ? OWN_MIN : 4) - players.length;
      const short = need > 0 && (zh ? `${own ? `${OWN_MIN} 个人` : "4 个人"}就能开，还差 ${need} 个` : `${own ? "Five" : "Four"} people and you can start: ${need} more`);
      const count = own?.wrote.length ?? 0;
      // 自己出题: two empty cards on every phone, till a pair is handed in (or the host leaves it to the others)
      const form = !!own && !watching && !own.mine && writes;
      const handIn = () => {
        if (!isPair(typed)) return;
        g("own", typed);
        haptic([10, 30, 14]);
        sfx.cardSlide();
      };
      if (form)
        return (
          <Say k="own" over={count ? (zh ? `${count} 个人写好了` : `${count} handed in`) : zh ? "别让人看见" : "Don't let anyone look"} head={zh ? "写两个像又不一样的词" : "Write two similar words"}>
            <WriteWords value={typed} onChange={setTyped} onDone={handIn} lang={lang} />
            <div className="uc-buttons">
              {isHost && (
                <button type="button" className="btn btn-ghost btn-lg uc-narrow" onClick={() => setWrites(false)}>
                  {zh ? "先不写" : "Not now"}
                </button>
              )}
              <button type="button" className={big} disabled={!isPair(typed)} onClick={handIn}>
                {zh ? "交上去" : "Hand it in"}
              </button>
            </div>
          </Say>
        );
      const change = own && !watching && (
        <button
          type="button"
          className="uc-quiet"
          onClick={() => {
            // back in your own hands, to write it again
            setTyped(own.mine ?? NO_PAIR);
            setWrites(true);
            if (own.mine) g("own", NO_PAIR);
          }}
        >
          {own.mine ? (zh ? "改一改" : "Change mine") : zh ? "我也写一对" : "Write one too"}
        </button>
      );
      return (
        <Say
          k={`setup-${from}`}
          over={own ? <><span>{zh ? `${count} 个人写好了` : `${count} handed in`}</span>{change}</> : isHost ? undefined : saysOf(now, zh).filter(Boolean).join(" · ")}
          head={own ? (own.mine ? (zh ? "交上去了" : "Handed in") : zh ? "大家在出题" : "The table is writing") : zh ? "你们当中，混进了卧底" : "Someone here is undercover"}
          sub={short || (own ? (zh ? "抽到谁的，谁当法官，这局不玩" : "Whoever's pair is drawn judges, and sits this one out") : isHost && v.round > 0 ? undefined : zh ? "大家的词都一样，只有卧底的差一点点。" : "Everyone gets the same word. The undercover's is a little off.")}
        >
          {isHost ? (
            <>
              {v.round > 0 && !own && <WordsRow now={from} people={players.length} family={family} zh={zh} onPick={(w) => g("config", { words: w })} />}
              <ChoicesLine says={saysOf(now, zh)} lang={lang} onOpen={() => setChoosing(true)} />
              <div className="uc-buttons">
                <button type="button" className={big} onClick={() => g("deal")} disabled={need > 0 || (!!own && !count)}>
                  {own && !count ? (zh ? "等人写好一对" : "Waiting for a pair") : own ? (zh ? "抽一对，发词" : "Draw a pair and deal") : zh ? "发词" : "Deal the words"}
                </button>
              </div>
            </>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 发词` : `Waiting for ${hostName} to deal`}</Waiting>
          )}
        </Say>
      );
    }
    if (word && file)
      return (
        <Say k={`word-judge-${v.redeals}`} over={`${v.ready.length} / ${v.alive.length} ${zh ? "看好了" : "ready"}`} head={zh ? "抽到你出的题，你是法官" : "Your pair was drawn: you're the judge"}>
          <SecretCard lang={lang} {...file} color={mineColor} seen={seen} onOpen={setPeeking} onSeen={() => setSeen(true)} label={ui("you")} hint={zh ? "按住看答案" : "Hold to look"} />
        </Say>
      );
    if (word)
      return inGame && !watching ? (
        <Say
          k={`word-${v.redeals}`}
          over={
            <>
              {writer && <span>{zh ? <><N id={judge} /> 出的题</> : <><N id={judge} /> wrote it</>}</span>}
              <span>{v.redeals > 0 && !seen ? (zh ? "换了一组新词，再看一次" : "A fresh pair: look again") : `${v.ready.length} / ${v.alive.length} ${zh ? "看好了" : "ready"}`}</span>
            </>
          }
          head={v.ready.includes(me) ? (zh ? "记住了，等大家看完" : "Got it. Waiting for the others") : zh ? "按住看你的词，别给人看见" : "Hold to see your word. Don't let anyone look"}
        >
          <SecretCard
            lang={lang}
            {...card}
            color={mineColor}
            seen={seen || v.ready.includes(me)}
            onOpen={setPeeking}
            onSeen={() => {
              setSeen(true);
              // letting go is saying so: one thing less to press
              if (!v.ready.includes(me)) g("ready");
            }}
            label={ui("you")}
          />
        </Say>
      ) : (
        <Say k="word-watch" head={watching ? (zh ? "大家在看词" : "Everyone's looking at their word") : zh ? "你坐下晚了一点，下一局带上你" : "You sat down after the deal. You're in the next game"} over={`${v.ready.length} / ${v.alive.length}`} />
      );
    if (writing) {
      const mine = v.desc[me];
      return (
        <Say
          k={`write-${v.round}-${toWrite}`}
          over={
            <>
              <span className="tabular">{zh ? `${wrote.length} / ${v.alive.length} 写好了` : `${wrote.length} / ${v.alive.length} in`}</span>
              <Left endsAt={v.endsAt} offset={offset} lang={lang} mine={toWrite} />
            </>
          }
          head={toWrite ? (zh ? "用一句话描述你的词" : "Describe your word in one line") : alive ? (zh ? "写好了，等大家写完" : "You're in. Waiting for the rest") : zh ? "大家在同时写" : "Everyone is writing"}
          sub={toWrite ? (zh ? "大家同时写，写完一起亮出来" : "All at once, without the word itself. Then every line is shown") : mine ? (zh ? `你写的：${mine}` : `You wrote: ${mine}`) : judging ? (zh ? "你是法官，看他们演，别笑出来" : "You're the judge. Keep a straight face") : undefined}
        >
          {toWrite && (
            <>
              <Hints tips={tips} lang={lang} />
              <form
                className="uc-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (badLine || !desc.trim()) return;
                  g("desc", { text: desc.trim() });
                  haptic([10, 30, 14]);
                  sfx.cardSlide();
                }}
              >
                <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={zh ? "别写出词里的字" : "Your line"} aria-label={zh ? "描述你的词" : "Describe your word"} maxLength={30} enterKeyHint="done" aria-invalid={badLine} aria-describedby={badLine ? "uc-bad-line" : undefined} />
                <button type="submit" className={big} disabled={badLine || !desc.trim()}>
                  {zh ? "交上去" : "Hand it in"}
                </button>
              </form>
              {badLine && (
                <p id="uc-bad-line" className="uc-warn" role="alert">
                  {zh ? "这句里有你的词，换个说法" : "That line has your word in it. Say it another way."}
                </p>
              )}
            </>
          )}
        </Say>
      );
    }
    if (v.phase === "talk") {
      const spoken = v.order.slice(0, v.speaker).filter((id) => who(id));
      return (
        <Say
          k={`talk-${v.round}-${v.speaker}`}
          over={
            <>
              <span>{runoff ? (zh ? "平票加赛" : "Tie run-off") : `${Math.min(v.speaker + 1, v.order.length)} / ${v.order.length}`}</span>
              <Left endsAt={v.endsAt} offset={offset} lang={lang} mine={speaking} />
              {records}
            </>
          }
          head={
            speaking ? (
              zh ? (
                "轮到你了，用一句话描述你的词"
              ) : (
                "Your turn: describe your word in one line"
              )
            ) : (
              <>
                <N id={speaker} /> {zh ? "在描述" : "is describing"}
              </>
            )
          }
        >
          {speaking ? (
            <>
              <form
                className="uc-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (badLine) return;
                  if (desc.trim()) g("desc", { text: desc.trim() });
                  // the tap names its speaker and round, so a double tap moves the table on once
                  g("done", { speaker: v.speaker, round: v.round });
                }}
              >
                <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={zh ? "打出来，或者直接开口说" : "Type it, or just say it"} aria-label={zh ? "描述你的词" : "Describe your word"} maxLength={30} enterKeyHint="done" aria-invalid={badLine} aria-describedby={badLine ? "uc-bad-line" : undefined} />
                <button type="submit" className={big} disabled={badLine}>
                  {zh ? "说完了" : "Done"}
                </button>
              </form>
              {badLine && (
                <p id="uc-bad-line" className="uc-warn" role="alert">
                  {giveaway ? (zh ? "这句里有你的词，换个说法" : "That line has your word in it. Say it another way.") : zh ? "这句有人说过了，换一句自己的" : "Someone already said that. Try a line of your own."}
                </p>
              )}
            </>
          ) : spoken.length ? (
            <ul className="uc-log">
              {spoken.slice(-3).map((id) => (
                <li key={id}>
                  <N id={id} />
                  {zh ? "：" : ": "}
                  {v.desc[id] ?? (zh ? "口头说了" : "said it aloud")}
                </li>
              ))}
            </ul>
          ) : (
            <p className="uc-sub">{alive ? (zh ? "觉得谁可疑就点他一下，只有你看得见" : "Tap anyone who sounds off. Only you see the mark") : judging ? (zh ? "你是法官，看他们演，别笑出来" : "You're the judge. Keep a straight face") : zh ? "你已出局，看他们演" : "You're out. Enjoy the show"}</p>
          )}
        </Say>
      );
    }
    if (v.phase === "vote") {
      const over = (
        <>
          <span className="tabular">{zh ? `${v.voted.length} / ${v.voters.length} 投了` : `${v.voted.length} / ${v.voters.length} voted`}</span>
          <Left endsAt={v.endsAt} offset={offset} lang={lang} mine={voting && !v.myVote} />
          {records}
        </>
      );
      // 快局: nobody has seen a line yet, so here they all are, each one a way to vote
      const heard = v.said.at(-1)?.desc ?? {};
      const everyLine = quick && (
        <ul className="uc-lines" tabIndex={0} aria-label={zh ? "大家写的" : "What everyone wrote"}>
          {v.alive
            .filter((id) => who(id))
            .map((id) => (
              <li key={id}>
                <button type="button" disabled={!voting || id === me} aria-pressed={v.myVote === id} onClick={() => tap(id)}>
                  <N id={id} />
                  <span>{heard[id] ?? (zh ? "没写" : "wrote nothing")}</span>
                </button>
              </li>
            ))}
        </ul>
      );
      if (!voting)
        return (
          <Say k="vote-watch" over={over} head={alive ? (zh ? "你在加赛里，等其他人投" : "You're in the run-off. The others are voting") : zh ? "投票中" : "The vote is on"} sub={judging ? (zh ? "你是法官，这票你不投" : "You're the judge: no vote for you") : undefined}>
            {everyLine}
          </Say>
        );
      if (suspect) {
        const lines = linesOf(suspect);
        const same = v.myVote === suspect;
        return (
          <Say k={`suspect-${suspect}`} over={over} head={lines.length ? zh ? <><N id={suspect} /> 说过</> : <><N id={suspect} /> said</> : zh ? <>投 <N id={suspect} />？</> : <>Vote for <N id={suspect} />?</>}>
            {lines.length > 0 && (
              <ul className="uc-quotes">
                {lines.map((l, i) => (
                  <li key={i}>
                    {lines.length > 1 && <small>{zh ? `第 ${l.round} 轮` : `Round ${l.round}`}</small>}
                    {l.line}
                  </li>
                ))}
              </ul>
            )}
            <div className="uc-buttons">
              <button type="button" className="btn btn-ghost btn-lg uc-narrow" onClick={() => setSuspect(null)}>
                {zh ? "再看看" : "Not sure"}
              </button>
              <button
                type="button"
                className={big}
                disabled={same}
                onClick={() => {
                  g("vote", { target: suspect });
                  haptic([12, 30, 20]);
                  ucSfx.cuffs();
                  setSuspect(null);
                }}
              >
                {same ? (zh ? "已经投他了" : "Your vote") : zh ? `投 ${brief(nameOf(suspect))}` : `Vote ${brief(nameOf(suspect))}`}
              </button>
            </div>
          </Say>
        );
      }
      return (
        <Say
          k={`vote-${!!v.myVote}`}
          over={over}
          head={v.myVote ? zh ? <>你投了 <N id={v.myVote} /></> : <>You voted for <N id={v.myVote} /></> : zh ? "谁是卧底？" : "Who is it?"}
          sub={
            v.myVote
              ? zh
                ? "开票前还能改，点别人就行"
                : "You can still change it: tap someone else"
              : quick
                ? (v.side ?? 1) > 1
                  ? zh
                    ? `票最多的 ${v.side} 个一起逮捕，抓对 ${toCatch(v.side ?? 1)} 个平民就赢`
                    : `The top ${v.side} are arrested. Get ${toCatch(v.side ?? 1)} right and the civilians win`
                  : zh
                    ? "点一句可疑的"
                    : "Tap the line that sounds off"
                : runoff
                  ? zh
                    ? <>只在 {names(v.pk)} 之间投</>
                    : <>Between {names(v.pk)}</>
                  : zh
                    ? "点一个人，看看他说过什么"
                    : "Tap someone to see what they've said"
          }
        >
          {everyLine}
        </Say>
      );
    }
    if (showing && step === "count") return <Say k="count" head={zh ? "开票" : "Counting the votes"} sub={quick && (v.side ?? 1) > 1 ? (zh ? `票最多的 ${v.side} 个一起逮捕` : `The ${v.side} with the most are arrested`) : undefined} />;
    if (showing && !v.out && quick)
      return (
        <Say k="no-votes" head={zh ? "没人投票，卧底溜了" : "Nobody voted, so they got away"}>
          {nextButton()}
        </Say>
      );
    if (showing && !v.out)
      return (
        <Say k={`tie-${v.round}-${runoff}`} head={runoff ? (zh ? "平票，加赛" : "A tie: run-off") : zh ? "平票，这轮没人出局" : "A tie. Nobody goes this round"} sub={runoff ? zh ? <>{names(v.pk)} 再各说一句，其他人只在他们中间投</> : <>{names(v.pk)} say one more line each, then the rest vote between them</> : undefined}>
          {nextButton()}
        </Say>
      );
    if (showing && step === "dark") return <Say k={`dark-${outId}`} over={quick && (v.nth ?? 1) + (v.held ?? 0) > 1 ? `${v.nth ?? 1} / ${(v.nth ?? 1) + (v.held ?? 0)}` : undefined} head={outId === me ? (zh ? "你的真实身份是…" : "You are really…") : zh ? <><N id={outId} /> 的真实身份是…</> : <><N id={outId} /> is really…</>} />;
    if (v.phase === "guess" && v.out)
      return (
        <Say
          k="guess"
          over={
            <>
              <span>{zh ? "白板的最后一搏" : "The blank's last shot"}</span>
              <Left endsAt={v.endsAt} offset={offset} lang={lang} mine={guessing} />
            </>
          }
          head={guessing ? (zh ? "猜平民的词，猜中你一个人赢" : "Guess the civilians' word: right, and you win alone") : zh ? <><N id={outId} /> 是白板，正在猜平民的词</> : <><N id={outId} /> was the blank, and is guessing the word</>}
        >
          {guessing && (
            <form
              className="uc-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (guess.trim()) g("guess", { text: guess.trim() });
              }}
            >
              <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder={zh ? "中文英文都行" : "Chinese or English"} aria-label={zh ? "平民的词" : "The civilians' word"} maxLength={20} enterKeyHint="done" />
              <button type="submit" className={big} disabled={!guess.trim()}>
                {zh ? "就猜这个" : "That's it"}
              </button>
            </form>
          )}
        </Say>
      );
    if (v.phase === "reveal" && v.out) {
      const role = v.out.role;
      const lamp = quick && !v.guess?.right ? tellQuick(zh, { role, held: v.held ?? 0, caught: v.caught ?? 0, side: v.side ?? 1, civWon: v.winner === "civ" }) : null;
      const result = lamp && !v.guess
        ? lamp
        : v.guess
        ? v.guess.text
          ? zh
            ? `他猜「${v.guess.text}」，${v.guess.right ? "猜中了，一个人赢！" : "没猜中"}`
            : `Guessed "${v.guess.text}": ${v.guess.right ? "right, and wins alone!" : "wrong"}`
          : zh
            ? "没猜，时间到了"
            : "Ran out of time"
        : v.winner === "civ"
          ? zh
            ? "一个不剩，全抓到了"
            : "That's all of them"
          : v.winner === "uc"
            ? zh
              ? "平民不够多了，卧底赢了"
              : "Too few civilians left: the undercover side wins"
            : role === "civ"
              ? zh
                ? `抓错人了，还剩 ${left} 人`
                : `The wrong one. ${left} left`
              : zh
                ? `抓到了！还剩 ${left} 人`
                : `Got one! ${left} left`;
      return (
        <Say k={`out-${v.round}-${outId}-${!!v.guess}`} head={<Stamp side={role}>{roleName(role)}</Stamp>} sub={step === "told" ? (lamp && v.guess ? `${result}${zh ? "。" : ". "}${lamp}` : result) : "\u00a0"}>
          {step === "told" && nextButton()}
        </Say>
      );
    }
    if (v.phase === "end" && v.pair)
      return (
        <Say
          k="end"
          head={v.winner === "civ" ? (zh ? "结案：平民赢了" : "Case closed: civilians win") : v.winner === "blank" ? (zh ? "结案：白板一个人赢了" : "Case closed: the blank wins alone") : zh ? "结案：卧底赢了" : "Case closed: undercovers win"}
          // nobody was voted out this time: someone leaving the table decided it
          sub={!v.out ? (zh ? "有人离开了桌子，这局提前结束" : "Someone left the table, so this game ended early") : undefined}
        >
          <WordPairCards civ={v.pair.civ} uc={v.pair.uc} lang={lang} delay={0.35} />
          <div className="uc-links">
            <ShareCase
              make={() => {
                if (!v.pair || !v.roles) return null;
                const people = cast
                  .filter((m) => v.roles![m.id] || m.id === judge)
                  .map((m) => ({ who: { ...m, name: room?.seats.find((s) => s.id === m.id)?.name ?? m.name }, role: m.id === judge ? ("judge" as const) : v.roles![m.id], lost: m.id !== judge && lost(v.roles![m.id]) }));
                const ucs = people.filter((p) => p.role === "uc");
                const quote = ucs.flatMap((p) => linesOf(p.who.id).map((l) => ({ who: p.who.name, line: l.line })))[0] ?? null;
                return { lang, winner: v.winner ?? "civ", civ: v.pair.civ, uc: v.pair.uc, people, quote };
              }}
            />
            {roundsOf(v.said, true).length > 0 && (
              <button type="button" className="uc-quiet" onClick={() => setLog(true)}>
                {zh ? "复盘" : "Replay"}
              </button>
            )}
          </div>
          {isHost ? (
            <div className="uc-buttons">
              <button type="button" className={big} onClick={() => g("again")}>
                {zh ? "再来一局" : "Play again"}
              </button>
            </div>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再开一局` : `Waiting for ${hostName} to go again`}</Waiting>
          )}
        </Say>
      );
    return null;
  })();

  function nextButton() {
    // the phone takes only the exact word: the table can count a near miss (土豆 for 马铃薯), and so can whoever wrote it
    const near = v.guess && v.guess.text && !v.guess.right && (isHost || judging) && (
      <button type="button" className="uc-quiet" onClick={() => g("guessOk")}>
        {zh ? "意思对上了，算他猜中" : "Close enough: count it as right"}
      </button>
    );
    if (!isHost)
      return (
        <>
          {near}
          <Waiting>{zh ? `等主人 ${hostName}` : `Waiting for ${hostName}`}</Waiting>
        </>
      );
    return (
      <>
        {near}
        <div className="uc-buttons">
          {/* (快局: the tap says which of the arrested it saw, so one arriving twice skips nobody) */}
          <button type="button" className={big} onClick={() => g("next", { nth: v.nth ?? 0 })}>
            {v.held ? (zh ? "下一个是谁？" : "Who's next?") : v.winner ? (zh ? "看结案" : "Close the case") : runoff ? (zh ? "开始加赛" : "Start the run-off") : zh ? "下一轮" : "Next round"}
          </button>
        </div>
      </>
    );
  }

  const lines = zh
    ? [
        `每个人在自己的手机上按住卡片看词。大多数人的词一样，卧底的差一点点。${tips.length || v.pace ? "卡片上还有三个小问题，不知道说什么就答一个。" : ""}`,
        ...(v.quick
          ? ["快局：大家同时写一句话描述自己的词，不能写出词里的字，写完一起亮出来。", "在手机上投票，只投一次。有几个卧底，就抓票最多的几个，一个一个揭晓。", `抓到一半以上（两个里抓到一个也算），平民赢；不然卧底赢。输的一方${custom ? "受罚" : "喝"}。`]
          : ["按顺序用一句话描述自己的词，打出来或者直接说，不能说出词里的字。", "在手机上投票，票最多的出局。平票的人加赛再说一句，又平了就没人出局。", `卧底全部出局，平民赢；卧底人数追平平民，卧底赢。输的一方${custom ? "受罚" : "喝"}。`]),
        `加了白板：白板没有词，跟卧底一伙${v.quick ? "，也算一个" : ""}。${v.quick ? "被抓" : "出局"}时能猜一次平民的词，猜中他一个人赢。`,
      ]
    : [
        `Everyone holds the card on their own phone to see a word. Most share the same one; the undercover's is a little off.${tips.length || v.pace ? " The card has three small questions too: stuck for a line, answer one." : ""}`,
        ...(v.quick
          ? ["Quick game: everyone writes one line about their word at the same time, without the word itself. Then all of them are shown.", "One vote each, once. As many are arrested as there are undercovers, the most votes first, and you see who they were one by one.", `Catch half of them or more (one of two will do): civilians win. If not, the undercovers do. The losing side ${custom ? "takes the penalty" : "drinks"}.`]
          : ["In turn, describe your word in one line, typed or out loud. Don't say the word itself.", "Vote on your phone: the most votes is out. The tied describe once more; tied again and nobody goes.", `All undercovers out: civilians win. Undercovers as many as civilians: undercovers win. The losing side ${custom ? "takes the penalty" : "drinks"}.`]),
        `With a blank: it has no word and sides with the undercover${v.quick ? ", and counts as one" : ""}. ${v.quick ? "Arrested" : "Voted out"}, it gets one guess at the civilians' word and wins alone if it's right.`,
      ];
  if (from === "own" || judge) lines.push(zh ? "自己出题：每人写一对像又不一样的词，抽到谁的谁当法官，这局不玩。没抽到的留着下一局用。" : "Your own words: everyone writes two similar words. If yours are drawn you judge and sit the game out. The rest wait for the next one.");
  const rules = (
    <ol className="rule-list">
      {lines.map((l, i) => (
        <li key={i}>
          <span className="rule-rank">{i + 1}</span>
          <span>{l}</span>
        </li>
      ))}
    </ol>
  );
  const holds = (inGame || judging) && !watching && (v.phase === "talk" || v.phase === "vote" || (v.phase === "guess" && !guessing));

  return (
    <NetFrame title={UI.gameUndercover} rules={rules} onLeave={onLeave} follow={false}>
      <div className="uc-fill" style={{ "--below": `${free.bottom}px` } as CSSProperties}>
        <Stage
          cast={round}
          looks={looks}
          shot={shot}
          light={light}
          watch={watch}
          free={free}
          engineRef={engine}
          spin={v.phase === "setup" ? "free" : "off"}
          threads={verdict.threads}
          bulbs={clock}
          onTap={step === "dark" || v.phase === "end" ? undefined : tap}
          tapLabel={(id) => (v.phase === "vote" && voting ? (zh ? "看他说过什么" : "see what they said") : v.phase === "talk" && id !== me ? (doubts.includes(id) ? (zh ? "取消可疑" : "unmark") : zh ? "标成可疑" : "mark as suspicious") : undefined)}
          label={zh ? "圆桌" : "The table"}
        />
        <canvas ref={paper} className="uc-confetti" aria-hidden="true" />
      </div>
      <div className="uc-words" ref={words} aria-live="polite">
        {holds && (
          <div className="uc-mine">
            <SecretCard mini lang={lang} {...(file ?? card)} color={mineColor} seen onOpen={setPeeking} label={ui("you")} hint={file ? (zh ? "谁是谁" : "Roles") : undefined} />
          </div>
        )}
        {say}
        <HostRow>
          {/* each tap says which screen it was made on, so one arriving twice moves the table on once */}
          {v.phase === "talk" && !speaking && !writing && <HostButton onClick={() => g("done", { speaker: v.speaker, round: v.round })}>{zh ? "下一个说" : "Next speaker"}</HostButton>}
          {(word || v.phase === "talk" || v.phase === "vote" || v.phase === "guess") && (
            <HostButton onClick={() => g("force", { phase: v.phase })}>{v.phase === "talk" ? (zh ? "直接投票" : "Go to the vote") : v.phase === "vote" ? (zh ? "现在开票" : "Count now") : v.phase === "guess" ? (zh ? "不等了" : "Stop waiting") : zh ? "不等了，开始" : "Start now"}</HostButton>
          )}
          {/* 换一组词: someone doesn't know the word, or the table had it lately; the tap carries the count it saw */}
          {word && v.redeals < MAX_REDEALS && (!judge || !!v.own?.wrote.length) && <HostButton onClick={() => g("redeal", { n: v.redeals })}>{zh ? "换一组词" : "New pair"}</HostButton>}
        </HostRow>
      </div>
      {isHost && (
        <ChoicesSheet open={choosing && v.phase === "setup"} onClose={() => setChoosing(false)} lang={lang}>
          <Choices
            now={now}
            max={Math.min(mostUc(v.maxSide), v.maxSide - (v.blank ? 1 : 0))}
            // (a blank sits on the undercovers' side of the table, so it may take the place of one)
            blankFits={v.maxSide >= 2}
            zh={zh}
            family={family}
            net
            onUc={(uc) => g("config", { uc })}
            onBlank={(on) => g("config", { blank: on, ...(on && v.uc + 1 > v.maxSide ? { uc: v.maxSide - 1 } : {}) })}
            onWords={(w) => g("config", { words: w })}
            onPace={v.pace ? (p) => g("config", { pace: p }) : undefined}
          />
        </ChoicesSheet>
      )}
      <Sheet open={log} onClose={() => setLog(false)} lang={lang} title={v.roles ? (zh ? "复盘" : "Replay") : zh ? "前几轮说了什么" : "Earlier rounds"}>
        <Rounds said={v.said} who={who} lang={lang} roles={v.roles} />
      </Sheet>
    </NetFrame>
  );
}
