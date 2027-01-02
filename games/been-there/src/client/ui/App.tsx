import { useEffect, useState } from "preact/hooks";
import { installTextures } from "../art/texture";
import { BASE, backToTable, tableFrom } from "../base";
import { bootDone } from "../boot";
import { has, t } from "../i18n";
import { forgetRoom, inRoom } from "../lastRoom";
import type { RoomView } from "../../room/protocol";
import { setElsewhere } from "../sound";
import { toast, useApp } from "../store";
import { TABLE_LEAVE, followTable, followsTable } from "../table";
import { usePassport } from "./Album";
import { Bgm } from "./Bgm";
import { Btn } from "./common";
import { Game } from "./Game";
import { Lobby } from "./Lobby";
import { Screen } from "./Screen";

installTextures();

/** The big screen has been gone this long before the phones sound again: one opened again, or off its Wi-Fi for a moment, is back by then. */
const TV_GONE_MS = 8_000;

/** With a big screen in the room the sound is there, and this phone is silent (sound.ts). While nobody can hear that one either, the host is told. */
function useQuiet(v: RoomView | null) {
  const tvs = v && v.you.role === "player" ? v.members.filter((m) => m.role === "screen" && m.online) : [];
  const there = tvs.length > 0;
  const [, again] = useState(false);
  useEffect(() => {
    // (what is on the screen looks again: a city's song starts here once this phone is the one to play it)
    const set = (on: boolean) => {
      setElsewhere(on);
      again(on);
    };
    if (there) return set(true);
    const late = setTimeout(() => set(false), TV_GONE_MS);
    return () => clearTimeout(late);
  }, [there]);
  const silent = there && v!.you.id === v!.hostId && tvs.every((m) => m.deaf);
  useEffect(() => {
    if (silent) toast(t("tvSilent"), 9_000);
  }, [silent]);
}

export function App({ home, demo }: { home: () => void; demo?: boolean }) {
  const st = useApp();
  const v = st.view;
  useQuiet(v);
  usePassport(v);
  const screen = v ? `${v.you.role}:${v.phase}` : "";
  useEffect(() => window.scrollTo(0, 0), [screen]);
  // The page's first picture gives way to the first screen (or to what's wrong, or, after a while, to
  // the line that says it's still connecting).
  const here = !!v || !!st.fatal;
  useEffect(() => {
    if (here) return bootDone();
    const late = setTimeout(bootDone, 5000);
    return () => clearTimeout(late);
  }, [here]);
  // (closed by mistake, the game's start page leads back to it)
  const room = v && !demo && v.you.role === "player" ? v.code : null;
  const over = v?.phase === "over";
  useEffect(() => {
    if (room) return over ? forgetRoom() : inRoom(room, tableFrom(v));
  }, [room, over]);
  // The table the game was started from can end it: its host takes everyone back to the lobby there.
  // Whoever is still in here (a phone, the big screen) is told, and follows (`table.ts`).
  const table = followsTable(v);
  const big = v?.you.role === "screen";
  useEffect(() => {
    if (!table) return;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    const stop = followTable(table, () => {
      toast(t("tableEnded"), TABLE_LEAVE + 4000);
      leaving = setTimeout(() => backToTable(table, { screen: big }), TABLE_LEAVE);
    });
    return () => {
      stop();
      clearTimeout(leaving);
    };
  }, [table, big]);
  let body;
  if (st.fatal)
    body = (
      <main class="center-msg">
        <p class="error">{has(st.fatal) ? t(st.fatal) : st.fatal}</p>
        {/* (a link to a room that has closed: no way in, but the game's own start page is a tap away) */}
        {st.fatal === "noRoom" && !tableFrom(null) ? (
          <Btn kind="primary" onClick={() => location.assign(`${BASE}/demo`)}>
            {t("startOwn")}
          </Btn>
        ) : (
          <Btn kind="primary" onClick={home}>
            {t("title")}
          </Btn>
        )}
      </main>
    );
  else if (!v) body = <main class="center-msg">{st.status === "reconnecting" ? t("reconnecting") : t("connecting")}</main>;
  else if (v.you.role === "screen") body = <Screen v={v} />;
  else if (v.phase === "lobby") body = <Lobby v={v} demo={demo} />;
  else body = <Game v={v} />;
  return (
    <>
      {body}
      <Bgm v={st.fatal ? null : v} />
      <div class="toasts" aria-live="assertive">
        {st.toasts.map((x) => (
          <p key={x.id}>{x.text}</p>
        ))}
      </div>
    </>
  );
}
