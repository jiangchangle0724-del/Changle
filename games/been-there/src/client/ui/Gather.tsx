// A game that has just come to a room waits there at first: moved from one phone (邀请好友 in the middle of it), or
// read back from a save. Over its table: the link for whoever isn't here yet, who's on which team so far, and,
// for the host, on with it. (A friend with no team yet picks one first: ui/JoinIn.tsx.)
import { useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { joinUrl, tableFrom } from "../base";
import { t } from "../i18n";
import { canShare, sendLink } from "../invite";
import { prefs } from "../prefs";
import { send } from "../store";
import { FaceRing, wayTo } from "./Hud";
import { Qr, RoomCode } from "./Lobby";
import { RobotIcon, ShareIcon } from "./icons";
import { Btn, Sheet, teamLabel } from "./common";

export function Gather({ v, onClose }: { v: RoomView; onClose: () => void }) {
  const g = v.game!;
  const { host } = v.you;
  const table = tableFrom(v);
  // (whoever hasn't said what they're called has the place for it here: the others see it over their team)
  const [ask] = useState(!prefs.name);
  const [name, setName] = useState(v.you.name);
  const teams = v.teams.filter((x) => x.seat !== null && !g.s.ps[x.seat].out);
  const status = (x: (typeof teams)[number]) => {
    if (x.members.includes(v.you.id)) return t("you");
    if (x.bot) return t("computerTeam");
    if (x.held) return t("notYet");
    return x.members.some((id) => v.members.find((m) => m.id === id)?.online) ? t("isIn") : t(x.members.length ? "away" : "waitFriend");
  };
  return (
    <Sheet title={t("gatherTitle")} onClose={onClose} half tall>
      <div class="gather">
        {/* (people who were on it already, and have yet to come back to it: each picks their own) */}
        <p class="muted">{t(teams.some((x) => !x.bot && !x.held && !x.members.length) ? "gatherOwn" : "gatherHint")}</p>
        <div class={`lobby-invite${host ? "" : " slim"}`}>
          {host && <Qr text={joinUrl(v.code, table, "qr")} size={104} />}
          <div>
            {host && <p class="invite-say">{t("scanIn")}</p>}
            <RoomCode code={v.code} table={table} />
            <Btn class={host ? "send" : "ghost"} onClick={() => void sendLink(joinUrl(v.code, table, "friend"))}>
              <ShareIcon size={20} /> {t(!host ? "inviteFriends" : canShare() ? "sendLink" : "copyLink")}
            </Btn>
          </div>
        </div>
        <ul>
          {teams.map((x) => (
            <li key={x.id} class={`${x.members.includes(v.you.id) ? "mine" : ""}${x.bot ? " bot" : ""}`}>
              <FaceRing color={x.color} size={52} p={wayTo(v, g.worth[x.seat!])} mood={x.bot ? "idle" : "happy"} />
              {x.bot && (
                <i class="rival-bot">
                  <RobotIcon size={13} />
                </i>
              )}
              <b>{teamLabel(x)}</b>
              <small>{status(x)}</small>
            </li>
          ))}
        </ul>
        {ask && v.you.team && (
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
                prefs.name = name.trim();
                send({ t: "name", name });
              }}
            />
          </label>
        )}
        {host ? (
          <div class="gather-go">
            <Btn kind="primary" wide class="big" onClick={() => send({ t: "pause", on: false })}>
              {t("keptGo")}
            </Btn>
          </div>
        ) : (
          <p class="lobby-wait">
            <i />
            {t("gatherWait")}
          </p>
        )}
      </div>
    </Sheet>
  );
}
