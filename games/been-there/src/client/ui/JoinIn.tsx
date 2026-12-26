// Somebody who opened the room's link once the game was on: the teams in it with nobody on them, the computer's
// and any the people of are yet to come (a game moved here from one phone, or read back from a save), and one tap
// to play on for one, its money and cities theirs from there; with none left, a team of people to play along with.
import { useState } from "preact/hooks";
import { MAX_TEAM_SIZE, type RoomView } from "../../room/protocol";
import { money, t } from "../i18n";
import { prefs } from "../prefs";
import { send } from "../store";
import { moodOf } from "./Board";
import { FaceRing, wayTo } from "./Hud";
import { Btn, Sheet, teamLabel } from "./common";

/** Whether this page has been in the room's lobby: someone with no team in the game was there to choose to
 * watch, or to find it full, and isn't asked again (the button at the top still is). */
let lobby = false;
export const sawLobby = () => void (lobby = true);
export const cameLate = () => !lobby;

/** The teams a late arrival can play for, still in the game: those with nobody on them to take over (people's
 * first: somebody here may have been playing one), or, with none left, those that have room for another phone.
 * (The team of whoever moved the game here is theirs, however long they take.) */
export function openTeams(v: RoomView) {
  const inGame = v.teams.filter((x) => x.seat !== null && !x.held && !v.game!.s.ps[x.seat].out);
  const free = [...inGame.filter((x) => !x.bot && !x.members.length), ...inGame.filter((x) => x.bot)];
  return free.length ? free : inGame.filter((x) => x.members.length < MAX_TEAM_SIZE);
}

export function JoinIn({ v, onClose }: { v: RoomView; onClose: () => void }) {
  const [name, setName] = useState(prefs.name || v.you.name);
  const list = openTeams(v);
  const along = list.length > 0 && list[0].members.length > 0;
  const keep = () => {
    prefs.name = name.trim();
    send({ t: "name", name });
  };
  return (
    <Sheet title={t(along ? "joinAlong" : list.length ? "joinLate" : "joinNone")} onClose={onClose} half>
      <div class="join-in">
        <p class="muted">{t(along ? "joinAlongHint" : list.length ? "joinLateHint" : "joinNoneHint")}</p>
        {list.length > 0 && (
          <>
            <ul>
              {list.map((x) => {
                const worth = v.game!.worth[x.seat!];
                return (
                  <li key={x.id}>
                    <button type="button" onClick={() => send({ t: "team", op: along ? "join" : "take", team: x.id })}>
                      <FaceRing color={x.color} size={66} p={wayTo(v, worth)} mood={moodOf(v, x.seat!)} />
                      <b>{teamLabel(x)}</b>
                      <small class="num">{worth >= 0 ? money(worth) : t("computerTeam")}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
            <label class="field lobby-name">
              <span>{t("yourName")}</span>
              <input
                value={name}
                maxLength={16}
                autocomplete="nickname"
                enterkeyhint="done"
                onInput={(e) => setName((e.target as HTMLInputElement).value)}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                onBlur={keep}
              />
            </label>
          </>
        )}
        <Btn kind="ghost" wide onClick={onClose}>
          {t("justWatch")}
        </Btn>
      </div>
    </Sheet>
  );
}
