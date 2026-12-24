// Before a game (a phone's, a laptop's): the table itself, a photograph of it, and one card with who's
// playing and a big Start. Nothing has to be filled in: a phone that opens a room's link is given a team
// of its own, the one-phone game is ready to start as it opens. What can be changed waits behind a tap:
// a traveler (its name, who it is, how a computer plays it), the rules, how the game goes.
import qrcode from "qrcode-generator";
import { useEffect, useRef, useState } from "preact/hooks";
import { MAX_TEAMS, MAX_TEAM_SIZE, TIMING, TRIVIA_PRIZE, TRIVIA_WRONG, type RoomView, type TeamView } from "../../room/protocol";
import { START_CASH, START_CASH_CHOICES, TARGETS, type CashChoice, type Mode, type StyleId } from "../../engine";
import { BASE, backToTable, file, joinUrl, onChangle, tableFrom } from "../base";
import { CHARACTERS } from "../art/characters";
import { colon, getLang, money, setLang, t, tx, type Key } from "../i18n";
import { prefs } from "../prefs";
import { send, update } from "../store";
import { FaceRing } from "./Hud";
import { HowTo } from "./HowTo";
import { HouseIcon, RobotIcon, ShareIcon } from "./icons";
import { WatchTv } from "./Settings";
import { Switch } from "./Switch";
import { warmTable } from "./warm3d";
import { count, countStart } from "../count";
import { Btn, GameTitle, Sheet, styleName, teamLabel } from "./common";

export function Qr({ text, size = 180 }: { text: string; size?: number }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return <div class="qr" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) }} />;
}

/** The code people join with: the changle.ca table's when the game came from one, else the room's. */
export function RoomCode({ code, table, demo }: { code: string; table: string | null; demo?: boolean }) {
  const [copied, setCopied] = useState(false);
  if (demo) return null;
  const url = joinUrl(code, table, "friend");
  const share = () => {
    const done = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    };
    // (the phone's own share sheet, where it has one; else the link is copied)
    if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) navigator.share({ title: t("title"), text: t("shareText"), url }).then(() => count("share", "net", "invite"), () => {});
    else
      void navigator.clipboard?.writeText(url).then(() => {
        done();
        count("share", "net", "invite");
      });
  };
  return (
    <div class="roomcode">
      <span class="muted">{table ? t("tableCode") : t("room")}</span>
      <b class={table ? "tablecode" : "num"}>{table ?? code}</b>
      <Btn kind="ghost" onClick={share}>
        <ShareIcon size={20} /> {copied ? t("copied") : t("invite")}
      </Btn>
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
  const full = v.teams.length >= MAX_TEAMS;
  const people = v.teams.filter((x) => !x.bot);
  const computers = v.teams.filter((x) => x.bot);
  // A phone that has just come in gets a team of its own: nobody has to find the button for it. (Once: a
  // player who leaves it, to watch or to join a friend's, isn't put back.)
  const seated = useRef(!!v.you.team);
  useEffect(() => {
    if (v.you.team) seated.current = true;
    else if (!seated.current && !demo && v.you.role === "player" && !full) {
      seated.current = true;
      send({ t: "team", op: "create" });
    }
  }, [v.you.team, full]);
  // (the 3D table is fetched while people get ready, so it's there when the game starts)
  useEffect(() => warmTable(), []);
  const team = v.teams.find((x) => x.id === picked);
  const changed = rulesNow(v);
  return (
    <main class={`lobby${demo ? " solo" : ""}`}>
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
        <LangButton />
      </header>
      <div class="lobby-card">
        <GameTitle />
        <p class="lobby-goal">{t(v.settings.mode === "target" ? "goalLine_target" : "goalLine_time", targets(v))}</p>
        {host && <LengthPick v={v} />}
        {/* (the host's phone is the one held out to scan; the others can still pass the link on) */}
        {!demo && (
          <div class={`lobby-invite${host ? "" : " slim"}`}>
            {host && <Qr text={joinUrl(v.code, table, "qr")} size={104} />}
            <div>
              {host && <p class="invite-say">{t("scanIn")}</p>}
              <RoomCode code={v.code} table={table} />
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
                  <b>{teamLabel(x)}</b>
                  <small class="muted">{x.bot ? t("computerTeam") : who || (demo ? t("onThisPhone") : t("isIn"))}</small>
                </button>
              </li>
            );
          })}
          {host && !demo && !full && (
            <li class="add">
              <button type="button" aria-label={t("addBot")} onClick={() => send({ t: "bot", op: "add" })}>
                <span class="add-face">
                  <RobotIcon size={24} />
                </span>
                <b>{t("addComputer")}</b>
              </button>
            </li>
          )}
          {!v.you.team && !demo && !full && (
            <li class="add">
              <button type="button" onClick={() => send({ t: "team", op: "create" })}>
                <span class="add-face">＋</span>
                <b>{t("newTeam")}</b>
              </button>
            </li>
          )}
        </ul>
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
          <div class={`lobby-go${ready ? " ready" : ""}`}>
            <Btn kind="primary" wide class="big" disabled={!ready} onClick={() => (demo && countStart(), send({ t: "start" }))}>
              {t("start")}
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
          {/* (the other way to play: a table, everyone on their own phone; the site's card opens one) */}
          {demo && (
            <button type="button" onClick={() => location.assign(onChangle() ? "/g/been-there" : `${BASE}/`)}>
              {t("ownPhones")}
            </button>
          )}
          {!demo && <LobbyWatch v={v} />}
        </nav>
        {!host && changed.length > 0 && <p class="muted center">{t("moreRulesNow", { list: changed.join(" · ") })}</p>}
      </div>
      {team && <TeamSheet v={v} team={team} demo={demo} onClose={() => setPicked(null)} />}
      {rules && <RulesSheet v={v} onClose={() => setRules(false)} />}
      {howTo && <HowTo onClose={() => setHowTo(false)} />}
    </main>
  );
}

/** How long it takes, chosen before anything else: a whole game, or a quarter of an hour. (The hour's
 * game, and what each of them means, are in the rules.) */
function LengthPick({ v }: { v: RoomView }) {
  const { mode } = v.settings;
  const whole: Mode = mode === 60 ? 60 : "target";
  return (
    <div class="lobby-length" role="radiogroup" aria-label={t("length")}>
      {([whole, 15] as Mode[]).map((m) => (
        <button key={m === 15 ? "quick" : "whole"} type="button" role="radio" aria-checked={mode === m} onClick={() => send({ t: "settings", mode: m })}>
          <b>{t(m === 15 ? "lengthQuick" : "lengthWhole")}</b>
          <small>{t(`lengthMins_${m}` as Key)}</small>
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
                  onClick={() => send({ t: "team", op: "look", color, team: mine ? undefined : team.id })}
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
  const set = (s: Partial<Record<"party" | "news" | "trivia" | "auctions" | "hideCash" | "world", boolean>>) => send({ t: "settings", ...s });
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

/** A game to the target: the targets with the host's starting cash (it moves them). */
function targets(v: RoomView) {
  const diff = START_CASH_CHOICES[v.settings.cash ?? "normal"] - START_CASH;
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
