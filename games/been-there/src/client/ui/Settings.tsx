import { canDraw3d, setWorld3d, world3dWanted } from "./want3d";
import { useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { getAlone } from "../alone";
import { BUZZ, allowShake, buzz, canBuzz, canShake } from "../controls";
import { BASE, backToTable, joinUrl, onChangle, served, tableFrom } from "../base";
import { toggleFullscreen } from "../fullscreen";
import { getLang, setLang, t, type Key } from "../i18n";
import { sendLink } from "../invite";
import { MAP_SIZES, prefs } from "../prefs";
import { setMuted } from "../sound";
import { getState, send, update } from "../store";
import { setMapSize } from "./Board";
import { HowTo } from "./HowTo";
import { AgainIcon, FullIcon, HelpIcon, HouseIcon, PauseIcon, PlayIcon, ShareIcon, TvIcon } from "./icons";
import { InviteButton } from "./Lobby";
import { Switch } from "./Switch";
import { Btn, Sheet, teamLabel, useShakeState } from "./common";
import { Credits } from "./Credits";
import { FullscreenGuide, useFullscreen } from "./Fullscreen";

/**
 * 旁观（接电视）: this device becomes the room's big screen (the TV page: no team, no taps, the sound
 * on and the screen kept awake). From a team, it first says what that means for the team.
 */
export function WatchTv({ v, open, onOpen }: { v: RoomView; open: boolean; onOpen: () => void }) {
  const inTeam = v.you.seats.length > 0;
  // (inside the page rather than loading it again: the sound this device was allowed to play stays
  // allowed, so the big screen has sound from the start)
  const go = () => {
    history.pushState(null, "", `${BASE}/tv/${v.code}`);
    dispatchEvent(new PopStateEvent("popstate"));
  };
  return (
    <div class="watch-tv">
      <p>
        <b>{t("watchTv")}</b>
        <small>{t("watchTvHint")}</small>
      </p>
      {inTeam && open && <p class="muted">{t("watchTvLeave")}</p>}
      <Btn kind="quiet" onClick={inTeam && !open ? onOpen : go}>
        <TvIcon size={20} /> {t("watchTvGo")}
      </Btn>
    </div>
  );
}

/** Re-render everything after a language or preference change. */
export const refresh = () => update({});

export function LangToggle() {
  const lang = getLang();
  return (
    <div class="seg" role="group" aria-label={t("language")}>
      {(["zh", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => {
            setLang(l);
            prefs.lang = l;
            if (getState().view) send({ t: "lang", lang: l });
            refresh();
          }}
        >
          {l === "zh" ? "中文" : "English"}
        </button>
      ))}
    </div>
  );
}

/** 地图大小: small fits the whole board; medium and large draw it bigger and drag (ui/mapView.ts). */
function MapSizeSetting() {
  const size = prefs.mapSize;
  return (
    <div class="setting-row">
      <span>
        <b id="map-size-label">{t("mapSize")}</b>
        <small>{t("mapSizeHint")}</small>
      </span>
      <div class="seg" role="group" aria-labelledby="map-size-label">
        {MAP_SIZES.map((m) => (
          <button key={m} type="button" aria-pressed={size === m} onClick={() => setMapSize(m)}>
            {t(`map_${m}` as Key)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function toggleMute() {
  prefs.muted = !prefs.muted;
  setMuted(prefs.muted);
  refresh();
}

export function setReduced(on: boolean) {
  prefs.reduced = on;
  document.documentElement.dataset.reduced = on ? "1" : "";
  refresh();
}

export function SettingsSheet({ v, onClose }: { v: RoomView | null; onClose: () => void }) {
  const g = v?.game;
  const tvSound = !!v && v.you.role === "player" && v.members.some((m) => m.role === "screen" && m.online);
  const mySeat = v?.you.seats[0];
  const myTeam = v && mySeat !== undefined ? v.teams.find((x) => x.seat === mySeat) : undefined;
  const [credits, setCredits] = useState(false);
  const [guide, setGuide] = useState(false);
  const [watch, setWatch] = useState(false);
  const [how, setHow] = useState(false);
  const [invite, setInvite] = useState(false);
  const fs = useFullscreen();
  const shake = useShakeState();
  const table = v && !v.settings.hotseat ? tableFrom(v) : null;
  if (guide) return <FullscreenGuide onClose={() => setGuide(false)} />;
  if (how) return <HowTo onClose={() => setHow(false)} />;
  if (credits)
    return (
      <Sheet title={t("credits")} onClose={onClose}>
        <div class="sheet-back">
          <Btn kind="quiet" onClick={() => setCredits(false)}>
            ← {t("back")}
          </Btn>
        </div>
        <Credits />
      </Sheet>
    );
  const playing = g && !g.s.over;
  const alone = v?.settings.hotseat ? getAlone() : null;
  if (invite && v)
    return (
      <Sheet title={t("inviteFriends")} onClose={() => setInvite(false)} half tall>
        <div class="invite-new">
          <p>{t("inviteMove")}</p>
          {/* (a phone handed round, with more teams of people on it than its own) */}
          {v.you.seats.length > 1 && <p class="muted">{t("inviteOthers", { team: teamLabel(v.teams.find((x) => x.id === v.you.team)) })}</p>}
          <InviteButton v={v} big />
        </div>
      </Sheet>
    );
  return (
    <Sheet title={t("menu")} onClose={onClose}>
      <div class="settings">
        <div class="set-tiles">
          {/* (the game is kept: on this phone for one phone's, on the server for a room's) */}
          {!table && onChangle() && (
            <a class="set-tile" href="/" aria-label={t("toHall")}>
              <HouseIcon />
              {t("hall")}
            </a>
          )}
          {playing && v!.you.host && (
            <button type="button" class="set-tile" aria-pressed={g.paused} onClick={() => send({ t: "pause", on: !g.paused })}>
              {g.paused ? <PlayIcon /> : <PauseIcon />}
              {g.paused ? t("resume") : t("pause")}
            </button>
          )}
          {/* (a friend who comes in now takes over a computer team; one phone's game goes to a room first) */}
          {v && (alone ? served : !v.settings.hotseat) && (
            <button type="button" class="set-tile" onClick={() => (alone ? setInvite(true) : void sendLink(joinUrl(v.code, table, "friend")))}>
              <ShareIcon />
              {t("inviteFriends")}
            </button>
          )}
          {alone && (
            <button type="button" class="set-tile" onClick={() => (onClose(), alone.anew())}>
              <AgainIcon />
              {t("restart")}
            </button>
          )}
          <button type="button" class="set-tile" onClick={() => setHow(true)}>
            <HelpIcon />
            {t("howTo")}
          </button>
          {fs.offer === "toggle" && (
            <button type="button" class="set-tile" aria-pressed={fs.on} onClick={() => void toggleFullscreen()}>
              <FullIcon />
              {t("fullscreen")}
            </button>
          )}
          {fs.offer === "iphone" && (
            <button type="button" class="set-tile" onClick={() => setGuide(true)}>
              <FullIcon />
              {t("fullscreenHow")}
            </button>
          )}
          {v && !v.settings.hotseat && (
            <button type="button" class="set-tile" aria-pressed={watch} onClick={() => setWatch(!watch)}>
              <TvIcon />
              {t("tvShort")}
            </button>
          )}
        </div>
        {watch && v && <WatchTv v={v} open onOpen={() => {}} />}
        <section class="set-group">
          {tvSound ? (
            // (this phone's own switches do nothing meanwhile: sound.ts, setElsewhere)
            <p class="set-tvsound">
              <TvIcon />
              {t("soundOnTv")}
            </p>
          ) : (
            <>
              <Switch on={!prefs.muted} onChange={toggleMute} label={t("sound")} hint={matchMedia("(pointer: fine)").matches ? t("muteHint") : undefined} />
              <Switch
                on={prefs.music && !prefs.muted}
                disabled={prefs.muted}
                onChange={(on) => {
                  prefs.music = on;
                  refresh();
                }}
                label={t("musicSetting")}
              />
            </>
          )}
          {canBuzz && (
            <Switch
              on={prefs.haptics}
              onChange={(on) => {
                prefs.haptics = on;
                buzz(BUZZ.tap);
                refresh();
              }}
              label={t("vibration")}
              hint={t("vibrationHint")}
            />
          )}
        </section>
        <section class="set-group">
          <h3>{t("setPlay")}</h3>
          <Switch
            on={prefs.autoEnd}
            onChange={(on) => {
              prefs.autoEnd = on;
              refresh();
            }}
            label={t("autoEnd")}
            hint={t("autoEndHint")}
          />
          {canShake && (
            <Switch
              on={prefs.shake}
              onChange={(on) => {
                prefs.shake = on;
                // On an iPhone the yes to motion has to come from this tap.
                if (on) void allowShake().then(refresh);
                refresh();
              }}
              label={t("shakeSetting")}
              hint={shake === "ask" ? t("shakeAsk") : shake === "no" ? t("shakeFix") : undefined}
            />
          )}
          {(shake === "ask" || shake === "no") && (
            // (straight from the tap, so an iPhone puts up its question)
            <Btn kind="ghost" onClick={() => void allowShake().then(refresh)}>
              {shake === "ask" ? t("shakeAllow") : t("shakeAgain")}
            </Btn>
          )}
          {playing && myTeam && !v!.settings.hotseat && <Switch on={myTeam.autoplay} onChange={(on) => send({ t: "autoplay", on })} label={t("autoplay")} />}
        </section>
        <section class="set-group">
          <h3>{t("setLook")}</h3>
          <MapSizeSetting />
          <Switch
            on={prefs.ride && !prefs.reduced}
            disabled={prefs.reduced}
            onChange={(on) => {
              prefs.ride = on;
              refresh();
            }}
            label={t("rideSetting")}
            hint={t("rideHint")}
          />
          {canDraw3d() && (
            <Switch
              on={world3dWanted()}
              disabled={prefs.reduced}
              onChange={(on) => {
                setWorld3d(on);
                refresh();
              }}
              label={t("world3dSetting")}
              hint={t("world3dHint")}
            />
          )}
          <Switch on={prefs.reduced} onChange={setReduced} label={t("reduceMotion")} />
          <div class="setting-row">
            <b>{t("language")}</b>
            <LangToggle />
          </div>
        </section>
        {getState().saved && <p class="saved">{t("savedAs", { code: getState().saved! })}</p>}
        <nav class="set-foot">
          {playing && v!.you.host && !v!.settings.hotseat && (
            <button type="button" onClick={() => send({ t: "save" })}>
              {t("save")}
            </button>
          )}
          <button
            type="button"
            aria-pressed={prefs.speed}
            onClick={() => {
              prefs.speed = !prefs.speed;
              refresh();
            }}
          >
            {t("speedTest")}
            {prefs.speed ? " ✓" : ""}
          </button>
          <button type="button" onClick={() => setCredits(true)}>
            {t("credits")}
          </button>
          {table && (
            <button type="button" onClick={() => backToTable(table, { over: g?.s.over ? v?.code : undefined })}>
              {t("backToTable")}
            </button>
          )}
        </nav>
      </div>
    </Sheet>
  );
}
