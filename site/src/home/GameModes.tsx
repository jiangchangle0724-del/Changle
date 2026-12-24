import { Bot, Gavel, Play, RadioTower, Send, Smartphone, Sparkles, Tv, UserPlus } from "lucide-react";
import { MemberMark } from "../account/MemberMark";
import { HINTS } from "../games/hints";
import { HOW } from "../games/how";
import type { GameMeta } from "../games/registry";
import { useReady } from "../games/ahead";
import { fill } from "../i18n";
import { afterTap, Tick } from "../lib/tick";
import { SOLO_FOR_MEMBERS } from "../party/draw/members";
import { go } from "../router";
import { ONLINE_GAMES } from "../shared/protocol";
import { FRAMES } from "../games/rules/frames";
import { RuleStrip } from "../games/rules/RuleStrip";
import { usePenaltyText, useStore } from "../store";
import { Guide } from "../ui/Guide";
import { quickSeats, type ModeProps } from "./GameSheet";

const words = {
  onePhone: { zh: "一部手机玩", en: "Play on this phone" },
  onePhoneHint: { zh: "大家传着同一部手机", en: "Pass one phone around" },
  everyonePhone: { zh: "每人用自己的手机", en: "Everyone on their own phone" },
  everyonePhoneHint: { zh: "开一桌，发链接或二维码", en: "Open a table, share the link or QR" },
  quickStart: { zh: "马上开始", en: "Start now" },
  quickStartHint: { zh: "不用填名字，按 1–{n} 号玩，一部手机传着玩", en: "No names needed: seats 1–{n}, one phone passed around" },
  quickStartFill: { zh: "再补 {k} 个号码位就开始，一部手机传着玩", en: "Adds {k} numbered seats and starts, one phone passed around" },
  addNames: { zh: "先写名字", en: "Add names first" },
  addNamesHint: { zh: "名字写上，轮到谁一眼就知道", en: "With names, everyone sees whose turn it is" },
  soonBody: { zh: "这个游戏正在做，很快就能玩。想早点玩到，去许愿罐说一声。", en: "This one is being built and lands soon. Want it sooner? Say so in the wish jar." },
} as const;

type Props = ModeProps & { game: GameMeta; primeAudio: () => void; tvHelp: boolean; toggleHelp: () => void };

/** The rules (three pictures where the game has them, its lines otherwise), then the ways to play. */
export default function GameModes(props: Props) {
  const g = props.game;
  const { tr, family } = useStore();
  const custom = usePenaltyText().isCustom;
  const frames = FRAMES[g.id];
  useReady(g.id);
  return (
    <>
      {frames ? (
        <RuleStrip id={g.id} frames={frames} gel={g.gel} />
      ) : (
        <p className="game-card-how">{tr((family && HOW[g.id].family) || (custom && HOW[g.id].custom) || HOW[g.id].how)}</p>
      )}
      <Modes {...props} />
      <Guide of={g.id} />
    </>
  );
}

/** (also drawn while the site is built, into the page a shared link opens: scripts/cards.ts) */
export function Modes({
  game: g,
  primeAudio,
  tvHelp,
  toggleHelp,
  need,
  seats,
  onPlay,
  onQuickStart,
  onOnline,
  onAddPeople,
  onWishlist,
}: Props) {
  const { ui, tr, lang } = useStore();
  const zh = lang === "zh";
  // a computer (or a TV browser) can become the big screen right here; a phone gets told where to go
  const bigScreen = () => {
    const wide = window.matchMedia("(min-width: 900px) and (hover: hover)").matches;
    // a stage on its own Worker (一起跳) is a real page load, not a page of this site
    if (wide && g.stage) window.location.assign(g.stage.screen);
    else if (wide) go({ kind: "tv", game: g.id }, true);
    else toggleHelp();
  };
  // the DJ booth: this device is the speaker at once (Steve on Nov 11: a phone everyone shares,
  // mirrored to the TV, "直接开始播放音乐"). The tap wakes the sound (an iPhone allows it only in a
  // tap), and a phone goes full screen and sideways where the browser lets a page (Android)
  const phoneHere = !window.matchMedia("(min-width: 900px) and (hover: hover)").matches;
  const speakHere = () => {
    primeAudio();
    if (phoneHere)
      void document.documentElement
        .requestFullscreen?.({ navigationUI: "hide" })
        .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
        .catch(() => {});
    go({ kind: "tv", game: g.id }, true);
  };
  const where = g.stage ? `${window.location.host}${g.stage.screen}` : g.speaker ? `${window.location.host}${g.speaker}` : `${window.location.host}/tv`;
  return g.ready && g.stage ? (
    // on its own Worker (一起跳, 抓紧了): a TV or computer is the stage, phones join it there; the
    // stage can be this device mirrored to the TV (`mirror`). A game that also plays on phones
    // alone (抓紧了, `phone`) puts that first on a phone
    <div className="game-card-modes">
      {g.stage.phone && phoneHere && (
        <button type="button" className="mode-btn mode-primary" onClick={() => window.location.assign(g.stage!.phone!.url)}>
          <RadioTower size={22} />
          <span>
            <strong>{zh ? "用手机玩" : "Play on phones"}</strong>
            <small>{tr(g.stage.phone.note)}</small>
          </span>
        </button>
      )}
      <button type="button" className={g.stage.phone && phoneHere ? "mode-btn" : "mode-btn mode-primary"} onClick={bigScreen} aria-expanded={tvHelp}>
        <Tv size={22} />
        <span>
          <strong>{g.stage.mirror ? (zh ? "这台手机/电脑投屏电视" : "Mirror this phone or computer to the TV") : zh ? "电视或电脑当舞台" : "A TV or computer is the stage"}</strong>
          {g.stage.note && <small>{tr(g.stage.note)}</small>}
        </span>
      </button>
      {tvHelp && (
        <div className="mode-help">
          <p>
            {g.stage.mirror
              ? zh
                ? "把这台手机或电脑投屏到电视（iPhone、iPad、Mac 用 AirPlay），手机横过来，再点下面的按钮。电视上会出二维码，大家用自己的手机扫码加入。"
                : "Mirror this phone or computer to the TV (AirPlay from an iPhone, iPad or Mac), turn a phone sideways, then tap the button below. A QR code comes up on the TV; everyone scans it with their own phone."
              : zh
                ? `在电视或电脑的浏览器里打开 ${where}，点「开始」。屏幕上有二维码，大家扫码进来。`
                : `On the TV or computer, open ${where} in the browser and press Start. A QR code comes up; everyone scans it to join.`}
          </p>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => window.location.assign(g.stage!.screen)}>
            {g.stage.mirror ? (zh ? "开始当舞台" : "Start the stage") : zh ? "就用这台设备当舞台" : "Use this device as the stage"}
          </button>
        </div>
      )}
      <button type="button" className="mode-btn" onClick={() => window.location.assign(g.stage!.join)}>
        <Smartphone size={22} />
        <span>
          <strong>{zh ? "用手机加入" : "Join from your phone"}</strong>
          <small>{zh ? "舞台已经开了：扫码，或者输大屏上的 4 位房间码" : "The stage is up: scan in, or type the 4-character code on it"}</small>
        </span>
      </button>
    </div>
  ) : g.ready && g.speaker ? (
    // played from a big screen (the DJ booth): this device as the speaker, the music on at
    // once (a phone everyone shares, its screen on the TV; or a computer); or everyone's phone
    <div className="game-card-modes">
      <button type="button" className="mode-btn mode-primary" onClick={speakHere}>
        {phoneHere ? <Smartphone size={22} /> : <Tv size={22} />}
        <span>
          <strong>{phoneHere ? (zh ? "公用手机（投屏电视）" : "A shared phone (on the TV)") : zh ? "这台电脑当音箱" : "This computer is the speaker"}</strong>
          <small>
            {phoneHere
              ? zh
                ? "横过来投到电视上，拿它放歌、点歌"
                : "Sideways, mirrored to the TV: the music starts, and songs are picked on it"
              : zh
                ? "接上电视或音响，音乐马上开始"
                : "Hook it up to the TV: the music starts at once"}
          </small>
        </span>
      </button>
      <button type="button" className="mode-btn" onClick={() => onOnline(g.id)}>
        <RadioTower size={22} />
        <span>
          <strong>{tr(words.everyonePhone)}</strong>
          <small>{tr(words.everyonePhoneHint)}</small>
        </span>
      </button>
    </div>
  ) : g.ready ? (
    <div className="game-card-modes">
      {need > 0 ? (
        // two taps from the board to a running game: no names, numbered seats (names already
        // typed stay, the numbers carry on after them); naming people is the second button
        <>
          <button type="button" className="mode-btn mode-primary" onClick={() => afterTap(() => onQuickStart(g.id))}>
            <Tick />
            <Play size={22} />
            <span>
              <strong>{tr(words.quickStart)}</strong>
              <small>
                {need === (g.solo?.min ?? g.minPlayers)
                  ? fill(tr(g.unnamed ?? words.quickStartHint), { n: quickSeats(g, seats) })
                  : fill(tr(words.quickStartFill), { k: quickSeats(g, seats) - ((g.solo?.min ?? g.minPlayers) - need) })}
              </small>
            </span>
          </button>
          <button type="button" className="mode-btn" onClick={onAddPeople}>
            <UserPlus size={22} />
            <span>
              <strong>{tr(words.addNames)}</strong>
              <small>{tr(words.addNamesHint)}</small>
            </span>
          </button>
        </>
      ) : (
        <button type="button" className="mode-btn mode-primary" onClick={() => afterTap(() => onPlay(g.id))}>
          <Tick />
          <Smartphone size={22} />
          <span>
            <strong>{tr(words.onePhone)}</strong>
            <small>{tr(HINTS[g.id] ?? words.onePhoneHint)}</small>
          </span>
        </button>
      )}
      {/* a game the rooms server can't run yet (一本正经) is one phone only */}
      {(ONLINE_GAMES as readonly string[]).includes(g.id) && (
        <button type="button" className="mode-btn" onClick={() => onOnline(g.id)}>
          <RadioTower size={22} />
          <span>
            <strong>{tr(words.everyonePhone)}</strong>
            <small>{tr(words.everyonePhoneHint)}</small>
          </span>
        </button>
      )}
      {/* 你画我猜 for one: 团子 does the guessing (party/draw/Solo.tsx), or a friend who gets the drawing as a link (party/draw/friend) */}
      {g.id === "draw" && (
        <div className="mode-pair">
          <button type="button" className="mode-btn" onClick={() => (primeAudio(), go({ kind: "game", id: "draw", c: "solo" }))}>
            <Bot size={22} />
            <span>
              <strong>
                {zh ? "画给团子猜" : "For Dumpling"} {SOLO_FOR_MEMBERS && <MemberMark lang={lang} />}
              </strong>
              <small>{zh ? "一个人玩，它边看边猜" : "Play solo: it guesses as you draw"}</small>
            </span>
          </button>
          <button type="button" className="mode-btn" onClick={() => (primeAudio(), go({ kind: "game", id: "draw", guess: true }))}>
            <Send size={22} />
            <span>
              <strong>{zh ? "画给朋友猜" : "For a friend"}</strong>
              <small>{zh ? "画一幅，发个链接过去" : "Draw one and send it as a link"}</small>
            </span>
          </button>
        </div>
      )}
      {/* 一本正经 for one: three of them explain, you are the judge (party/straightface/SoloStraightFace.tsx) */}
      {g.id === "straightface" && (
        <button type="button" className="mode-btn" onClick={() => (primeAudio(), go({ kind: "game", id: "straightface", c: "solo" }))}>
          <Gavel size={22} />
          <span>
            <strong>{zh ? "一个人：你当裁判" : "Solo: be the judge"}</strong>
            <small>{zh ? "三个人都说知道，只有一个没瞎编。五个词，两分钟" : "Three swear they know. One really does. Five words, two minutes"}</small>
          </span>
        </button>
      )}
      {g.id === "punchline" && (
        <button type="button" className="mode-btn" onClick={bigScreen} aria-expanded={tvHelp}>
          <Tv size={22} />
          <span>
            <strong>{zh ? "电视当大屏幕" : "On a big screen"}</strong>
            <small>{zh ? "电视或电脑放整场演出，大家用手机写和投票" : "A TV or computer runs the show. Phones write and vote."}</small>
          </span>
        </button>
      )}
      {/* 戏精大赏: this phone, cast to the TV, is the theatre (the whole show and its music), and doesn't play */}
      {g.id === "drama" && (
        <button type="button" className="mode-btn" onClick={() => go({ kind: "tv", game: g.id }, true)}>
          <Tv size={22} />
          <span>
            <strong>{zh ? "这台手机投屏到电视" : "Cast this phone to the TV"}</strong>
            <small>{zh ? "横过来投屏，电视放整场戏和配乐，这台手机不参加" : "Turn it sideways and cast it: the TV shows the whole show with its music. This phone doesn't play."}</small>
          </span>
        </button>
      )}
      {/* already at a big screen: it can be the table's, for any game played online (Punchline and Drama say it their own way above) */}
      {!phoneHere && g.id !== "punchline" && g.id !== "drama" && (ONLINE_GAMES as readonly string[]).includes(g.id) && (
        <button type="button" className="mode-btn" onClick={bigScreen}>
          <Tv size={22} />
          <span>
            <strong>{zh ? "这块屏幕当大屏" : "Use this as the big screen"}</strong>
            <small>{zh ? "接上电视更好，大家扫码入座，用手机玩" : "Better on a TV. Everyone scans to sit down and plays on their phone"}</small>
          </span>
        </button>
      )}
      {tvHelp && (
        <p className="mode-help">
          {zh ? `在电视或电脑的浏览器里打开 ${where}，屏幕上会出现二维码，大家扫码入座。` : `On the TV or computer, open ${where} in the browser. A QR code comes up; everyone scans it to sit down.`}
        </p>
      )}
    </div>
  ) : (
    <div className="game-card-soon">
      <p>{tr(words.soonBody)}</p>
      <button type="button" className="btn btn-primary btn-block" onClick={onWishlist}>
        <Sparkles size={18} />
        {ui("toWishlist")}
      </button>
    </div>
  );
}
