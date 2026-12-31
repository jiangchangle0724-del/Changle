// The phone before a round, held either way: who's in (eight places, a 团子 each), what to play (the host
// picks), where to hide (four pictures to vote on), the host's switches, how to play in little films, and
// the host's Start under the thumb. Practice has its own: what to play, and the four places to start in.
import { useEffect, useState } from "preact/hooks";
import { ARENAS, FIELD, knockoutPath, MATCH_PLACES, MIN_PLAYERS, type ArenaId, type Mode } from "../../engine";
import type { ClientMsg, RoomView } from "../../room/protocol";
import { art, screenUrl } from "../base";
import { t } from "../i18n";
import { usePlacesAhead } from "../placeFiles";
import { preloadArena } from "./Arena";
import { clauses, Icon, Switch } from "./chrome";
import { Dango } from "./Dango";
import { InviteSheet } from "./InviteSheet";
import { Frames } from "./Frames";
import { HomeTip } from "./HomeScreen";
import { ModeFilm, PlayPick } from "./ModeCard";
import { MODE_HOW, PLAY_NAME } from "./modes";
import type { Listen } from "./Room";
import { Seats } from "./Seats";
import { WarmPad } from "./WarmPad";

export const ARENA_THUMBS: Record<ArenaId, string> = {
  plaza: art("thumb-plaza.webp"),
  metro: art("thumb-metro.webp"),
  gallery: art("thumb-gallery.webp"),
  market: art("thumb-market.webp")
};

export const ARENA_SHORT: Record<ArenaId, "plazaShort" | "metroShort" | "galleryShort" | "marketShort"> = {
  plaza: "plazaShort",
  metro: "metroShort",
  gallery: "galleryShort",
  market: "marketShort"
};

/**
 * Practice opens here (Steve, 2026-11-13: pick the place yourself as soon as you're in; and since
 * 2026-12-22 what to play): five ways to play across the top, 淘汰挑战赛 first, and the four places as
 * pictures: a tap starts there (the room's vote and Start in one). Back from a round by Something else, the
 * place just played says so.
 */
export function PracticePick(props: { view: RoomView; send: (message: ClientMsg) => void }) {
  useEffect(() => {
    if (!location.search.includes("flat=1")) void preloadArena().catch(() => undefined);
  }, []);
  usePlacesAhead(true, []);
  const last = props.view.you.vote;
  const pick = (arena: ArenaId) => {
    props.send({ t: "vote", arena });
    props.send({ t: "start" });
  };
  return (
    <div class="page-body practice-pick">
      <div class="pick-head">
        <h1 class="pick-title">{t("pickPractice")}</h1>
        <p class="hint">{t("pickPracticeHint")}</p>
      </div>
      <PlayPick view={props.view} send={props.send} />
      <div class="arena-options pick-options">
        {ARENAS.map((arena) => (
          <button type="button" key={arena} class="arena-option" onClick={() => pick(arena)}>
            <img class="arena-thumb" src={ARENA_THUMBS[arena]} alt="" width={480} height={270} decoding="async" />
            <span class="arena-text">
              <strong>{t(arena)}</strong>
              <small>{clauses(t(ARENA_SHORT[arena]))}</small>
            </span>
            {last === arena && <span class="pick-tag">{t("justPlayed")}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

const VOTERS_SHOWN = 5;

/**
 * The four places to vote for: a picture each, its name and one line on it, and on its corner the 团子 of
 * everyone who wants to go there.
 */
export function ArenaVote(props: { view: RoomView; onVote?: (arena: ArenaId) => void; big?: boolean }) {
  const { view } = props;
  return (
    <section class={`arena-vote${props.big ? " is-big" : ""}`} aria-label={t("pickArena")}>
      <h2 class="section-title">
        {t("pickArena")}
        {!ARENAS.some((arena) => view.arenaVotes[arena] > 0) && <small>{t("noVotes")}</small>}
      </h2>
      <div class="arena-options">
        {ARENAS.map((arena) => {
          const mine = view.you.vote === arena;
          const votes = view.arenaVotes[arena];
          const body = (
            <>
              <img class="arena-thumb" src={ARENA_THUMBS[arena]} alt="" width={480} height={270} decoding="async" />
              <span class="arena-text">
                <strong>{t(arena)}</strong>
                <small>{clauses(t(ARENA_SHORT[arena]))}</small>
              </span>
              <span class="arena-voters">
                {/* (a whole table's: the first few, and how many there are; laid out from the right) */}
                {votes > VOTERS_SHOWN && <b class="arena-voters-more tabular" aria-hidden="true">{votes}</b>}
                {view.arenaVoters[arena].slice(0, votes > VOTERS_SHOWN ? VOTERS_SHOWN - 1 : VOTERS_SHOWN).map((seat) => (
                  <Dango key={seat} seat={seat} mood="happy" />
                ))}
                {votes > 0 && <span class="sr-only">{t("votes", { n: votes })}</span>}
              </span>
            </>
          );
          return props.onVote ? (
            <button type="button" key={arena} class={`arena-option${mine ? " is-mine" : ""}`} aria-pressed={mine} onClick={() => props.onVote?.(arena)}>
              {body}
            </button>
          ) : (
            <div key={arena} class={`arena-option${votes ? " is-voted" : ""}`}>
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** How to play what's picked: 混战's three films, another way's own, or a film of each for 淘汰挑战赛. */
export function HowTo(props: { view: RoomView }) {
  const { play } = props.view.settings;
  if (play === "classic") return <Frames />;
  const modes: readonly Mode[] = play === "gauntlet" ? ["statues", "hot", "classic", "crown"] : [play];
  return (
    <ol class={`frames is-modes${modes.length > 1 ? "" : " is-one"}`}>
      {modes.map((mode) => (
        <li key={mode}>
          <ModeFilm mode={mode} />
          <p>
            {modes.length > 1 && <strong>{t(PLAY_NAME[mode])}</strong>}
            {t(MODE_HOW[mode])}
          </p>
        </li>
      ))}
    </ol>
  );
}

/**
 * What the whole-match switch means for the players here: four or more, a knockout down to one
 * (8 → 5 → 3 → 1); two or three, places in a row; more than eight, all four places, eight at a time in turns; off,
 * one place at a time.
 */
export function matchLine(view: RoomView): string {
  if (!view.settings.match) return t("matchOff");
  const here = view.players.filter((player) => player.online).length;
  if (here > FIELD) return t("matchTable", { n: ARENAS.length });
  if (here >= 4) return t("koOn", { path: knockoutPath(here).join(" → ") });
  return t("matchOn", { n: MATCH_PLACES });
}

export function penaltyLine(view: RoomView): string {
  if (!view.settings.penalties) return t("penaltyOff");
  const { play, custom } = view.settings;
  if (play !== "classic") return t(play === "gauntlet" ? (custom ? "penaltyOutCustom" : "penaltyOutOn") : custom ? "penaltyLastCustom" : "penaltyLastOn", { text: custom });
  return view.settings.custom ? t("penaltyOnCustom", { text: view.settings.custom }) : t("penaltyOn");
}

export function Lobby(props: { view: RoomView; table: string | null; send: (message: ClientMsg) => boolean | void; listen: Listen; onHomeGuide?: () => void }) {
  const { view, table, send } = props;
  const [inviting, setInviting] = useState(false);
  useEffect(() => {
    if (!location.search.includes("flat=1")) void preloadArena().catch(() => undefined);
  }, []);
  const online = view.players.filter((player) => player.online).length;
  const { play } = view.settings;
  // (混战 takes two people; in the other ways to play computers make up the number)
  const need = play === "classic" ? Math.max(0, MIN_PLAYERS - online) : 0;
  const own = view.players.find((player) => player.you);
  // (the phones are silent for the big screen, sound.ts: one that still waits for its first tap is the host's to go and tap)
  const silent = view.you.host && view.screens > 0 && view.speakers === 0;
  return (
    <>
      <div class="page-body lobby">
        <div class="lobby-who">
          <p class="lobby-code">
            <span>{t(table ? "table" : "room")}</span>
            <b class="code">{table ?? view.code}</b>
            <span class={`lobby-tv${silent ? " is-silent" : ""}`} role={silent ? "status" : undefined}>
              <Icon name={silent ? "sound" : "tv"} size={18} />
              {silent ? (
                t("tvSilent")
              ) : view.screens > 0 ? (
                t("screensOn", { n: view.screens })
              ) : table ? (
                t("tvAt", { host: location.host, table })
              ) : (
                <a class="link" href={screenUrl(view.code, table)} target="_blank" rel="noopener">
                  {t("tvOpen")}
                </a>
              )}
            </span>
          </p>
          <Seats view={view} send={send} onInvite={() => setInviting(true)} />
          <div class="lobby-settings">
            {view.you.host ? (
              <>
                {play === "classic" && <Switch label={t("matchSwitch")} hint={matchLine(view)} on={view.settings.match} onChange={(on) => send({ t: "match", on })} />}
                <Switch label={t("penaltySwitch")} hint={penaltyLine(view)} on={view.settings.penalties} onChange={(on) => send({ t: "penalties", on })} />
              </>
            ) : (
              <>
                {play === "classic" && <p class="panel-line">{matchLine(view)}</p>}
                <p class="panel-line">{penaltyLine(view)}</p>
              </>
            )}
          </div>
          {props.onHomeGuide && <HomeTip onShow={props.onHomeGuide} />}
        </div>
        <div class="lobby-where">
          <PlayPick view={view} send={view.you.host ? send : undefined} />
          <ArenaVote view={view} onVote={(arena) => send({ t: "vote", arena })} />
          <section class="lobby-rules" aria-label={t("rulesShort")}>
            <h2 class="section-title">{t("rulesShort")}</h2>
            <HowTo view={view} />
          </section>
        </div>
      </div>
      <div class={`dock${view.stage ? " has-warm" : ""}`}>
        {/* (a big screen is up: everyone's already in its crowd, their stick and their fist either side of Start) */}
        {view.stage && own && <WarmPad seat={own.seat} send={send} listen={props.listen} />}
        {/* (one short: the button does what's needed, it calls them) */}
        {view.you.host ? (
          <button type="button" class="btn btn-primary btn-lg btn-block" onClick={() => (need > 0 ? setInviting(true) : send({ t: "start" }))}>
            <Icon name={need > 0 ? "share" : "play"} />
            {need > 0 ? t("needMore", { n: need }) : t("start")}
          </button>
        ) : (
          <p class="dock-wait" role="status">
            {t("waitHost")}
          </p>
        )}
      </div>
      <InviteSheet open={inviting} onClose={() => setInviting(false)} code={view.code} table={table} />
    </>
  );
}
