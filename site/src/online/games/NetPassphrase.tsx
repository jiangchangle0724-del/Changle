import { Crown, Eye, EyeOff, Flag, Hourglass, SkipForward } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Choice, Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { holdBackground } from "../../lib/music";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { Agents, Pair } from "../../party/passphrase/Agents";
import { Board, Killer, useArt } from "../../party/passphrase/Board";
import { useDue, useGlass, useSlow } from "../../party/passphrase/eve";
import { packsSay, Words, wordsSay } from "../../party/passphrase/Passphrase";
import { Clue, Clues, Count, Medals, Op, Past, Score, ShareTable, SureButton } from "../../party/passphrase/Parts";
import { Night } from "../../party/passphrase/Scene";
import { doubtSays, glassOn, radioSays, rulesText, teamName, teamShort, troubleSays, whySays, wonSays } from "../../party/passphrase/say";
import { sceneOf, useSeen, useShow } from "../../party/passphrase/useShow";
import { LobbyFoot, seated } from "../../party/stand/LobbyFoot";
import { Stands } from "../../party/stand/Stand";
import { CALL_MS, covers, GLASS_MS, MOST, other, PICK_MS, TEAMS, troubleWith, type Team } from "../../shared/passphrase/rules";
import type { PassphraseView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { useUnheard } from "../Unheard";
import { bringIntoView } from "../useActionsInView";
import { useYourTurn, Waiting } from "./common";

/**
 * 接头暗号 with a phone each: the captains' have the key on them, the rest point at the cards together (rules:
 * shared/engine/games/passphrase.ts). While a game goes on it is one page on every phone: the score, the cards, and under
 * them two lines that are always in the same place and as high as each other (what is going on, and what this phone has
 * to do about it), so no card moves under a finger and no button lies behind the reactions.
 */
export function NetPassphrase({ v: now, onLeave }: { v: PassphraseView; onLeave: () => void }) {
  // (a window is seen before anything says whose it was)
  const { v, looking } = useSeen(now);
  const { room, me, isHost, g, nameOf, now: clock } = useRoom();
  const { lang, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  useArt(v.night);
  useEffect(() => holdBackground(), []);
  // (no big screen: every phone makes the short sounds, and the host's has the music and the voices)
  // (a captain takes their time: headquarters has something to say about it, to everybody else)
  const slow = useSlow("call", v.phase === "call" && !looking ? `${v.words[0]}${v.turns.length}` : null);
  // (and about the sand-glass, to all of them: who has turned it over, and that it has nearly run out)
  const glass = useGlass(v.endsAt, !!v.turned, clock);
  const hq = glass ?? (v.turned ? null : slow);
  const show = useShow(useMemo(() => sceneOf(v), [v]), { sounds: !room?.screens, lead: isHost && !room?.screens, zh, slow: hq });
  const due = useDue(v.glassAt, clock);
  const packs = v.packs ?? (v.van ? ["van" as const] : []);
  // (before the game the start is over the reactions, on a phone on its side too, and again when the line about a big screen
  // that can't be heard comes over the page and pushes all of it down)
  const setup = v.phase === "setup";
  const unheard = useUnheard();
  const lobby = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const start = setup && lobby.current?.querySelector<HTMLElement>(".stand-foot > .btn");
    if (start) bringIntoView([start]);
  }, [setup, unheard]);

  /** three people, two captains: this phone guesses for whichever team is up */
  const both = !watching && v.shared === me;
  const mine = watching ? undefined : both ? v.team : v.teams[me];
  const caller = !!mine && !both && v.callers[mine] === me;
  const over = v.phase === "end";
  const myTurn = !!mine && v.team === mine;
  const calling = !looking && v.phase === "call" && myTurn && caller;
  const picking = !looking && v.phase === "pick" && myTurn && !caller;
  const covering = caller && myTurn && !looking ? v.phase === "setup" ? null : covers({ ...v, phase: v.phase }) : null;
  const judge = v.callers[other(v.team)];
  // (their captain's phone away: anyone of theirs may rule)
  const ruling = !looking && !v.coop && !!mine && !both && mine === other(v.team);
  useYourTurn(calling || (!!covering && v.phase === "cover"));
  useYourTurn(v.phase === "rule" && judge === me);
  useYourTurn(picking);

  const [word, setWord] = useState("");
  const [n, setN] = useState(2);
  const [hidden, setHidden] = useState(false);
  /** the card this captain is about to cover */
  const [spot, setSpot] = useState<number | null>(null);
  /** the ones they have in mind for their clue: the number goes along */
  const [aim, setAim] = useState<number[]>([]);
  /** they broke the rules, and this captain covers nobody for it */
  const [kept, setKept] = useState(false);
  useEffect(() => {
    setWord("");
    setN(2);
    setAim([]);
    setKept(false);
  }, [calling]);
  useEffect(() => setSpot(null), [v.step]);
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
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won]);

  const trouble = useMemo(() => (calling && word.trim() ? troubleWith(word, v) : null), [calling, word, v]);
  const hostName = nameOf(room?.host);
  const seats = room?.seats ?? [];
  const away = (id: string | null) => !!id && !seats.find((s) => s.id === id)?.on;
  const callerOf = (team: Team) => (v.callers[team] ? nameOf(v.callers[team]) : "");
  const rules = rulesText(lang, custom).map((line) => <p key={line}>{line}</p>);
  const frame = { title: GAME_BY_ID.passphrase.name, rules, onLeave, ending: looking };

  /* ================================================================ the teams */
  if (setup) {
    const short = players.length < 2;
    const duel = !!v.shared;
    const agents = (team: Team | null) => (
      <Agents
        key={team ?? "both"}
        team={team}
        people={seated(players, players.filter((p) => (team ? v.teams[p.id] === team && p.id !== v.shared : p.id === v.shared)).map((p) => p.id))}
        captain={team && v.callers[team]}
        zh={zh}
        me={{ id: me, name: zh ? "你" : "You" }}
        join={team && !v.coop && !duel && !watching && mine && mine !== team ? { says: zh ? "我去这队" : "Join", go: () => (sfx.tap(), g("team", { team })) } : undefined}
        label={(p) => ((team && v.callers[team] === p.id) || !(isHost || p.id === me) ? undefined : zh ? `让 ${p.name} 当队长` : `Make ${p.name} the captain`)}
        onPerson={(pid) => {
          sfx.tap();
          haptic(8);
          g("caller", { pid });
        }}
      />
    );
    return (
      <NetFrame {...frame}>
        <Night night={v.night} />
        <div className="stand-lobby" ref={lobby}>
          <h2>{v.coop ? (zh ? "人少就合作" : "All on one team") : duel ? (zh ? "两个队长，一个队员" : "Two captains, one agent") : zh ? "分红蓝两队，选队长" : "Red and blue, a captain each"}</h2>
          <p className="stand-line">
            {v.coop
              ? zh
                ? "队长看得到底牌，其他人敲窗。每轮之后队长替对方放走一个特工。4 个人就能分两队。"
                : "The captain sees the key, the rest knock. After every turn the captain lets one enemy agent get away. With four people you can split into teams."
              : duel
                ? zh
                  ? "中间那个人两边都帮，输赢算两个队长的。"
                  : "The one in between guesses for both. Only the captains win or lose."
                : zh
                  ? "只有队长的手机看得到底牌。"
                  : "Only the captains' phones show the key."}
          </p>
          <Stands hero={<Pair />}>{v.coop ? agents("red") : [...TEAMS.map(agents), duel && agents(null)]}</Stands>
          <LobbyFoot
            zh={zh}
            says={[wordsSay(v.lang, zh), packsSay(packs, !!v.night, zh), v.timer && (zh ? "有沙漏" : "Sand-glass")]}
            settings={
              <>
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
                <Words zh={zh} words={v.lang} packs={packs} night={!!v.night} family={family} onWords={(x) => g("how", { lang: x })} onPacks={(p) => g("how", { packs: p, van: p.includes("van") })} onNight={(on) => g("how", { night: on })} />
                <Toggle label={zh ? "沙漏" : "Sand-glass"} note={zh ? "队长 2 分钟，队员 90 秒" : "Two minutes for the captain, 90 seconds for the team"} on={v.timer} onChange={(on) => g("how", { timer: on })} />
              </>
            }
            onMix={v.coop ? undefined : () => g("mix")}
            start={short ? (zh ? "还差 1 个人" : "One more person") : zh ? "开始行动" : "Start"}
            ready={!short}
            onStart={() => g("deal")}
            waiting={zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}
          >
            <div className="stand-teaming">
              <span>{isHost ? (zh ? "点谁，谁当队长" : "Tap somebody to make them captain") : ""}</span>
              {!watching && mine && !caller && (
                <button type="button" className="stand-mix" onClick={() => (sfx.tap(), g("caller"))}>
                  <Crown size={16} aria-hidden="true" /> {zh ? "我来当队长" : "I'll be captain"}
                </button>
              )}
            </div>
          </LobbyFoot>
        </div>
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
        {who.length > 3 && <b className="tabular">+{who.length - 3}</b>}
      </span>
    ) : null;
  };
  // (the keys: the end is another page, but the same house and the same vans)
  const score = (
    <Score
      key="street"
      zh={zh}
      waiting={v.waiting}
      onTheWay={show.onTheWay}
      first={v.first}
      turn={over ? null : v.team}
      mine={watching || both ? null : mine}
      captain={caller}
      between={
        v.key && !over ? (
          <button type="button" className="psp-eye" data-follow="no" aria-label={hidden ? (zh ? "看底牌" : "Show the key") : zh ? "盖住底牌" : "Cover the key"} onClick={() => (setHidden(!hidden), haptic(8))}>
            {hidden ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
          </button>
        ) : undefined
      }
    />
  );

  if (over)
    return (
      <NetFrame {...frame}>
        <canvas key="paper" ref={paper} className="psp-confetti" aria-hidden="true" />
        <Night key="night" night={v.night} />
        <Board key="house" own words={v.words} shown={v.shown} up={v.up} zh={zh} night={v.night} turns={v.turns} show={show} over />
        {score}
        <div key="end" className="psp-talk" data-team={v.winner!} aria-live="polite">
          <Op words={v.words} night={v.night} zh={zh} />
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
          <Medals
            medals={v.medals}
            zh={zh}
            face={(id) => {
              const p = seats.find((s) => s.id === id);
              return p ? (
                <>
                  <SeatFace seat={p} size={26} />
                  {p.name}
                </>
              ) : null;
            }}
          />
          <Clues turns={v.turns} words={v.words} owners={v.shown} zh={zh} />
          <ShareTable make={() => ({ lang, night: v.night, words: v.words, owners: v.shown.map((x) => x ?? "civil"), up: v.up, turns: v.turns, winner: v.winner, why: v.why, coop: v.coop })} />
        </div>
        {show.killer && <Killer key="killer" zh={zh} onDone={() => show.setKiller(false)} />}
      </NetFrame>
    );

  const enough = here.filter((p) => v.votes[p.id] === -1).length;
  const cap = callerOf(v.team);
  /** the captain who is up has gone: nothing goes on until somebody else is */
  const stuck = (v.phase === "call" || v.phase === "cover") && away(v.callers[v.team]);
  const heir = stuck ? here.find((p) => p.id !== v.shared && !away(p.id)) : undefined;
  /** covering comes first; after a foul it needn't */
  const covers1 = !!covering && !kept;
  const writing = calling && !covers1;
  const rules1 = ruling && (judge === me || away(judge));
  const past = <Past turns={v.phase === "call" || v.phase === "cover" ? v.turns : v.turns.slice(0, -1)} zh={zh} />;
  // (the first clues of a game: what to do, in words. Later on everybody knows, and asks what the one before was)
  const early = v.turns.length <= 2;
  const mark = (i: number) => {
    if (v.key?.[i] !== mine) return sfx.wrong();
    sfx.tap();
    haptic(8);
    const next = aim.includes(i) ? aim.filter((x) => x !== i) : [...aim, i].slice(0, MOST);
    setAim(next);
    setN(next.length || 2);
  };
  const aimed = aim.map((i) => v.words[i]);
  const turner = v.turned && nameOf(v.turned);
  /** what the glass is about to do, in words */
  const glassSays = glass && (glass === "glass-on" ? glassOn(turner!, zh) : radioSays(glass, zh));
  /** this phone is one of those everybody waits for */
  const up = v.phase === "pick" ? myTurn && !caller : v.phase === "rule" ? rules1 : myTurn && caller;
  /** and this one has waited long enough */
  const turnIt = due && !up && !watching && !looking && (
    <button type="button" className="btn btn-ghost psp-turn" data-follow="no" aria-label={zh ? "翻沙漏，只给一分钟" : "Hurry up: turn the sand-glass, one minute"} onClick={() => (sfx.tap(), haptic(12), g("glass", { step: v.step }))}>
      <Hourglass size={18} aria-hidden="true" /> {zh ? "翻沙漏" : "Hurry up"}
    </button>
  );

  /** what is going on */
  const says = stuck ? (
    <Waiting>{heir && isHost ? (zh ? `队长 ${cap} 掉线了` : `${cap}, the captain, has gone`) : zh ? `队长 ${cap} 掉线了，等一下` : `${cap}, the captain, has gone. One moment`}</Waiting>
  ) : covers1 ? (
    <p>{v.phase === "cover" ? (zh ? "替对方放走一个蓝队特工，放哪个你挑" : "Let one blue agent get away: whichever you like") : zh ? "对方犯规了：你可以先接走一个自己队的特工" : "They broke the rules: you may first get one of your own agents out"}</p>
  ) : v.phase === "cover" ? (
    <Waiting>{zh ? `${cap} 在替对方放走一个特工` : `${cap} is letting an enemy agent go`}</Waiting>
  ) : writing ? (
    trouble ? (
      <p className="psp-warn" role="alert">
        {trouble.sure || v.coop ? troubleSays(trouble, zh) : doubtSays(trouble, zh)}
      </p>
    ) : glassSays ? (
      <p>{glassSays}</p>
    ) : (
      <p>
        {!aim.length
          ? zh
            ? `轮到你：点几扇${v.team === "red" ? "红" : "蓝"}的，写一个词把它们串起来`
            : `Your turn: tap the ${v.team} ones you mean, then write one word for them`
          : aim.length > 3
            ? zh
              ? `写一个词，把这 ${aim.length} 扇串起来`
              : `One word for all ${aim.length} of them`
            : zh
              ? `写一个词，${aim.length > 1 ? "串起" : "说的是"}「${aimed.join("、")}」`
              : `One word for ${aimed.join(", ").replace(/, ([^,]*)$/, " and $1")}`}
      </p>
    )
  ) : v.phase === "call" ? (
    <Waiting>{glassSays || (hq ? radioSays(hq, zh) : zh ? `${teamName(v.team, true)}的 ${cap} 在想暗号` : `${cap} (${teamShort(v.team, false)}) is thinking of a clue`)}</Waiting>
  ) : v.phase === "rule" && rules1 ? (
    <p>
      <b>{zh ? `「${turn.word}」行吗？` : `Is "${turn.word}" allowed?`}</b> {turn.doubt && troubleSays(turn.doubt, zh)}
    </p>
  ) : (
    <Clue turn={turn} left={v.phase === "pick" && !looking ? v.left : undefined} zh={zh} />
  );

  /** nothing to do but wait: the clues before this one, or while there are none (and in the first turns) what to go by; and the sand-glass, in the end */
  const before = v.phase === "pick" ? !early : v.turns.some((c) => !c.quiet && !c.foul);
  const waits = (hint: string) => (
    <>
      {glassSays && v.phase !== "call" ? (
        <p className="hint">{glassSays}</p>
      ) : before ? (
        past
      ) : (
        <p className="hint">{turnIt ? (zh ? "等急了？翻过来，只给一分钟" : "Taking too long?") : hint}</p>
      )}
      {turnIt}
    </>
  );

  /** what this phone has to do about it */
  const does = stuck ? (
    heir && isHost ? (
      <button type="button" className="btn btn-primary" onClick={() => g("caller", { pid: heir.id })}>
        {heir.id === me ? (zh ? "我来当队长" : "I'll be captain") : zh ? `让 ${heir.name} 当队长` : `Make ${heir.name} the captain`}
      </button>
    ) : (
      waits("")
    )
  ) : covers1 ? (
    <>
      {v.phase === "call" && (
        <button type="button" className="btn btn-ghost" onClick={() => setKept(true)}>
          {zh ? "不用了" : "No need"}
        </button>
      )}
      <button type="button" className="btn btn-primary" disabled={spot === null} onClick={() => spot !== null && g("cover", { i: spot })}>
        {spot === null ? (zh ? "在上面点一扇" : "Tap one above") : v.phase === "cover" ? (zh ? `放走「${v.words[spot]}」` : `Let "${v.words[spot]}" go`) : zh ? `接走「${v.words[spot]}」` : `Get "${v.words[spot]}" out`}
      </button>
    </>
  ) : writing ? (
    <form
      className="psp-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!word.trim() || trouble?.sure) return;
        haptic(12);
        g("call", { word: word.trim(), n, aim });
      }}
    >
      <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={20} placeholder={zh ? "一个词" : "One word"} aria-label={zh ? "暗号" : "Clue"} aria-invalid={!!trouble} autoComplete="off" autoCapitalize="off" enterKeyHint="send" />
      <Count n={n} onChange={setN} zh={zh} />
      <button type="submit" className="btn btn-primary" disabled={!word.trim() || !!trouble?.sure}>
        {zh ? "报出去" : "Say it"}
      </button>
    </form>
  ) : v.phase === "rule" ? (
    rules1 ? (
      <>
        <button type="button" className="btn btn-ghost" onClick={() => (sfx.tap(), g("foul"))}>
          {zh ? "犯规" : "Foul"}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => (sfx.tap(), g("allow"))}>
          {zh ? "同意" : "Allow it"}
        </button>
      </>
    ) : (
      <>
        <Waiting>{zh ? `等 ${callerOf(other(v.team))} 说行不行` : `${callerOf(other(v.team))} decides if it's allowed`}</Waiting>
        {turnIt}
      </>
    )
  ) : picking ? (
    <>
      {glassSays ? <p className="hint">{glassSays}</p> : early || v.need < 1 ? <p className="hint">{v.need > 1 ? (zh ? `${v.need} 个人点同一扇就敲` : `${v.need} of you on the same window, and you knock`) : zh ? "点哪扇就敲哪扇" : "Tap a window to knock"}</p> : past}
      <button type="button" className="btn btn-ghost" disabled={!turn.hits.length} aria-pressed={v.votes[me] === -1} onClick={() => (sfx.tap(), g("vote", { i: -1 }))}>
        {zh ? "就这些" : "That'll do"}
        {enough > 0 && ` ${enough}/${v.need}`}
      </button>
    </>
  ) : v.phase === "pick" ? (
    <>
      {waits(myTurn ? (zh ? "别出声，也别使眼色" : "Not a word, not a wink") : zh ? `${teamName(v.team, true)}在商量` : `${teamName(v.team, false)} is talking it over`)}
      {rules1 && (
        <SureButton ask={zh ? "确定犯规？" : "Sure it's a foul?"} onSure={() => g("foul")}>
          <Flag size={16} aria-hidden="true" /> {zh ? "犯规" : "Foul"}
        </SureButton>
      )}
    </>
  ) : watching ? (
    past
  ) : (
    waits(
      both
        ? zh
          ? "你两边都帮，轮到谁就替谁翻"
          : "You guess for whichever team is up"
        : caller
          ? zh
            ? "先看看底牌，下一个轮到你"
            : "Have a look at the key: you're next"
          : mine === v.team
            ? zh
              ? "他会说一个词加一个数字，你们来敲窗"
              : "You'll get one word and a number, then you knock on windows"
            : zh
              ? "下一个就轮到你们队"
              : "Your team is next",
    )
  );

  return (
    <NetFrame {...frame}>
      <Night key="night" night={v.night} />
      <Board
        key="house"
        own
        words={v.words}
        shown={v.shown}
        up={v.up}
        zh={zh}
        night={v.night}
        turns={v.turns}
        show={show}
        keyed={hidden ? null : v.key}
        first={v.first}
        picked={picking ? (v.votes[me] ?? null) : spot}
        aim={writing ? aim : undefined}
        flipping={v.flipping?.i}
        on={v.phase === "pick" ? on : undefined}
        onTap={
          picking
            ? (i) => {
                sfx.tap();
                haptic(8);
                g("vote", { i });
              }
            : covers1
              ? (i) => {
                  if (v.key?.[i] !== covering) return sfx.wrong();
                  sfx.tap();
                  haptic(8);
                  setSpot(spot === i ? null : i);
                }
              : writing
                ? mark
                : undefined
        }
      />
      {score}
      {/* (a table that plays with the sand-glass has a line for it; one that somebody turns over in the middle of a turn lies in the gap, and no window moves) */}
      <div className="psp-talk psp-foot" data-team={v.team} data-glass={(v.endsAt > 0 && !v.turned) || undefined}>
        {v.endsAt > 0 && <Glass key={v.turned} endsAt={v.endsAt} total={v.turned ? GLASS_MS : v.phase === "call" ? CALL_MS : PICK_MS} who={turner} zh={zh} />}
        <div className="psp-says" data-host={(isHost && !writing) || undefined} aria-live="polite">
          {says}
          {/* (the host's, for a table that waits for somebody who isn't coming back to it) */}
          {isHost && !writing && (
            <SureButton ask={zh ? "跳过这手？" : "Skip this turn?"} label={zh ? "跳过这手" : "Skip this turn"} onSure={() => g("skip", { step: v.step })}>
              <SkipForward size={20} aria-hidden="true" />
            </SureButton>
          )}
        </div>
        <div className="psp-does">{does}</div>
      </div>
      {show.killer && <Killer key="killer" zh={zh} onDone={() => show.setKiller(false)} />}
    </NetFrame>
  );
}

/** The sand-glass: a line that runs out. `who`: somebody who had to wait has turned it over. */
function Glass({ endsAt, total, who, zh }: { endsAt: number; total: number; who?: string; zh: boolean }) {
  const { now } = useRoom();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((x) => x + 1), 250);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.max(0, endsAt - now());
  const secs = Math.ceil(left / 1000);
  return (
    <p className="psp-glass" data-turned={!!who || undefined} data-late={secs <= 10 || undefined} role="timer">
      {who && <Hourglass size={12} aria-hidden="true" />}
      <i style={{ transform: `scaleX(${Math.min(1, left / total)})` }} />
      <span className="tabular">{zh ? `${secs} 秒` : `${secs}s`}</span>
    </p>
  );
}
