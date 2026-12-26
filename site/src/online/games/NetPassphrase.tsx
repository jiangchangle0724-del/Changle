import { ArrowLeftRight, Crown, Eye, EyeOff, Shuffle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Choice, Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { Board, Killer, useArt } from "../../party/passphrase/Board";
import { Words, wordsSay } from "../../party/passphrase/Passphrase";
import { Clue, Clues, Count, Score, ShareTable, SureButton } from "../../party/passphrase/Parts";
import { doubtSays, rulesText, teamName, troubleSays, whySays, wonSays } from "../../party/passphrase/say";
import { useTable } from "../../party/passphrase/useTable";
import { CALL_MS, covers, other, PICK_MS, TEAMS, troubleWith, type Team } from "../../shared/passphrase/rules";
import type { PassphraseView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, useYourTurn, Waiting } from "./common";

/** 接头暗号 with a phone each: the captains' have the key on them, the rest point at the cards together (rules: shared/engine/games/passphrase.ts). */
export function NetPassphrase({ v, onLeave }: { v: PassphraseView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  useArt();
  const { fresh, killer, setKiller } = useTable(v, true);

  /** three people, two captains: this phone guesses for whichever team is up */
  const both = !watching && v.shared === me;
  const mine = watching ? undefined : both ? v.team : v.teams[me];
  const caller = !!mine && !both && v.callers[mine] === me;
  const over = v.phase === "end";
  const myTurn = !!mine && v.team === mine;
  const calling = v.phase === "call" && myTurn && caller;
  const picking = v.phase === "pick" && myTurn && !caller;
  const covering = caller && myTurn ? v.phase === "setup" ? null : covers({ ...v, phase: v.phase }) : null;
  const judge = v.callers[other(v.team)];
  // (their captain's phone away: anyone of theirs may rule)
  const ruling = !v.coop && !!mine && !both && mine === other(v.team);
  useYourTurn(calling || (!!covering && v.phase === "cover"));
  useYourTurn(v.phase === "rule" && judge === me);
  useYourTurn(picking);

  const [word, setWord] = useState("");
  const [n, setN] = useState(2);
  const [hidden, setHidden] = useState(false);
  const [aim, setAim] = useState<number | null>(null);
  const [setting, setSetting] = useState(false);
  useEffect(() => {
    setWord("");
    setN(2);
  }, [calling]);
  useEffect(() => setAim(null), [v.step]);
  // the words are in the language of whoever opened the game, until they pick one
  useEffect(() => {
    if (isHost && v.fresh) g("how", { lang });
  }, [isHost, v.fresh, lang, g]);
  const paper = useRef<HTMLCanvasElement>(null);
  const won = over && (v.coop ? v.winner === "red" : !both && v.winner === mine);
  useEffect(() => {
    if (!won || reduced()) return;
    const t = window.setTimeout(() => {
      confetti(paper.current, { x: 0.1, y: 0.7, angle: -62, spread: 50, count: 80 });
      confetti(paper.current, { x: 0.9, y: 0.7, angle: -118, spread: 50, count: 80 });
    }, 900);
    return () => window.clearTimeout(t);
  }, [won]);

  const trouble = useMemo(() => (calling && word.trim() ? troubleWith(word, v) : null), [calling, word, v]);
  const hostName = nameOf(room?.host);
  const seats = room?.seats ?? [];
  const away = (id: string | null) => !!id && !seats.find((s) => s.id === id)?.on;
  const callerOf = (team: Team) => (v.callers[team] ? nameOf(v.callers[team]) : "");
  const rules = rulesText(lang, custom).map((line) => <p key={line}>{line}</p>);
  const frame = { title: GAME_BY_ID.passphrase.name, rules, onLeave };

  /* ================================================================ the teams */
  if (v.phase === "setup") {
    const short = players.length < 2;
    const duel = !!v.shared;
    const row = (p: (typeof players)[number], cap: boolean) => {
      const can = !cap && (isHost || p.id === me);
      return (
        <li key={p.id}>
          <button
            type="button"
            aria-pressed={cap}
            disabled={!can}
            aria-label={cap ? (zh ? `${p.name}，队长` : `${p.name}, captain`) : zh ? `让 ${p.name} 当队长` : `Make ${p.name} the captain`}
            onClick={() => {
              sfx.tap();
              haptic(8);
              g("caller", { pid: p.id });
            }}
          >
            <SeatFace seat={p} size={30} />
            <span>{p.name}</span>
            {cap && <Crown size={16} aria-hidden="true" />}
          </button>
        </li>
      );
    };
    return (
      <NetFrame {...frame}>
        <div className="psp-lobby">
          <h2>{v.coop ? (zh ? "人少就合作" : "All on one team") : duel ? (zh ? "两个队长，一个队员" : "Two captains, one agent") : zh ? "分红蓝两队，选队长" : "Red and blue, a captain each"}</h2>
          <p className="hint">
            {v.coop
              ? zh
                ? "队长看得到底牌，其他人翻。每轮之后队长替对方盖掉一个特工。4 个人就能分两队。"
                : "The captain sees the key, the rest guess. After every turn the captain covers one enemy agent. With four people you can split into teams."
              : duel
                ? zh
                  ? "中间那个人两边都帮，输赢算两个队长的。"
                  : "The one in between guesses for both. Only the captains win or lose."
                : zh
                  ? "只有队长的手机看得到底牌。"
                  : "Only the captains' phones show the key."}
          </p>
          <div className="psp-teams" data-one={v.coop || undefined}>
            {(v.coop ? (["red"] as Team[]) : TEAMS).map((team) => (
              <section key={team} data-team={team}>
                <h3>{teamName(team, zh)}</h3>
                <ul>{players.filter((p) => v.teams[p.id] === team && p.id !== v.shared).map((p) => row(p, v.callers[team] === p.id))}</ul>
                {!v.coop && !duel && !watching && mine && mine !== team && (
                  <button type="button" className="psp-quiet" onClick={() => (sfx.tap(), g("team", { team }))}>
                    <ArrowLeftRight size={16} aria-hidden="true" /> {zh ? "我去这队" : "Join this team"}
                  </button>
                )}
              </section>
            ))}
            {duel && (
              <section data-team="both">
                <h3>{zh ? "两边都帮" : "For both"}</h3>
                <ul>{players.filter((p) => p.id === v.shared).map((p) => row(p, false))}</ul>
              </section>
            )}
          </div>
          {!watching && mine && !caller && (
            <button type="button" className="psp-quiet" onClick={() => (sfx.tap(), g("caller"))}>
              {zh ? "我来当队长" : "I'll be captain"}
            </button>
          )}
          {isHost ? (
            <>
              <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSetting(true)}>
                <span className="game-setup-says">
                  {[wordsSay(v.lang, zh), v.van && (zh ? "加温哥华的" : "with Vancouver's"), v.timer && (zh ? "有沙漏" : "Sand-glass")].filter(Boolean).join(" · ")}
                </span>
                <span className="game-setup-change">{zh ? "换" : "Change"}</span>
              </button>
              <div className="psp-buttons">
                {!v.coop && (
                  <button type="button" className="btn btn-ghost btn-lg" onClick={() => (sfx.shuffle(), g("mix"))}>
                    <Shuffle size={18} aria-hidden="true" /> {zh ? "随机分队" : "Shuffle"}
                  </button>
                )}
                <button type="button" className="btn btn-primary btn-lg" disabled={short} onClick={() => g("deal")}>
                  {short ? (zh ? "还差 1 个人" : "One more person") : zh ? "发牌" : "Deal"}
                </button>
              </div>
            </>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 发牌` : `Waiting for ${hostName} to deal`}</Waiting>
          )}
        </div>
        <Sheet open={setting && isHost} onClose={() => setSetting(false)} title={zh ? "这局怎么玩" : "This game"} lang={lang}>
          <div className="game-setup-body">
            {players.length === 3 && (
              <Choice
                label={zh ? "3 个人怎么玩" : "Three of you"}
                value={v.three}
                options={[
                  { value: "together", label: zh ? "合作" : "Together" },
                  { value: "duel", label: zh ? "两个队长对决" : "Two captains" },
                ]}
                onPick={(x) => g("how", { three: x })}
              />
            )}
            <Words zh={zh} words={v.lang} van={v.van} onWords={(x) => g("how", { lang: x })} onVan={(on) => g("how", { van: on })} />
            <Toggle label={zh ? "沙漏" : "Sand-glass"} note={zh ? "队长 2 分钟，队员 90 秒" : "Two minutes for the captain, 90 seconds for the team"} on={v.timer} onChange={(on) => g("how", { timer: on })} />
          </div>
        </Sheet>
      </NetFrame>
    );
  }

  /* ================================================================ the game */
  const turn = v.turns[v.turns.length - 1];
  const here = players.filter((p) => (v.teams[p.id] === v.team || p.id === v.shared) && p.id !== v.callers[v.team]);
  const on = (i: number) => {
    const who = here.filter((p) => v.votes[p.id] === i);
    return who.length ? (
      <span className="psp-who-on" aria-hidden="true">
        {who.slice(0, 3).map((p) => (
          <SeatFace key={p.id} seat={p} size={22} />
        ))}
      </span>
    ) : null;
  };
  const enough = here.filter((p) => v.votes[p.id] === -1).length;
  const stuck = !over && away(v.callers[v.team]);

  return (
    <NetFrame {...frame}>
      <canvas ref={paper} className="psp-confetti" aria-hidden="true" />
      <Score zh={zh} waiting={v.waiting} first={v.first} turn={over ? null : v.team} names={over ? undefined : { red: callerOf("red"), blue: v.coop ? undefined : callerOf("blue") }} />
      <Board
        words={v.words}
        shown={v.shown}
        up={v.up}
        zh={zh}
        keyed={hidden || over ? null : v.key}
        first={v.first}
        picked={picking ? (v.votes[me] ?? null) : aim}
        flipping={v.flipping?.i}
        fresh={fresh}
        over={over}
        on={v.phase === "pick" ? on : undefined}
        onTap={
          picking
            ? (i) => {
                sfx.tap();
                haptic(8);
                g("vote", { i });
              }
            : covering
              ? (i) => {
                  if (v.key?.[i] !== covering) return sfx.wrong();
                  sfx.tap();
                  haptic(8);
                  setAim(aim === i ? null : i);
                }
              : undefined
        }
      />
      <div className="psp-talk" data-team={over ? (v.winner!) : v.team} aria-live="polite">
        {over ? (
          <>
            <h2>{wonSays(v, zh)}</h2>
            <p>{whySays(v, zh, v.waiting.blue)}</p>
            {isHost ? (
              <div className="psp-buttons">
                <button type="button" className="btn btn-ghost btn-lg" onClick={() => g("teams")}>
                  {zh ? "换分队" : "Teams"}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => g("again")}>
                  {zh ? "再来一局" : "Play again"}
                </button>
              </div>
            ) : (
              <Waiting>{zh ? `等主人 ${hostName} 再开一局` : `Waiting for ${hostName}`}</Waiting>
            )}
            <Clues turns={v.turns} words={v.words} owners={v.shown} zh={zh} />
            <ShareTable make={() => ({ lang, words: v.words, owners: v.shown.map((x) => x ?? "civil"), up: v.up, turns: v.turns, winner: v.winner, why: v.why, coop: v.coop })} />
          </>
        ) : (
          <>
            {v.endsAt > 0 && <Glass endsAt={v.endsAt} total={v.phase === "call" ? CALL_MS : PICK_MS} zh={zh} />}
            {covering && (
              <div className="psp-cover">
                <p>{v.phase === "cover" ? (zh ? "替对方盖掉一个蓝队特工，盖哪个你挑" : "Cover one blue agent for the other side. Which one is up to you") : zh ? "对方犯规了：可以先盖一个自己队的特工" : "They broke the rules: you may first cover one of your own agents"}</p>
                <button type="button" className="btn btn-primary" disabled={aim === null} onClick={() => aim !== null && g("cover", { i: aim })}>
                  {aim === null ? (zh ? "在上面点一张" : "Tap one above") : zh ? `盖掉「${v.words[aim]}」` : `Cover "${v.words[aim]}"`}
                </button>
              </div>
            )}
            {v.phase === "cover" ? (
              !covering && <Waiting>{zh ? `${callerOf(v.team)} 在替对方盖一个特工` : `${callerOf(v.team)} is covering an enemy agent`}</Waiting>
            ) : v.phase === "rule" ? (
              <>
                <Clue turn={turn} zh={zh} />
                {ruling && (judge === me || away(judge)) ? (
                  <>
                    <h2>{zh ? "这个暗号行吗？" : "Is that allowed?"}</h2>
                    {turn.doubt && <p>{troubleSays(turn.doubt, zh)}</p>}
                    <div className="psp-buttons">
                      <button type="button" className="btn btn-ghost btn-lg" onClick={() => (sfx.buzz(), g("foul"))}>
                        {zh ? "犯规" : "Foul"}
                      </button>
                      <button type="button" className="btn btn-primary btn-lg" onClick={() => (sfx.woodblock(1.2), g("allow"))}>
                        {zh ? "同意" : "Allow it"}
                      </button>
                    </div>
                  </>
                ) : (
                  <Waiting>{zh ? `等 ${callerOf(other(v.team))} 说行不行` : `${callerOf(other(v.team))} decides if it's allowed`}</Waiting>
                )}
              </>
            ) : v.phase === "call" ? (
              calling ? (
                <>
                  <h2>{zh ? "轮到你报暗号" : "Your clue"}</h2>
                  <form
                    className="psp-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!word.trim() || trouble?.sure) return;
                      haptic(12);
                      g("call", { word: word.trim(), n });
                    }}
                  >
                    <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={20} placeholder={zh ? "一个词" : "One word"} aria-label={zh ? "暗号" : "Clue"} aria-invalid={!!trouble} autoComplete="off" autoCapitalize="off" enterKeyHint="send" />
                    <Count n={n} onChange={setN} zh={zh} />
                    <button type="submit" className="btn btn-primary btn-lg" disabled={!word.trim() || !!trouble?.sure}>
                      {zh ? "报出去" : "Say it"}
                    </button>
                  </form>
                  {trouble && (
                    <p className="psp-warn" role="alert">
                      {trouble.sure || v.coop ? troubleSays(trouble, zh) : doubtSays(trouble, zh)}
                    </p>
                  )}
                </>
              ) : (
                <Waiting>{zh ? `${teamName(v.team, true)}的 ${callerOf(v.team)} 在想暗号` : `${callerOf(v.team)} (${teamName(v.team, false)}) is thinking of a clue`}</Waiting>
              )
            ) : (
              <>
                <Clue turn={turn} left={v.left} zh={zh} />
                {picking ? (
                  <>
                    <p className="hint">{v.need > 1 ? (zh ? `${v.need} 个人点同一张就翻` : `${v.need} of you on the same card turns it`) : zh ? "点一张就翻" : "Tap a card to turn it"}</p>
                    <button type="button" className="btn btn-ghost" disabled={!turn.hits.length} aria-pressed={v.votes[me] === -1} onClick={() => (sfx.tap(), g("vote", { i: -1 }))}>
                      {zh ? "就这些" : "That'll do"}
                      {enough > 0 && ` ${enough}/${v.need}`}
                    </button>
                  </>
                ) : (
                  <p className="hint">{myTurn ? (zh ? "别出声，也别使眼色" : "Not a word, not a wink") : zh ? `${teamName(v.team, true)}在商量` : `${teamName(v.team, false)} is talking it over`}</p>
                )}
                {ruling && (judge === me || away(judge)) && (
                  <SureButton ask={zh ? "确定犯规？" : "Sure it was a foul?"} onSure={() => g("foul")}>
                    {zh ? "这个暗号犯规" : "That clue breaks the rules"}
                  </SureButton>
                )}
              </>
            )}
            {v.key && (
              <button type="button" className="psp-quiet" aria-pressed={!hidden} onClick={() => (setHidden(!hidden), haptic(8))}>
                {hidden ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />} {hidden ? (zh ? "看底牌" : "Show the key") : zh ? "盖住底牌" : "Cover the key"}
              </button>
            )}
            {watching || !mine ? null : (
              <p className="psp-you" data-team={mine}>
                {both ? (zh ? "你两边都帮" : "You guess for both teams") : zh ? `你是${teamName(mine, true)}${caller ? "队长" : "的"}` : `You're ${caller ? "captain of" : "on"} the ${teamName(mine, false).toLowerCase()}`}
              </p>
            )}
            <HostRow>
              {stuck && here[0] && here[0].id !== v.shared && <HostButton onClick={() => g("caller", { pid: here[0].id })}>{zh ? `让 ${here[0].name} 当队长` : `Make ${here[0].name} captain`}</HostButton>}
              <HostButton onClick={() => g("skip", { step: v.step })}>{zh ? "跳过这手" : "Skip this turn"}</HostButton>
            </HostRow>
          </>
        )}
      </div>
      {killer && <Killer zh={zh} onDone={() => setKiller(false)} />}
    </NetFrame>
  );
}

/** The sand-glass: a line that runs out. */
function Glass({ endsAt, total, zh }: { endsAt: number; total: number; zh: boolean }) {
  const { now } = useRoom();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((x) => x + 1), 250);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.max(0, endsAt - now());
  const secs = Math.ceil(left / 1000);
  return (
    <p className="psp-glass" data-late={secs <= 10 || undefined} role="timer">
      <i style={{ transform: `scaleX(${Math.min(1, left / total)})` }} />
      <span className="tabular">{zh ? `${secs} 秒` : `${secs}s`}</span>
    </p>
  );
}
