// The lobby's eight places: everyone who's in, each their 团子 in its own flavour with their name, and the
// empty ones still waiting. Your own is a button: a tap takes the next flavour nobody has. So is the first
// empty one: it calls whoever's missing (InviteSheet.tsx).
import { MAX_PLAYERS } from "../../engine";
import type { ClientMsg, RoomView } from "../../room/protocol";
import { t } from "../i18n";
import { Icon } from "./chrome";
import { Dango, flavourKey, seatStyle } from "./Dango";
import { DANGO_BODY } from "../dango";

export function Seats(props: { view: RoomView; send?: (message: ClientMsg) => void; onInvite?: () => void }) {
  const { view, send } = props;
  const empty = Math.max(0, MAX_PLAYERS - view.players.length);
  return (
    <ul class="seats" aria-label={t("players")}>
      {view.players.map((player) => {
        const inside = (
          <>
            {/* (keyed by the flavour: a new one drops in) */}
            <span class="seat-face" key={player.seat}>
              <Dango seat={player.seat} mood={player.online ? (player.you ? "happy" : "calm") : "asleep"} />
              {player.you && send && (
                <i class="seat-swap">
                  <Icon name="swap" size={14} />
                </i>
              )}
            </span>
            <span class="seat-name">{player.name}</span>
            <small class="seat-tag">{!player.online ? t("away") : [player.you ? t("you") : "", player.host ? t("host") : ""].filter(Boolean).join(" · ")}</small>
          </>
        );
        return (
          <li key={player.seat} class={`seat${player.online ? "" : " is-away"}${player.you ? " is-you" : ""}`} style={seatStyle(player.seat)}>
            {player.you && send ? (
              <button type="button" class="seat-own" aria-label={t("seatSwap", { flavour: t(flavourKey(player.seat)) })} onClick={() => send({ t: "seat" })}>
                {inside}
              </button>
            ) : (
              inside
            )}
          </li>
        );
      })}
      {Array.from({ length: empty }, (_, index) => {
        const place = (
          <svg class="dango" viewBox="0 0 58 58" aria-hidden="true">
            <path class="dango-empty" d={DANGO_BODY} />
            {index === 0 && props.onInvite && <path class="dango-plus" d="M29 21v20M19 31h20" />}
          </svg>
        );
        return index === 0 && props.onInvite ? (
          <li key="invite" class="seat is-empty is-invite">
            <button type="button" class="seat-call" onClick={props.onInvite}>
              {place}
              <span class="seat-name">{t("invite")}</span>
            </button>
          </li>
        ) : (
          <li key={`empty-${index}`} class="seat is-empty" aria-hidden="true">
            {place}
          </li>
        );
      })}
    </ul>
  );
}
