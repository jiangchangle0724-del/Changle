import { Layers } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS } from "../../account/Avatar";
import type { T } from "../../i18n";
import { seatArt } from "../../games/rogueArt";
import { BigCard } from "../../games/rogueBig";
import { Deck, type DeckHandle, type Spot } from "../../games/rogueDeck";
import { HouseContext } from "../../games/rogueCards";
import { cupLine, KingsCup } from "../../games/rogueCup";
import { canSnatch, CUP_ALL, perRank, SNATCH_MS } from "../../data/rogue13";
import { Hand, handSpot, type Held } from "../../games/rogueHand";
import { Podium } from "../../games/rogueLog";
import { gardenArt, GARDENS } from "../../games/rogueRound";
import { CountOff, useCountSound } from "../../games/rogueSeats";
import { Snatch, useSnatchSound } from "../../games/rogueSnatch";
import { RoundTable } from "../../games/rogueTable";
import { Trio } from "../../games/rogueTrio";
import { awardsOf } from "../../games/rogueTitles";
import type { RogueView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, TvClock, TvShow, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { NetDial } from "./NetRogue";
import { useCardSting, useHostOnline, useOnlineTable } from "./rogueOnline";
import { useFight } from "./rogueSnatchNet";
import "../../styles/rogue-play.css";
import "../../styles/tv-rogue.css";

const t = (zh: string, en: string): T => ({ zh, en });
const noop = () => {};

/**
 * 流氓十三张 on the big screen (made over Dec 22): the phones' own round table, large, everyone at it,
 * turning to whoever's turn it is; the card drawn flies off the deck and stands beside it as big as
 * the screen allows, and goes back; whatever round it starts is played on the table where the room
 * can follow it; the cards being kept stand at the bottom; and the camera stops everything.
 */
export default function TvRogue({ v, sound }: TvViewProps<RogueView>) {
  const { tx, tr, zh, lang } = useLang();
  const { players, seat, name } = useSeats();
  const custom = usePenaltyText().isCustom;
  const tb = useOnlineTable(v, players, custom);
  const { house, rule, up, shuffling, light, held, seats, sat, colors, people } = tb;
  // the big screen speaks for the table, once its sound has been turned on
  useHostOnline(v, tb, { lang, custom }, { card: sound, power: sound, deck: sound });
  useCardSting(tb, sound);
  useCountSound(v.line, sound, { lang, custom });
  const root = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const top = useRef<DeckHandle>(null);
  const cameFrom = useRef<{ key: string; spot: Spot | null }>({ key: "", spot: null });
  if (up && cameFrom.current.key !== tb.cardKey) cameFrom.current = { key: tb.cardKey, spot: top.current?.deckSpot() ?? null };
  const pay = custom ? tx("受罚", "pays") : tx("喝", "drinks");
  const who = (id: string | null | undefined) => (id ? <b style={{ color: AV_COLORS[colors[id] ?? 0] }}>{name(id)}</b> : null);
  const nose = v.interrupt?.kind === "nose" ? v.interrupt : null;
  const over = v.left === 0 && tb.idle && !v.interrupt;

  let middle: ReactNode = null;
  /** The words beside the table while no card stands there: a line, small, and one line big. */
  let small: ReactNode = null;
  let big: ReactNode = null;
  /** and what comes after that, small again */
  let then: ReactNode = null;
  let art: string | null = null;
  let clock: ReactNode = null;
  if (nose) {
    small = <>{who(nose.by)} {tx("喊的", "called it")}</>;
    big = tx("摸鼻子！", "Touch your nose!");
    clock = <TvClock endsAt={nose.endsAt} total={tb.pace.nose} sound={sound} size={150} />;
  } else if (shuffling) {
    small = tx("留着的牌都收回去了", "The kept cards are back in it");
    big = tx("新的一副牌", "A fresh deck");
  } else if (v.phase === "garden" && v.garden) {
    const gd = v.garden;
    art = gardenArt(gd.kind);
    small = who(gd.speaker);
    big = zh ? `说${tr(GARDENS[gd.kind]?.one ?? GARDENS[0].one)}` : `Name ${tr(GARDENS[gd.kind]?.one ?? GARDENS[0].one)}`;
    middle = (
      <NetDial key={`${gd.speaker}-${gd.said}`} total={tb.pace.garden} endsAt={gd.endsAt}>
        <img src={gardenArt(gd.kind)} alt="" draggable={false} />
        <em className="tabular" data-t={gd.said} />
      </NetDial>
    );
  } else if (v.phase === "grab" && v.grab && !up) {
    small = tx("抢着按手机上的数字", "Race to tap the number on your phone");
    big = tx("抢！", "Grab it!");
    middle = (
      <NetDial key={`g${v.grab.next}`} total={tb.pace.grab} endsAt={v.grab.endsAt}>
        <strong className="tabular is-num">{v.grab.next}</strong>
      </NetDial>
    );
  } else if (v.phase === "sevens" && v.sevens) {
    const sv = v.sevens;
    small = <>{tx("到", "")} {who(sv.speaker)}</>;
    big = tx("报数还是过？", "Say it, or pass?");
    middle = (
      <NetDial key={sv.n} total={tb.pace.from} endsAt={sv.endsAt}>
        <strong className={tb.said?.pass ? "is-word" : "tabular"}>{tb.said ? (tb.said.pass ? tx("过", "pass") : tb.said.n) : ""}</strong>
        <span>{tx("刚才说的", "just said")}</span>
      </NetDial>
    );
  } else if (v.phase === "pick" && !up) {
    small = who(v.drawer);
    big = zh ? `在点谁${pay}` : `is choosing who ${pay}`;
  } else if (v.phase === "judge" && !up) {
    small = who(v.drawer);
    big = tx("来点输的人", "names the loser");
  } else if (tb.drinking) {
    // (慢慢来: the table waits for them, and the room can see who for)
    const one = tb.drinking.length === 1 ? tb.drinking[0] : null;
    art = one ? seatArt(colors[one] ?? 0, custom ? "wow" : "drink") : null;
    small = custom ? tx("受罚", "Paying") : tx("在喝", "Drinking");
    big = one ? who(one) : tx(`还有 ${tb.drinking.length} 个人`, `${tb.drinking.length} to go`);
    then = tb.upNext && (one === tb.upNext ? (zh ? `${custom ? "罚" : "喝"}完就轮到 TA 抽` : "Then it's their turn") : zh ? <>{custom ? "罚" : "喝"}完轮到 {who(tb.upNext)}</> : <>Then {who(tb.upNext)}</>);
    clock = v.rest && <TvClock endsAt={v.rest.until} total={v.rest.until - v.rest.from} sound={false} size={96} />;
  } else if (tb.idle && tb.upNext) {
    const after = tb.beside(tb.upNext, 1);
    art = seatArt(colors[tb.upNext] ?? 0, "idle");
    small = tx("轮到", "Your turn,");
    big = who(tb.upNext);
    then = after && after !== tb.upNext && (zh ? <>下一个 {who(after)}</> : <>Next: {who(after)}</>);
  }

  const marks = { ...tb.marks };
  if (tb.said) marks[tb.said.pid] = tb.said.pass ? tx("过", "pass") : tb.said.n;
  const card = up && v.card ? { ...v.card, key: tb.cardKey } : null;
  const line: ReactNode =
    tb.trio
      ? <Trio trio={tb.trio} nameOf={name} colorOf={(id) => colors[id] ?? 0} />
      : rule?.kind === "cup" && v.drawer
        ? cupLine(zh, custom, tb.kings, v.cup ?? 0, name(v.drawer))
        : undefined;
  const cards: Held[] = held.map((h) => ({ power: h.power, rank: h.rank, who: name(h.who), color: colors[h.who] ?? 0, used: h.used, risky: h.power === "wc" && canSnatch(house) && !h.used }));
  const front = Math.max(0, sat.findIndex((p) => p.id === (light ?? v.drawer ?? v.turn)));

  return (
    <HouseContext.Provider value={house}>
      <TvShow
        game="rogue"
        className={`tvr is-${v.phase}`}
        phase={v.phase}
        round={
          <span className="tvr-left tabular">
            <Layers size={28} strokeWidth={2.4} aria-hidden="true" />
            {tx(`还剩 ${v.left} 张`, `${v.left} left`)}
          </span>
        }
      >
        <div ref={root} className="tvr-play">
          <div className="tvr-table">
            <RoundTable seats={seats} front={front} turn={light} moods={tb.faces} marks={marks} stock={v.stock} per={perRank(!!v.quick)} lit={tb.lit} sober={custom} max={262}>
              {tb.cup && <KingsCup {...tb.cup} per={perRank(!!v.quick)} next={tb.kings === 1} sound={sound} />}
              {middle ?? <Deck ref={top} remaining={v.left} played={tb.pile} canDraw={false} onDraw={noop} shuffling={shuffling} />}
            </RoundTable>
          </div>
          {over ? (
            <div className="tvr-end" key={`end-${v.deck ?? 1}`}>
              <Podium people={people} awards={awardsOf(people.map((p) => p.id), v.log ?? [], (id) => people.find((p) => p.id === id)?.n ?? 0, house, custom)} custom={custom} />
            </div>
          ) : (
            !up && (
              <div className={`tvr-say ${tb.drinking ? "is-drinking" : ""}`} key={`${v.phase}-${light ?? ""}-${nose ? "n" : ""}-${tb.drinking ? "d" : ""}`} lang={lang}>
                {art && <img src={art} alt="" draggable={false} />}
                {small && <p>{small}</p>}
                {big && <h1>{big}</h1>}
                {then && <p className="tvr-then">{then}</p>}
                {clock}
              </div>
            )
          )}
          <div className={`tvr-card ${up ? "is-up" : ""}`}>
            {up && (
              <p className="tvr-drew">
                {zh ? <>{who(v.drawer)} 抽到</> : <>{who(v.drawer)} drew</>}
              </p>
            )}
            <BigCard card={card} from={cameFrom.current.spot} to={() => (rule?.kind === "hold" ? handSpot(hand.current) : (top.current?.pileSpot() ?? top.current?.deckSpot() ?? null))} say={line} act={rule?.kind === "cup" && !tb.kings && v.cup ? CUP_ALL : undefined} max={470} />
          </div>
          <div ref={hand} className="tvr-hand">
            {!over && <Hand cards={cards} />}
          </div>
        </div>
        {v.line && <CountOff people={seats} line={v.line} way="tv" />}
        <Fight v={v} colors={colors} sound={sound} custom={custom} />
        <Photo v={v} sound={sound} face={(id) => <SeatFace seat={seat(id)} size={44} />} name={name} art={(id) => seatArt(colors[id] ?? 0, "wow")} />
      </TvShow>
    </HouseContext.Provider>
  );
}

/** 抢票: the two who are after the bathroom pass, side by side across the whole screen, and the sound of it for the room. */
function Fight({ v, colors, sound, custom }: { v: RogueView; colors: Record<string, number>; sound: boolean; custom: boolean }) {
  const { lang } = useLang();
  const now = useFight(v, colors);
  useSnatchSound(now, { hits: sound, voice: sound, lang, custom });
  return <AnimatePresence>{now && <Snatch key="snatch" now={now} way="tv" clock={now.step === "dare" && v.interrupt ? <TvClock endsAt={v.interrupt.endsAt} total={SNATCH_MS.dare} sound={sound} size={130} /> : undefined} />}</AnimatePresence>;
}

/** The camera stops the whole table: its photo across the whole screen, developing as on the phones. */
function Photo({ v, sound, face, name, art }: { v: RogueView; sound: boolean; face: (id: string) => ReactNode; name: (id: string) => string; art: (id: string) => string }) {
  const { tx } = useLang();
  const it = v.interrupt;
  if (it?.kind !== "camera") return null;
  return (
    <div className={`tvr-stop is-camera is-${it.phase}`} key={`cam-${it.by}`}>
      <i className="tvr-flash" key={`flash-${it.phase}`} aria-hidden="true" />
      <div className="rg-photo tvr-photo" key={it.phase}>
        <div className="rg-photo-pic">
          {it.phase === "freeze" ? (
            <>
              <p className="tvr-photo-big">
                <Bi t={t("不许动！", "Freeze!")} />
              </p>
              <TvClock endsAt={it.endsAt} total={3500} sound={sound} size={96} />
            </>
          ) : (
            <>
              <img className="tvr-photo-art" src={art(it.by)} alt="" style={{ "--k": 0 } as CSSProperties} />
              <p className="tvr-photo-big">
                <Bi t={t("谁动了？", "Who moved?")} />
              </p>
            </>
          )}
        </div>
        <p className="rg-photo-line tvr-photo-line">
          {face(it.by)}
          {it.phase === "freeze" ? tx(`${name(it.by)} 拍照了，别动`, `${name(it.by)} took a photo. Don't move.`) : tx(`${name(it.by)} 在看照片，看谁动了`, `${name(it.by)} is checking who moved`)}
        </p>
      </div>
    </div>
  );
}
