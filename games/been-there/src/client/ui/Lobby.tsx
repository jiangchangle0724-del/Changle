// Before a game (a phone's, a laptop's): the table itself, a photograph of it, and one card with how long to
// play, who's playing and a big Start; beside it, or first of all in a room with nobody else in it yet, the
// link for friends who are somewhere else. Nothing has to be filled in: a phone that opens a room's link is
// given a team of its own (a computer team's place, once the table is as big as it was set up for), the
// one-phone game is ready to start as it opens, and has the last one there to carry on if it wasn't finished.
// What can be changed waits behind a tap: a traveler (its name, who it is, how a computer plays it), the
// rules, how the game goes.
import qrcode from "qrcode-generator";
import { useEffect, useRef, useState } from "preact/hooks";
import { MAX_TEAMS, MAX_TEAM_SIZE, TIMING, TRIVIA_PRIZE, TRIVIA_WRONG, type RoomView, type TeamView } from "../../room/protocol";
import { targetMore } from "../../room/setup";
import { START_CASH, START_CASH_CHOICES, TARGETS, type CashChoice, type Mode, type StyleId } from "../../engine";
import { getAlone, type Kept } from "../alone";
import { backToTable, file, joinUrl, onChangle, served, tableFrom } from "../base";
import { CHARACTERS } from "../art/characters";
import { colon, getLang, money, setLang, t, tx, type Key } from "../i18n";
import { canShare, inviteFrom, sendLink } from "../invite";
import { lastRoom, type LastRoom } from "../lastRoom";
import { prefs } from "../prefs";
import { send, update } from "../store";
import { AlbumButton, TeamDice } from "./Album";
import { FaceRing } from "./Hud";
import { HowTo } from "./HowTo";
import { sawLobby } from "./JoinIn";
import { MidnightCall, MidnightNext } from "./Midnight";
import { HouseIcon, RobotIcon, ShareIcon, TeamIcon } from "./icons";
import { WatchTv } from "./Settings";
import { Switch } from "./Switch";
import { warmTable } from "./warm3d";
import { countStart } from "../count";
import { Btn, GameTitle, Sheet, styleName, teamLabel } from "./common";

export function Qr({ text, size = 180 }: { text: string; size?: number }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return <div class="qr" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) }} />;
}

/** The room's number, or the changle.ca table's when the game came from one: to say out loud, or check. */
export function RoomCode({ code, table }: { code: string; table: string | null }) {
  return (
    <div class="roomcode">
      <span class="muted">{table ? t("tableCode") : t("room")}</span>
      <b class={table ? "tablecode" : "num"}>{table ?? code}</b>
    </div>
  );
}

const STYLES: StyleId[] = ["balanced", "tycoon", "saver", "jetsetter", "gambler"];

export function Lobby({ v, demo }: { v: RoomView; demo?: boolean }) {
  const me = v.members.find((m) => m.id === v.you.id);
  const [name, setName] = useState(me?.name ?? prefs.name);
  const [picked, setPicked] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const host = v.you.host;
  const ready = v.teams.filter((x) => x.bot || demo || x.members.length > 0).length >= 2;
  const unassigned = v.members.filter((m) => !m.team && m.role === "player");
  const table = demo ? null : tableFrom(v);
  const people = v.teams.filter((x) => !x.bot);
  const computers = v.teams.filter((x) => x.bot);
  const full = v.teams.length >= MAX_TEAMS;
  // (a computer team makes way for a person; with six teams of people, one more goes in with one of them)
  const ownTeam = !full || computers.length > 0;
  const noPlace = !ownTeam && !people.some((x) => x.members.length < MAX_TEAM_SIZE);
  // Seats kept for friends: a room opened for more teams than are in it.
  const waiting = demo ? 0 : Math.max(0, (v.places ?? 0) - v.teams.length);
  const link = () => void sendLink(joinUrl(v.code, table, "friend"));
  const kept = demo ? (getAlone()?.kept() ?? null) : null;
  const [room, setRoom] = useState<LastRoom | null>(null);
  useEffect(() => {
    if (demo && served) void lastRoom().then(setRoom);
  }, []);
  // A phone that has just come in gets a team of its own: nobody has to find the button for it. (Once: a
  // player who leaves it, to watch or to join a friend's, isn't put back.)
  const seated = useRef(!!v.you.team);
  useEffect(() => {
    if (v.you.team) seated.current = true;
    else if (!seated.current && !demo && v.you.role === "player" && !noPlace) {
      seated.current = true;
      send({ t: "team", op: "create", color: prefs.look ?? undefined });
    }
  }, [v.you.team, noPlace]);
  // (the 3D table is fetched while people get ready, so it's there when the game starts)
  useEffect(() => warmTable(), []);
  useEffect(sawLobby, []);
  const team = v.teams.find((x) => x.id === picked);
  const changed = rulesNow(v);
  return (
    <main class={`lobby${demo ? " solo" : ""}${kept || room ? " has-back" : ""}${kept && room ? " has-both" : ""}${host && !demo ? " hosting" : ""}`}>
      <div class="lobby-pic" aria-hidden="true" style={{ "--tall": `url(${file("3d/table-tall.webp")})`, "--wide": `url(${file("3d/table-wide.webp")})` }} />
      <header class="lobby-top">
        {table ? (
          <Btn kind="ghost" class="back-table" onClick={() => backToTable(table)}>
            ‹ {t("backToTable")}
          </Btn>
        ) : onChangle() ? (
          // (Steve, 2026-12-22: the same house and word as every game and tool; site/src/ui/HallButton.tsx)
          <a class="btn ghost hall" href="/" aria-label={t("toHall")}>
            <HouseIcon size={20} />
            {t("hall")}
          </a>
        ) : (
          <span />
        )}
        <span class="lobby-right">
          <AlbumButton />
          <LangButton />
        </span>
      </header>
      <div class="lobby-card">
        <MidnightNext />
        <GameTitle />
        <p class="lobby-goal">{t(v.settings.mode === "target" ? "goalLine_target" : "goalLine_time", targets(v))}</p>
        {(kept || room) && (
          <div class="lobby-backs">
            {room && <OpenRoom room={room} />}
            {kept && <KeptGame kept={kept} />}
          </div>
        )}
        {host && <LengthPick v={v} />}
        {/* (the host's phone is the one held out to scan; the others can still pass the link on) */}
        {!demo && (
          <div class={`lobby-invite${host ? "" : " slim"}`}>
            {host && <Qr text={joinUrl(v.code, table, "qr")} size={104} />}
            <div>
              {host && <p class="invite-say">{t("scanIn")}</p>}
              <RoomCode code={v.code} table={table} />
              <Btn class={host ? "send" : "ghost"} onClick={link}>
                <ShareIcon size={20} /> {t(!host ? "inviteFriends" : canShare() ? "sendLink" : "copyLink")}
              </Btn>
            </div>
          </div>
        )}
        <ul class={`teams${v.teams.length > 5 ? " six" : ""}`}>
          {v.teams.map((x) => {
            const mine = v.you.team === x.id;
            // (who's on it: you, and anyone the team's name doesn't already say; who's away)
            const who = x.members
              .map((id) => v.members.find((m) => m.id === id))
              .flatMap((m) => (!m ? [] : m.id === v.you.id ? [t("you")] : !m.online ? [`${m.name} · ${t("away")}`] : x.members.length > 1 || m.name !== x.name ? [m.name] : []))
              .join("、");
            return (
              <li key={x.id} class={`${mine ? "mine" : ""}${x.bot ? " bot" : ""}`}>
                <button type="button" onClick={() => setPicked(x.id)} title={teamLabel(x)}>
                  <FaceRing color={x.color} size={58} p={null} mood="happy" />
                  {x.bot && (
                    <i class="rival-bot" title={t("computerTeam")}>
                      <RobotIcon size={14} />
                    </i>
                  )}
                  <TeamDice team={x} />
                  <b>{teamLabel(x)}</b>
                  <small class="muted">{x.bot ? t("computerTeam") : who || (demo ? t("onThisPhone") : t("isIn"))}</small>
                </button>
              </li>
            );
          })}
          {Array.from({ length: waiting }, (_, i) => (
            <li key={`for${i}`} class="add">
              <button type="button" aria-label={t("inviteFriends")} onClick={link}>
                <span class="add-face">＋</span>
                <b>{t("waitFriend")}</b>
              </button>
            </li>
          ))}
          {host && !demo && v.teams.length + waiting < MAX_TEAMS && (
            <li class="add">
              <button type="button" aria-label={t("addBot")} onClick={() => send({ t: "bot", op: "add" })}>
                <span class="add-face">
                  <RobotIcon size={24} />
                </span>
                <b>{t("addComputer")}</b>
              </button>
            </li>
          )}
          {!v.you.team && !demo && ownTeam && (
            <li class="add">
              <button type="button" onClick={() => send({ t: "team", op: "create", color: prefs.look ?? undefined })}>
                <span class="add-face">＋</span>
                <b>{t("newTeam")}</b>
              </button>
            </li>
          )}
        </ul>
        {host && !demo && v.places !== null && !waiting && computers.length > 0 && <p class="lobby-note">{t("giveWay")}</p>}
        {demo && (
          <div class="steppers">
            <Count
              label={t("countPeople")}
              n={people.length}
              less={people.length > 1 ? () => send({ t: "team", op: "drop", team: people[people.length - 1].id }) : undefined}
              more={!full ? () => send({ t: "team", op: "create" }) : undefined}
              lessLabel={t("dropPerson")}
              moreLabel={t("demoAdd")}
            />
            <Count
              label={t("countComputers")}
              n={computers.length}
              less={v.teams.length > 2 && computers.length ? () => send({ t: "bot", op: "remove", team: computers[computers.length - 1].id }) : undefined}
              more={!full ? () => send({ t: "bot", op: "add" }) : undefined}
              lessLabel={t("dropBot")}
              moreLabel={t("addBot")}
            />
          </div>
        )}
        {!demo && (
          <label class="field lobby-name">
            <span>{t("yourName")}</span>
            <input
              value={name}
              maxLength={16}
              autocomplete="nickname"
              enterkeyhint="done"
              onInput={(e) => setName((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              onBlur={() => {
                prefs.name = name;
                send({ t: "name", name });
              }}
            />
          </label>
        )}
        {unassigned.length > 0 && !demo && (
          <p class="muted lobby-watching">
            {t("spectators")}
            {colon()}
            {unassigned.map((m) => m.name).join("、")}
          </p>
        )}
        {host ? (
          <div class={`lobby-go${ready ? " ready" : ""}${demo && served ? " with-friends" : ""}`}>
            {demo && served && <InviteButton v={v} />}
            <Btn kind="primary" wide class="big" disabled={!ready} onClick={() => (table || countStart(demo ? "one" : v.members.some((m) => m.role === "screen" && m.online) ? "tv" : "net"), send({ t: "start" }))}>
              {t(kept ? "startNew" : "start")}
            </Btn>
            {!ready && <p class="hint center">{t("needTwo")}</p>}
          </div>
        ) : (
          <p class="lobby-wait">
            <i />
            {t("waitHost")}
          </p>
        )}
        <nav class="lobby-more">
          <button type="button" onClick={() => setHowTo(true)}>
            {t("howTo")}
          </button>
          {host && (
            <button type="button" onClick={() => setRules(true)}>
              {t("gameRules")}
              {changed.length > 0 && <i class="dot" />}
            </button>
          )}
          {!demo && <LobbyWatch v={v} />}
        </nav>
        {!host && changed.length > 0 && <p class="muted center">{t("moreRulesNow", { list: changed.join(" · ") })}</p>}
      </div>
      {team && <TeamSheet v={v} team={team} demo={demo} onClose={() => setPicked(null)} />}
      {rules && <RulesSheet v={v} onClose={() => setRules(false)} />}
      {howTo && <HowTo onClose={() => setHowTo(false)} />}
      <MidnightCall v={v} />
    </main>
  );
}

/** The game left unfinished on this phone: whose it is, how far it got, and on with it. */
function KeptGame({ kept }: { kept: Kept }) {
  const amount = money(kept.worth);
  return (
    <button type="button" class="lobby-kept" onClick={() => getAlone()!.resume()}>
      <FaceRing color={kept.color} size={46} p={kept.goal ? Math.min(1, kept.worth / kept.goal) : null} mood="happy" />
      <span class="lobby-kept-say">
        <b>{t("keptTitle")}</b>
        <small>{kept.goal ? t("keptGoal", { amount, goal: money(kept.goal) }) : t("keptLeft", { amount, mins: Math.max(1, Math.ceil((kept.left ?? 0) / 60_000)) })}</small>
      </span>
      <span class="lobby-kept-go">{t("keptGo")}</span>
    </button>
  );
}

/** The room of friends this phone was last in, still open: the way back to it. */
function OpenRoom({ room }: { room: LastRoom }) {
  return (
    <button type="button" class="lobby-kept room" onClick={() => location.assign(room.href)}>
      <span class="lobby-kept-pic">
        <TeamIcon size={24} />
      </span>
      <span class="lobby-kept-say">
        <b>{t("roomOpen", { code: room.code })}</b>
        <small>{t(room.playing ? "roomPlays" : "roomWaits")}</small>
      </span>
      <span class="lobby-kept-go">{t("roomGo")}</span>
    </button>
  );
}

/** 邀请好友 beside Start on the one-phone game's page: a room set up as this one is, and its link to send. */
export function InviteButton({ v, big }: { v: RoomView; big?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      kind={big ? "primary" : undefined}
      class={big ? "" : "invite"}
      wide={big}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        // (it leaves for the room; still here, it didn't open: again, then)
        void inviteFrom(v).then((ok) => !ok && setBusy(false));
      }}
    >
      <ShareIcon size={20} /> {t(big ? "inviteGo" : "inviteFriends")}
    </Btn>
  );
}

/** How long it takes, chosen before anything else. (What each of them means is in the rules.) */
function LengthPick({ v }: { v: RoomView }) {
  const { mode } = v.settings;
  return (
    <div class="lobby-length" role="radiogroup" aria-label={t("length")}>
      {([15, "target", 60] as Mode[]).map((m) => (
        <button key={String(m)} type="button" role="radio" aria-checked={mode === m} onClick={() => send({ t: "settings", mode: m })}>
          {t(`lengthMins_${m}` as Key)}
        </button>
      ))}
    </div>
  );
}

/** 中文 or English, for a visitor who can't read what the page opened in. */
function LangButton() {
  const other = getLang() === "zh" ? "en" : "zh";
  return (
    <Btn
      kind="ghost"
      class="lang-btn"
      onClick={() => {
        prefs.lang = other;
        setLang(other);
        send({ t: "lang", lang: other });
        update({});
      }}
    >
      {other === "en" ? "English" : "中文"}
    </Btn>
  );
}

/** How many of something, with a button either side. */
function Count({ label, n, less, more, lessLabel, moreLabel }: { label: string; n: number; less?: () => void; more?: () => void; lessLabel: string; moreLabel: string }) {
  return (
    <div class="stepper">
      <span>{label}</span>
      <button type="button" aria-label={lessLabel} disabled={!less} onClick={less}>
        −
      </button>
      <b class="num">{n}</b>
      <button type="button" aria-label={moreLabel} disabled={!more} onClick={more}>
        ＋
      </button>
    </div>
  );
}

/** A traveler tapped in the lobby: who it is, its name, how a computer plays it; joining it, leaving it. */
function TeamSheet({ v, team, demo, onClose }: { v: RoomView; team: TeamView; demo?: boolean; onClose: () => void }) {
  const mine = v.you.team === team.id;
  const host = v.you.host;
  const mayChange = mine || host;
  return (
    <Sheet title={teamLabel(team)} onClose={onClose} half>
      <div class="team-sheet">
        {mayChange && (
          <div class="looks" role="group" aria-label={t("pickLook")}>
            {CHARACTERS.map((c, color) => {
              const has = v.teams.find((x) => x.color === color && x.id !== team.id);
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={team.color === color}
                  disabled={!!has && !has.bot && !host}
                  onClick={() => {
                    if (mine) prefs.look = color;
                    send({ t: "team", op: "look", color, team: mine ? undefined : team.id });
                  }}
                >
                  <FaceRing color={color} size={58} p={null} mood={team.color === color ? "happy" : "idle"} />
                  <small>{tx(c.name)}</small>
                </button>
              );
            })}
          </div>
        )}
        {!team.bot && mayChange && <TeamName key={team.id} team={team} />}
        {team.bot && host && (
          <fieldset class="modes styles">
            <legend>{t("botStyle")}</legend>
            {STYLES.map((st) => (
              <button key={st} type="button" class="pill" aria-pressed={team.bot === st} onClick={() => send({ t: "bot", op: "style", team: team.id, style: st })}>
                {styleName(st)}
              </button>
            ))}
          </fieldset>
        )}
        <div class="choices">
          {!team.bot && !mine && !demo && team.members.length < MAX_TEAM_SIZE && (
            <Btn
              kind="primary"
              onClick={() => {
                send({ t: "team", op: "join", team: team.id });
                onClose();
              }}
            >
              {t("joinThis")}
            </Btn>
          )}
          {mine && !demo && (
            <Btn
              kind="quiet"
              onClick={() => {
                send({ t: "team", op: "leave" });
                onClose();
              }}
            >
              {t("leaveTeam")}
            </Btn>
          )}
          {team.bot && host && v.teams.length > (demo ? 2 : 1) && (
            <Btn
              kind="danger"
              onClick={() => {
                send({ t: "bot", op: "remove", team: team.id });
                onClose();
              }}
            >
              {t("removeBot")}
            </Btn>
          )}
          {demo && !team.bot && !mine && (
            <Btn
              kind="danger"
              onClick={() => {
                send({ t: "team", op: "drop", team: team.id });
                onClose();
              }}
            >
              {t("removeBot")}
            </Btn>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/** The game's rules the host can change: how it ends, forfeits, news, the quiz, and the more rules. */
function RulesSheet({ v, onClose }: { v: RoomView; onClose: () => void }) {
  const st = v.settings;
  const set = (s: Partial<Record<"party" | "news" | "trivia" | "auctions" | "hideCash" | "world" | "pot" | "bags" | "drops", boolean>>) => send({ t: "settings", ...s });
  return (
    <Sheet title={t("gameRules")} onClose={onClose}>
      <div class="rules-sheet">
        <fieldset class="modes ends">
          <legend>{t("length")}</legend>
          {(["target", 15, 60] as Mode[]).map((m) => (
            <label key={String(m)} class="radio card">
              <input type="radio" name="mode" checked={st.mode === m} onChange={() => send({ t: "settings", mode: m })} />
              <span>
                <b>{t(`mode_${m}` as Key)}</b>
                <small>{t(`modeHint_${m}` as Key, targets(v))}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <Switch on={st.party} onChange={(party) => set({ party })} label={t("party")} hint={t("partyHint")} />
        <Switch on={!!st.news} onChange={(news) => set({ news })} label={t("news")} hint={t("newsHint")} />
        <Switch
          on={st.trivia !== false}
          onChange={(trivia) => set({ trivia })}
          label={t("triviaSwitch")}
          hint={t("triviaSwitchHint", { mins: TIMING.triviaEvery / 60_000, amount: money(TRIVIA_PRIZE), fine: money(TRIVIA_WRONG) })}
        />
        <Switch on={st.bags !== false} onChange={(bags) => set({ bags })} label={t("bagsSwitch")} hint={t("bagsSwitchHint")} />
        <Switch on={st.drops !== false} onChange={(drops) => set({ drops })} label={t("dropsSwitch")} hint={t("dropsSwitchHint")} />
        <Switch on={st.pot !== false} onChange={(pot) => set({ pot })} label={t("potSwitch")} hint={t("potSwitchHint")} />
        <Switch on={st.world !== false} onChange={(world) => set({ world })} label={t("worldSwitch")} hint={t("worldSwitchHint")} />
        <Switch on={st.auctions !== false} onChange={(auctions) => set({ auctions })} label={t("auctionsSwitch")} hint={t("auctionsSwitchHint")} />
        <Switch on={!!st.hideCash} onChange={(hideCash) => set({ hideCash })} label={t("hideCashSwitch")} hint={t("hideCashSwitchHint")} />
        <fieldset class="modes cash">
          <legend>{t("startCash")}</legend>
          <div class="cash-row">
            {(["low", "normal", "high"] as CashChoice[]).map((c) => (
              <label key={c} class="radio card">
                <input type="radio" name="cash" checked={(st.cash ?? "normal") === c} onChange={() => send({ t: "settings", cash: c })} />
                <span>
                  <b class="num">{money(START_CASH_CHOICES[c])}</b>
                  <small>{t(`cash_${c}` as Key)}</small>
                </span>
              </label>
            ))}
          </div>
          {st.mode === "target" && <p class="hint">{t("cashTargetMoves")}</p>}
        </fieldset>
      </div>
    </Sheet>
  );
}

/** A game to the target: the targets with the host's starting cash, the lounge's pot and the drops (they move them). */
function targets(v: RoomView) {
  const diff = START_CASH_CHOICES[v.settings.cash ?? "normal"] - START_CASH + targetMore(v.settings);
  return { amount: money((v.teams.length === 2 ? TARGETS.two : TARGETS.more) + diff), two: money(TARGETS.two + diff) };
}

/** The rules the host has changed from the step-3 game's, in a few words. */
function rulesNow(v: RoomView): string[] {
  const st = v.settings;
  const cash = st.cash ?? "normal";
  return [
    ...(cash !== "normal" ? [`${t("startCash")} ${money(START_CASH_CHOICES[cash])}`] : []),
    ...(st.auctions === false ? [t("rule_noAuctions")] : []),
    ...(st.hideCash ? [t("rule_hideCash")] : []),
    ...(st.bags === false ? [t("rule_noBags")] : []),
    ...(st.pot === false ? [t("rule_noPot")] : []),
    ...(st.drops === false ? [t("rule_noDrops")] : []),
    ...(st.world === false ? [t("rule_noWorld")] : []),
  ];
}

/** 接电视 in the lobby: this device can become the room's big screen instead of playing. */
function LobbyWatch({ v }: { v: RoomView }) {
  const [asked, setAsked] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsked(true)}>
        {t("tvShort")}
      </button>
      {asked && (
        <Sheet title={t("watchTv")} onClose={() => setAsked(false)}>
          <WatchTv v={v} open={open} onOpen={() => setOpen(true)} />
        </Sheet>
      )}
    </>
  );
}

function TeamName({ team }: { team: TeamView }) {
  const [name, setName] = useState(team.name);
  return (
    <label class="field">
      <span>{t("renameTeam")}</span>
      <input
        class="teamname"
        value={name}
        maxLength={16}
        enterkeyhint="done"
        onInput={(e) => setName((e.target as HTMLInputElement).value)}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        onBlur={() => name !== team.name && send({ t: "team", op: "rename", name, team: team.id })}
      />
    </label>
  );
}
