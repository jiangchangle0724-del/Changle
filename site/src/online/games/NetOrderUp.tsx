import { ArrowLeftRight, Crown, Eye, EyeOff, Shuffle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Choice, Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { Board, Devil, useArt } from "../../party/orderup/Board";
import { Clue, Clues, Count, Score, ShareTable, SureButton } from "../../party/orderup/Parts";
import { rulesText, teamName, troubleSays, whySays } from "../../party/orderup/say";
import { useTable } from "../../party/orderup/useTable";
import { CALL_MS, COOP_ROUNDS, other, PICK_MS, TEAMS, troubleWith, type Team } from "../../shared/orderup/rules";
import type { OrderUpView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, useYourTurn, Waiting } from "./common";

/** 暗号上菜 with a phone each: the callers' have the key on them, the rest point at the lids together (rules: shared/engine/games/orderup.ts). */
export function NetOrderUp({ v, onLeave }: { v: OrderUpView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  useArt();
  const { fresh, devil, setDevil } = useTable(v, true);

  const mine = watching ? undefined : v.teams[me];
  const caller = !!mine && v.callers[mine] === me;
  const over = v.phase === "end";
  const myTurn = !!mine && v.team === mine;
  const calling = v.phase === "call" && myTurn && caller;
  const picking = v.phase === "pick" && myTurn && !caller;
  useYourTurn(calling);
  useYourTurn(picking);

  const [word, setWord] = useState("");
  const [n, setN] = useState(2);
  const [cover, setCover] = useState(false);
  const [setting, setSetting] = useState(false);
  useEffect(() => {
    setWord("");
    setN(2);
  }, [calling]);
  const paper = useRef<HTMLCanvasElement>(null);
  const won = over && (v.coop ? !!v.winner : v.winner === mine);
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
  const frame = { title: GAME_BY_ID.orderup.name, rules, onLeave };

  /* ================================================================ the teams */
  if (v.phase === "setup") {
    const short = players.length < 2;
    return (
      <NetFrame {...frame}>
        <div className="ou-lobby">
          <h2>{v.coop ? (zh ? "人少就一起上菜" : "All on one team") : zh ? "分两队，选传菜员" : "Two teams, a caller each"}</h2>
          <p className="hint">
            {v.coop
              ? zh
                ? "传菜员看得到底牌，其他人掀。九个回合上齐九道。4 个人就能分两队。"
                : "The caller sees the key, the rest lift. Nine dishes in nine rounds. With four people you can split into teams."
              : zh
                ? "只有传菜员的手机看得到底牌。"
                : "Only the callers' phones show the key."}
          </p>
          <div className="ou-teams" data-one={v.coop || undefined}>
            {(v.coop ? (["red"] as Team[]) : TEAMS).map((team) => (
              <section key={team} data-team={team}>
                <h3>{teamName(team, zh)}</h3>
                <ul>
                  {players
                    .filter((p) => v.teams[p.id] === team)
                    .map((p) => {
                      const cap = v.callers[team] === p.id;
                      const can = !cap && (isHost || p.id === me);
                      return (
                        <li key={p.id}>
                          <button
                            type="button"
                            aria-pressed={cap}
                            disabled={!can}
                            aria-label={cap ? (zh ? `${p.name}，传菜员` : `${p.name}, caller`) : zh ? `让 ${p.name} 传菜` : `Make ${p.name} the caller`}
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
                    })}
                </ul>
                {!v.coop && !watching && mine && mine !== team && (
                  <button type="button" className="ou-quiet" onClick={() => (sfx.tap(), g("team", { team }))}>
                    <ArrowLeftRight size={16} aria-hidden="true" /> {zh ? "我去这队" : "Join this team"}
                  </button>
                )}
              </section>
            ))}
          </div>
          {!watching && mine && !caller && (
            <button type="button" className="ou-quiet" onClick={() => (sfx.tap(), g("caller"))}>
              {zh ? "我来传菜" : "I'll call"}
            </button>
          )}
          {isHost ? (
            <>
              <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSetting(true)}>
                <span className="game-setup-says">
                  {[v.lang === "zh" ? (zh ? "中文词" : "Chinese words") : zh ? "英文词" : "English words", v.pack === "van" ? (zh ? "温哥华" : "Vancouver") : zh ? "日常" : "Everyday", v.timer && (zh ? "有沙漏" : "Sand-glass")].filter(Boolean).join(" · ")}
                </span>
                <span className="game-setup-change">{zh ? "换" : "Change"}</span>
              </button>
              <div className="ou-buttons">
                {!v.coop && (
                  <button type="button" className="btn btn-ghost btn-lg" onClick={() => (sfx.shuffle(), g("mix"))}>
                    <Shuffle size={18} aria-hidden="true" /> {zh ? "随机分队" : "Shuffle"}
                  </button>
                )}
                <button type="button" className="btn btn-primary btn-lg" disabled={short} onClick={() => g("deal")}>
                  {short ? (zh ? "还差 1 个人" : "One more person") : zh ? "上菜" : "Serve"}
                </button>
              </div>
            </>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 上菜` : `Waiting for ${hostName} to serve`}</Waiting>
          )}
        </div>
        <Sheet open={setting && isHost} onClose={() => setSetting(false)} title={zh ? "这局怎么玩" : "This game"} lang={lang}>
          <div className="game-setup-body">
            <Choice
              label={zh ? "桌上的词" : "The words on the table"}
              note={zh ? "全桌看同一套词，每台手机的按钮还是各自的语言" : "Everyone gets the same words. The buttons stay in each phone's own language"}
              value={v.lang}
              options={[
                { value: "zh", label: "中文" },
                { value: "en", label: "English" },
              ]}
              onPick={(x) => g("how", { lang: x })}
            />
            <Choice
              label={zh ? "词" : "Words"}
              value={v.pack}
              options={[
                { value: "all", label: zh ? "日常" : "Everyday" },
                { value: "van", label: zh ? "温哥华" : "Vancouver" },
              ]}
              onPick={(x) => g("how", { pack: x })}
            />
            <Toggle label={zh ? "沙漏" : "Sand-glass"} note={zh ? "传菜员 90 秒，食客 60 秒" : "90 seconds to call, 60 to lift"} on={v.timer} onChange={(on) => g("how", { timer: on })} />
          </div>
        </Sheet>
      </NetFrame>
    );
  }

  /* ================================================================ the game */
  const turn = v.turns[v.turns.length - 1];
  const here = players.filter((p) => v.teams[p.id] === v.team && p.id !== v.callers[v.team]);
  const on = (i: number) => {
    const who = here.filter((p) => v.votes[p.id] === i);
    return who.length ? (
      <span className="ou-who" aria-hidden="true">
        {who.slice(0, 3).map((p) => (
          <SeatFace key={p.id} seat={p} size={22} />
        ))}
      </span>
    ) : null;
  };
  const enough = here.filter((p) => v.votes[p.id] === -1).length;
  const rounds = COOP_ROUNDS - v.turns.length + (v.phase === "pick" ? 1 : 0);
  const stuck = !over && away(v.callers[v.team]);

  return (
    <NetFrame {...frame}>
      <canvas ref={paper} className="ou-confetti" aria-hidden="true" />
      <Score zh={zh} waiting={v.waiting} first={v.first} turn={over ? null : v.team} coop={v.coop} rounds={rounds} names={over ? undefined : { red: callerOf("red"), clear: callerOf("clear") }} />
      <Board
        words={v.words}
        shown={v.shown}
        up={v.up}
        lang={v.lang}
        zh={zh}
        keyed={cover ? null : v.key}
        picked={picking ? (v.votes[me] ?? null) : null}
        lifting={v.lifting?.i}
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
            : undefined
        }
      />
      <div className="ou-talk" data-team={over ? (v.winner ?? "chili") : v.team} aria-live="polite">
        {over ? (
          <>
            <h2>{v.coop ? (v.winner ? (zh ? "上齐了！" : "All served!") : zh ? "没上齐" : "So close") : zh ? `${teamName(v.winner!, true)}赢了` : `${teamName(v.winner!, false)} wins`}</h2>
            <p>{whySays(v, zh)}</p>
            {isHost ? (
              <div className="ou-buttons">
                <button type="button" className="btn btn-ghost btn-lg" onClick={() => g("teams")}>
                  {zh ? "换分队" : "Teams"}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => g("again")}>
                  {zh ? "再来一局" : "Play again"}
                </button>
              </div>
            ) : (
              <Waiting>{zh ? `等主人 ${hostName} 再开一桌` : `Waiting for ${hostName}`}</Waiting>
            )}
            <Clues turns={v.turns} words={v.words} owners={v.shown} zh={zh} />
            <ShareTable make={() => ({ lang, words: v.words, owners: v.shown.map((x) => x ?? "plain"), up: v.up, turns: v.turns, winner: v.winner, why: v.why, coop: v.coop })} />
          </>
        ) : (
          <>
            {v.endsAt > 0 && <Glass endsAt={v.endsAt} total={v.phase === "call" ? CALL_MS : PICK_MS} zh={zh} />}
            {v.phase === "call" ? (
              calling ? (
                <>
                  <h2>{zh ? "轮到你报暗号" : "Your clue"}</h2>
                  <form
                    className="ou-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!word.trim() || trouble) return;
                      haptic(12);
                      g("call", { word: word.trim(), n });
                    }}
                  >
                    <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={20} placeholder={zh ? "一个词" : "One word"} aria-label={zh ? "暗号" : "Clue"} aria-invalid={!!trouble} autoComplete="off" autoCapitalize="off" enterKeyHint="send" />
                    <Count n={n} onChange={setN} zh={zh} />
                    <button type="submit" className="btn btn-primary btn-lg" disabled={!word.trim() || !!trouble}>
                      {zh ? "报出去" : "Call it"}
                    </button>
                  </form>
                  {trouble && (
                    <p className="ou-warn" role="alert">
                      {troubleSays(trouble.what, trouble.word, zh)}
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
                    <p className="hint">{v.need > 1 ? (zh ? `${v.need} 个人点同一道就掀` : `${v.need} of you on the same dish lifts it`) : zh ? "点一道就掀" : "Tap a dish to lift it"}</p>
                    <button type="button" className="btn btn-ghost" disabled={!turn.hits.length} aria-pressed={v.votes[me] === -1} onClick={() => (sfx.tap(), g("vote", { i: -1 }))}>
                      {zh ? "就这些" : "That'll do"}
                      {enough > 0 && ` ${enough}/${v.need}`}
                    </button>
                  </>
                ) : (
                  <p className="hint">{myTurn ? (zh ? "别出声，也别使眼色" : "Not a word, not a wink") : zh ? `${teamName(v.team, true)}在商量` : `${teamName(v.team, false)} is talking it over`}</p>
                )}
                {!v.coop && mine === other(v.team) && (
                  <SureButton ask={zh ? "确定犯规？" : "Sure it was a foul?"} onSure={() => g("foul")}>
                    {zh ? "这个暗号犯规" : "That clue breaks the rules"}
                  </SureButton>
                )}
              </>
            )}
            {v.key && (
              <button type="button" className="ou-quiet" aria-pressed={!cover} onClick={() => (setCover(!cover), haptic(8))}>
                {cover ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />} {cover ? (zh ? "看底牌" : "Show the key") : zh ? "盖住底牌" : "Cover the key"}
              </button>
            )}
            {watching || !mine ? null : (
              <p className="ou-you" data-team={mine}>
                {zh ? `你是${teamName(mine, true)}${caller ? "的传菜员" : ""}` : `You're ${caller ? "calling for" : "with"} the ${teamName(mine, false).toLowerCase()}`}
              </p>
            )}
            <HostRow>
              {stuck && here[0] && <HostButton onClick={() => g("caller", { pid: here[0].id })}>{zh ? `让 ${here[0].name} 传菜` : `Let ${here[0].name} call`}</HostButton>}
              <HostButton onClick={() => g("skip", { step: v.step })}>{zh ? "跳过这手" : "Skip this turn"}</HostButton>
            </HostRow>
          </>
        )}
      </div>
      {devil && <Devil zh={zh} onDone={() => setDevil(false)} />}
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
    <p className="ou-glass" data-late={secs <= 10 || undefined} role="timer">
      <i style={{ transform: `scaleX(${Math.min(1, left / total)})` }} />
      <span className="tabular">{zh ? `${secs} 秒` : `${secs}s`}</span>
    </p>
  );
}
