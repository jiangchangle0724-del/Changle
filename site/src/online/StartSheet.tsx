import { ChevronLeft, ChevronRight, MonitorPlay, ScanLine } from "lucide-react";
import { lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAccount } from "../account/AccountContext";
import { LateSheet } from "../components/ScreenGuard";
import { Sheet } from "../components/Sheet";
import { HINTS } from "../games/hints";
import { fits, menu, onTheTable } from "../games/menu";
import { readPlayed, rememberPlayed } from "../games/played";
import { GAME_BY_ID, type GameId, type GameMeta } from "../games/registry";
import { Crew } from "../home/Crew";
import { keepGroup, readGroup } from "../home/group";
import { Ways } from "../home/Ways";
import { ART } from "../lib/art";
import { toCount } from "../lib/crowd";
import { takeOff } from "../lib/flight";
import { haptic, homeSfx as sfx, unlockAudio } from "../lib/homeAudio";
import { EASE, play } from "../lib/motion";
import { afterTap, Tick } from "../lib/tick";
import { setJoinVia } from "../lib/track";
import { navigate, pathOf, useBackCloses } from "../router";
import { ONLINE_GAMES } from "../shared/protocol";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { fillScreen } from "./beTv";
import { CodeBoxes } from "./CodeBoxes";
import { newCode, queueGame, savedName, saveName, setIntent } from "./config";
import { loadRoom, tableReady } from "./door";
import { useLastTable } from "./lastTable";
import { apple } from "./mirror";
import { Seated, seatedLine } from "./table/BackToTable";
import { nameIdea } from "./table/look";
import "./sit.css";
import "./start.css";

const PlayersSheet = lazy(() => import("../components/PlayersSheet").then((m) => ({ default: m.PlayersSheet })));

/** One question at a time: how to play; on one phone what and how many; with a phone each whether there is a TV, and how to get onto it. */
type Step = "how" | "one" | "own" | "cast" | "web";

/** Can it be played on one phone at all? (最后一张 is every hand for itself; the others need a big screen of their own.) */
const onOnePhone = (g: GameMeta) => g.ready && !g.speaker && !g.stage && g.id !== "lastcard";
export const quickSeats = (g: GameMeta, n = 4) => Math.min(g.maxPlayers, Math.max(g.solo?.min ?? g.minPlayers, n));

/**
 * 开局, the one way in (Steve, 2026-12-26: 「我圈出来的部分是不是都可以整合到下面的开局里面。以后点开开局就是2个选项…make it easy for
 * beginners」): everybody round one phone, or each with their own. A friend's table is under them, by its code or its QR.
 * With a phone each there is one more thing to know, whether there is a TV: this very device can be it (「这台手机/平板/电脑投屏airplay
 * hdmi… 当电视」), or the TV opens changle.ca/tv itself. Whoever sits down first at a TV's own table is its host.
 * From a game's card one of the two ways is chosen already (`at`). Nobody is asked for a name here: a phone that has one uses
 * it, the others get to choose at the table.
 */
export function StartSheet({ open, onClose, at = "how", game, onScan, onPlay }: { open: boolean; onClose: () => void; at?: "how" | "one" | "own"; /** the game at the front of the table, or whose card this is */ game?: GameId; /** (`carry`: the game to put up at the table that is scanned) */ onScan?: (carry?: GameId) => void; onPlay: (id: GameId) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { me } = useAccount();
  const last = useLastTable(open && at === "how", true);
  const known = savedName() || me?.name.slice(0, 14) || "";

  // where they are, and how they got there. (It opens at its first question each time; on its way out it stays as it was)
  const [path, setPath] = useState<Step[]>([at]);
  const [was, setWas] = useState(open);
  const [shown, setShown] = useState(game);
  if (open !== was) {
    setWas(open);
    if (open) {
      setPath([at]);
      setShown(game);
    }
  }
  const step = path[path.length - 1];
  const g = shown ? GAME_BY_ID[shown] : null;
  const carry = shown && (ONLINE_GAMES as readonly string[]).includes(shown) ? shown : undefined;

  /** the sheet's height before a step, so that it grows or shrinks to the next one instead of jumping */
  const stage = useRef<HTMLDivElement>(null);
  const tall = useRef({ h: 0, dir: 1 });
  const turn = (dir: 1 | -1, next: (p: Step[]) => Step[]) => {
    tall.current = { h: stage.current?.closest(".sheet")?.getBoundingClientRect().height ?? 0, dir };
    setPath(next);
  };
  const to = (s: Step) => {
    sfx.tap();
    haptic(8);
    // (the button goes with its question: an iPhone's tick comes first)
    afterTap(() => turn(1, (p) => [...p, s]));
  };
  const back = () => turn(-1, (p) => (p.length > 1 ? p.slice(0, -1) : p));
  // (the phone's back button goes a question back; each has an entry of its own)
  useBackCloses(open && path.length > 1, back);
  useBackCloses(open && path.length > 2, back);
  useLayoutEffect(() => {
    const { h, dir } = tall.current;
    const sheet = stage.current?.closest<HTMLElement>(".sheet");
    if (!h || !sheet) return;
    tall.current = { h: 0, dir: 1 };
    play(sheet, [{ transform: `translateY(${sheet.getBoundingClientRect().height - h}px)` }, { transform: "none" }], { duration: 380, easing: EASE.settle });
    play(stage.current, [{ transform: `translateX(${dir * 28}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: EASE.settle });
    stage.current?.closest(".sheet-body")?.scrollTo({ top: 0 });
  }, [step]);

  // the table's file comes while they look; on a slow line, what was pressed says it's on its way
  const [going, setGoing] = useState<"code" | "back" | "new" | "tv">();
  useEffect(() => {
    if (!open) return setGoing(undefined);
    loadRoom().catch(() => {});
    import("../components/PlayersSheet").catch(() => {});
  }, [open]);
  const go = async (code: string, how: "code" | "back" | "new") => {
    setGoing(how);
    await tableReady();
    afterTap(() => {
      onClose();
      navigate(`/t/${code}`);
    });
  };
  const sit = (code: string, how: "code" | "back" = "code") => {
    setJoinVia("code");
    // (without a name yet, the table's own door asks: everyone there is on it already)
    if (known) setIntent({ code, create: false, name: known });
    if (step === "web" && carry) queueGame(code, carry);
    void go(code, how);
  };
  const table = () => {
    const code = newCode();
    const name = known || nameIdea(lang);
    saveName(name);
    setIntent({ code, create: true, name });
    if (carry) queueGame(code, carry);
    void go(code, "new");
  };
  /** changle.ca/tv opens a table of its own and holds its code up. Its sound and the whole screen are had inside this tap. */
  const beScreen = () => {
    unlockAudio();
    fillScreen();
    setGoing("tv");
    afterTap(() => {
      onClose();
      navigate(pathOf({ kind: "tv", ...(carry ? { game: carry } : {}) }));
    });
  };

  const [names, setNames] = useState<boolean>();
  // (a computer is a big screen already)
  const computer = typeof window !== "undefined" && window.matchMedia("(min-width: 900px) and (hover: hover)").matches;
  const site = `${window.location.host.replace(/^www\./, "")}/tv`;

  const code = (label: string, scan: boolean) => (
    <div className="sit-code">
      <h3 className="field-label">{label}</h3>
      <div className="sit-row">
        <CodeBoxes id="online-code" label={zh ? "四位桌号" : "Four-letter table code"} onCode={sit} />
        {scan && onScan && (
          <button type="button" className="join-scan" onClick={() => onScan()}>
            <ScanLine size={24} aria-hidden="true" />
            {zh ? "扫码" : "Scan"}
          </button>
        )}
      </div>
    </div>
  );
  const row = (pic: string, name: string, line: string, go: () => void, className = "") => (
    <button type="button" className={`start-row ${className}`} onClick={go}>
      <img src={`${ART}/start/${pic}.webp`} alt="" width={460} height={346} draggable={false} />
      <span>
        <strong>{name}</strong>
        <small>{line}</small>
      </span>
      <ChevronRight size={20} aria-hidden="true" />
      <Tick />
    </button>
  );
  const todo = (pic: string, lines: ReactNode[]) => (
    <>
      <img className="start-pic" src={`${ART}/start/${pic}.webp`} alt="" width={460} height={346} draggable={false} />
      <ol className="start-todo">
        {lines.map((line, i) => (
          <li key={i}>
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </>
  );

  const steps: Record<Step, () => { title: string; body: ReactNode }> = {
    how: () => ({
      title: zh ? "开局" : "Let's play",
      body: (
        <>
          {last && (
            <button type="button" className="sit-back" onClick={() => sit(last.code, "back")}>
              <Seated info={last.info} />
              <span>
                <strong>{zh ? `回到 ${last.code} 桌` : `Back to table ${last.code}`}</strong>
                <small>{seatedLine(last.info, lang)}</small>
              </span>
              <ChevronRight size={20} aria-hidden="true" />
              <Tick />
            </button>
          )}
          <Ways onOne={() => to("one")} onOwn={() => to("own")} />
          {code(onScan ? (zh ? "朋友开好桌了？输桌号，或者扫码" : "A friend has a table? Type its code, or scan") : zh ? "朋友开好桌了？输桌号" : "A friend has a table? Type its code", true)}
        </>
      ),
    }),
    one: () => ({
      title: zh ? "多人用一部手机玩" : "Share one phone",
      body: <OnePhone game={shown} onGame={setShown} onNames={() => setNames(true)} onPlay={(id) => (onClose(), onPlay(id))} />,
    }),
    own: () => ({
      title: zh ? "有电视吗？" : "Is there a TV?",
      body: (
        <>
          <div className="start-rows">
            {row("own", zh ? "没有，看手机就行" : "No, phones are enough", zh ? "马上开桌，朋友扫码坐下" : "Your table opens now. Friends scan to sit down", table, "join-open")}
            {computer
              ? row("cast", zh ? "有，就用这台电脑" : "Yes, this computer", zh ? "接到电视更大。大家拿手机扫码坐下" : "Bigger still on a TV. Everyone scans to sit down", beScreen, "join-tv")
              : row("cast", zh ? "有，把这台投上去" : "Yes, I'll put this one on it", zh ? "手机、平板都行，AirPlay 或 HDMI 线" : "A phone or tablet, by AirPlay, casting or HDMI", () => to("cast"), "join-tv")}
            {row("web", zh ? "有，电视自己能上网" : "Yes, and it has a browser", zh ? `电视或电脑打开 ${site}` : `Open ${site} on the TV or a computer`, () => to("web"))}
          </div>
          <p className="hint start-later">{zh ? "进桌以后也能随时投上去，或者让谁的手机当电视" : "You can add a TV later too, or let anyone's phone be it"}</p>
        </>
      ),
    }),
    cast: () => ({
      title: zh ? "把这台投到电视" : "Make this the TV",
      body: (
        <>
          {todo("cast", [
            apple()
              ? zh
                ? "从屏幕右上角往下滑，点「屏幕镜像」，选你的电视。有 HDMI 线就直接插上"
                : "Swipe down from the top right corner, tap Screen Mirroring, pick your TV. Or plug in an HDMI cable"
              : zh
                ? "从屏幕顶上往下滑，点「投屏」，选你的电视。有 HDMI 线就直接插上"
                : "Swipe down from the top, tap Cast or Smart View, pick your TV. Or plug in an HDMI cable",
            zh ? "横过来放好。这台只当电视，不参加游戏" : "Turn it sideways. This one is only the TV and doesn't play",
            zh ? "大家拿手机扫电视上的码。第一个坐下的是主人，随时能换人" : "Everyone scans the code on the TV. Whoever sits first is the host, and can hand it on",
          ])}
          <button type="button" className="btn btn-primary btn-lg btn-block join-tv" onClick={beScreen}>
            <MonitorPlay size={22} aria-hidden="true" />
            {zh ? "投好了，开始" : "It's on the TV, start"}
            <Tick />
          </button>
        </>
      ),
    }),
    web: () => ({
      title: zh ? "电视自己打开" : "Open it on the TV",
      body: (
        <>
          {todo("web", [
            <>
              {zh ? "在电视或电脑的浏览器打开" : "In the TV's or a computer's browser, open"} <b className="start-site">{site}</b>
            </>,
            zh ? "拿这台手机扫电视上的码，你就是主人" : "Scan the code on it with this phone, and you're the host",
          ])}
          {onScan && !computer && (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => onScan(carry)}>
              <ScanLine size={22} aria-hidden="true" />
              {zh ? "扫电视上的码" : "Scan the code on the TV"}
              <Tick />
            </button>
          )}
          {code(onScan && !computer ? (zh ? "扫不了？输电视上的桌号" : "Can't scan? Type the code on the TV") : zh ? "输电视上的桌号" : "Type the code on the TV", false)}
        </>
      ),
    }),
  };
  const { title, body } = steps[step]();

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={
          <span className="start-title">
            {path.length > 1 && (
              <button type="button" className="icon-btn start-back" onClick={back} aria-label={zh ? "上一步" : "Back"}>
                <ChevronLeft size={24} aria-hidden="true" />
              </button>
            )}
            {title}
          </span>
        }
        gel={g?.gel}
        // (what is at the front of the table; the other questions have pictures of their own, and longer names)
        art={
          step === "how" && (
            <div className="join-art" aria-hidden="true">
              <Art name={g?.id ?? "join"} eager />
            </div>
          )
        }
      >
        <div className="join start" data-going={going} inert={!!going} aria-busy={!!going}>
          <div key={step} ref={stage} className="start-step">
            {body}
          </div>
        </div>
      </Sheet>
      {names !== undefined && (
        <LateSheet open={names} onClose={() => setNames(false)}>
          <PlayersSheet open={names} onClose={() => setNames(false)} />
        </LateSheet>
      )}
    </>
  );
}

/** Everybody round this phone: what to play (the game at the front of the table comes first), how many of us, and off it goes. */
function OnePhone({ game, onGame, onNames, onPlay }: { game?: GameId; onGame: (id: GameId) => void; onNames: () => void; onPlay: (id: GameId) => void }) {
  const { lang, tr, ui, players, family, setCount, fillSeats } = useStore();
  const zh = lang === "zh";
  // tonight's people; until anyone has been counted, as many as last time, who are only kept once it matters
  const guess = useMemo(() => toCount([], readGroup(), lang), [lang]);
  const people = players.length ? players : guess;
  const count = people.length;
  // (the order is set as the sheet opens: nothing moves under a finger)
  const [games] = useState(() => {
    const all = menu(onTheTable(family), count, readPlayed()).filter(onOnePhone);
    const first = all.find((x) => x.id === game);
    return first ? [first, ...all.filter((x) => x !== first)] : all;
  });
  const g = games.find((x) => x.id === game) ?? games[0];
  const row = useRef<HTMLDivElement>(null);
  const range = g.minPlayers === g.maxPlayers ? `${g.minPlayers}` : `${g.minPlayers}–${g.maxPlayers}`;
  const start = () => {
    sfx.settle();
    haptic(12);
    // (its picture goes along to the game's own stage: GameToy.tsx)
    takeOff(row.current?.querySelector('[aria-checked="true"] .ui-art'));
    // (whoever stands here now is who sits down; a game for more of them has numbered seats added)
    if (!players.length) setCount(count, guess);
    fillSeats(quickSeats(g, count));
    rememberPlayed(g.id);
    afterTap(() => onPlay(g.id));
  };
  return (
    <>
      <div>
        <h3 className="field-label" id="start-what">
          {zh ? "玩什么" : "What to play"}
        </h3>
        <div className="start-games" ref={row} role="radiogroup" aria-labelledby="start-what">
          {games.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={x === g}
              className="start-game"
              onClick={() => {
                sfx.tap();
                haptic(6);
                onGame(x.id);
              }}
            >
              <Art name={x.id} />
              <b>{tr(x.name)}</b>
              <Tick />
            </button>
          ))}
        </div>
        <p className="start-about">
          {tr(HINTS[g.id] ?? { zh: "大家传着同一部手机", en: "Pass one phone around" })}
          <span className={fits(g, count) ? undefined : "is-off"}>{ui("playersCount", { n: range })}</span>
        </p>
      </div>
      <div>
        <h3 className="field-label">{zh ? "几个人" : "How many of us"}</h3>
        <Crew
          people={people}
          onCount={(n) => {
            if (n > count) sfx.pop();
            else sfx.tap();
            haptic(4);
            setCount(n, guess);
            keepGroup(n);
          }}
          onPeople={() => {
            setCount(count, guess);
            onNames();
          }}
        />
      </div>
      <button type="button" className="btn btn-primary btn-lg btn-block start-go" onClick={start}>
        {zh ? "开始" : "Start"}
        <Tick />
      </button>
    </>
  );
}
