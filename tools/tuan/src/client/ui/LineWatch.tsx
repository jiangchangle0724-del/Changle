// 到你了, on whichever page someone is on (排队等位, T85). They took a number at a shop and went on looking
// around: this looks at it every so often while a page of the tool is in sight, and the moment the desk
// calls it, says so over that page, with a sound, until it's opened or put away. On the number's own
// page (Line.tsx) it keeps still: that page says it itself. main.tsx brings it in only while this phone waits.
import { render } from "preact";
import type { LinePage } from "../../api";
import { BASE } from "../../base";
import { getNumber, numbersNow, rememberNumber } from "../api";
import { t } from "../i18n";
import { partsOf } from "../nav";
import { brandStyle, IconClose, IconNext, useLang } from "./common";
import { ringTurn, useSoundReady } from "./sound";

const LOOK_AGAIN = 15_000;
let timer: ReturnType<typeof setInterval> | null = null;
let looking = false;
let host: HTMLElement | null = null;

const onItsPage = (): boolean => partsOf(location.pathname)[0] === "q";

async function look(): Promise<void> {
  if (looking || document.hidden) return;
  const mine = numbersNow();
  if (!mine.length) return stop();
  if (onItsPage()) return;
  looking = true;
  for (const one of mine) {
    const got = await getNumber(one.code, one.tail).catch(() => null);
    if (!got) continue;
    rememberNumber(got);
    if (one.status === "waiting" && got.ticket.status === "called" && !onItsPage()) say(got);
  }
  looking = false;
}
function stop(): void {
  if (timer !== null) clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", look);
}
/** Started as a page opens while this phone waits somewhere; once is enough. */
export function watchLine(): void {
  if (timer !== null) return;
  timer = setInterval(look, LOOK_AGAIN);
  document.addEventListener("visibilitychange", look);
  void look();
}

function say(page: LinePage): void {
  hush();
  host = document.createElement("div");
  document.body.append(host);
  render(<Called page={page} />, host);
  ringTurn();
}
function hush(): void {
  if (!host) return;
  render(null, host);
  host.remove();
  host = null;
}

function Called({ page: { ticket, shop } }: { page: LinePage }) {
  useLang();
  useSoundReady();
  return (
    <div class="called" role="alert" style={brandStyle(shop.color)}>
      <a class="called-what" href={`${BASE}/q/${ticket.code}`} onClick={hush}>
        <strong class="called-no">{ticket.no}</strong>
        <span>
          <strong>{t("lineTurn")}</strong>
          <span>{shop.name}</span>
        </span>
        <IconNext size={18} />
      </a>
      <button type="button" class="called-off" aria-label={t("close")} onClick={hush}>
        <IconClose />
      </button>
    </div>
  );
}
