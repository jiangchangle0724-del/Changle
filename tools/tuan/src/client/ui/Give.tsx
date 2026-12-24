// 帮人开店 (T122), the site's owner's side: starting one for somebody, and those still to be taken (站长, SiteTab.tsx); the card
// over a shop that waits (今天, Today.tsx), with the ways to get it ready and the way to send it; and the sheet that sends
// it: what to say, its link, a code to scan. Comes when it's wanted: nobody but the site's owner has any of it.
import { useEffect, useState } from "preact/hooks";
import type { MyHome, MyShop } from "../../api";
import { BASE } from "../../base";
import { giveLink, type Give } from "../../engine/give";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { ApiFail, copyText } from "../api";
import { makeGive, renewGive } from "../api-give";
import "../i18n-give";
import { dayText, t, whenText, type Key } from "../i18n";
import { go } from "../nav";
import { IconCheck, IconCopy, IconNext, KindIcon, kindWord, Sheet } from "./common";
import { Face } from "./Desk";
import { IconEye, IconLink, IconPalette } from "./icons-my";
import { SellWays } from "./Lists";
import { Step } from "./Step";
import { QrCode } from "./Ticket";

/** Whether its link has been opened, and when; or that it needs a new one. */
const seenWords = (give: Give, now: number): string => (give.until <= now ? t("giveOver") : give.seenAt === null ? t("giveUnseen") : t("giveSeen", { when: whenText(give.seenAt) }));

/** 站长: start one, and those nobody has taken yet. */
export function GivePanel({ home }: { home: MyHome }) {
  const [starting, setStarting] = useState(false);
  const waiting = home.shops.flatMap((shop) => (shop.give ? [{ shop, give: shop.give }] : []));
  return (
    <section class="panel" aria-labelledby="give-start">
      <h2 class="panel-title" id="give-start">
        {t("giveTitle")}
      </h2>
      <p class="hint">{t("giveLine")}</p>
      {waiting.length > 0 && (
        <ul class="wb-shops">
          {waiting.map(({ shop, give }) => (
            <li key={shop.slug}>
              <a class="wb-pick" href={`${BASE}/my?shop=${shop.slug}`}>
                <Face shop={shop} />
                <span class="wb-pick-words">
                  <strong>{shop.name}</strong>
                  <span class="hint">{seenWords(give, home.now)}</span>
                </span>
                <IconNext size={16} />
              </a>
            </li>
          ))}
        </ul>
      )}
      <button type="button" class="btn btn-primary btn-block" onClick={() => setStarting(true)}>
        {t("giveGo")}
      </button>
      {starting && <StartSheet onClose={() => setStarting(false)} />}
    </section>
  );
}

/** What it's called and what it sells: enough to begin. */
function StartSheet({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ShopKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  async function make() {
    if (!name.trim()) return setWrong("editErrName");
    if (!kind) return;
    setBusy(true);
    setWrong(null);
    try {
      const { id } = await makeGive({ name: name.trim(), kind });
      go(`${BASE}/my?shop=${id}`);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setWrong(why === "network" ? "netDown" : why === "limit" ? "giveMany" : why === "name" ? "editErrName" : "failed");
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={t("giveTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy || !name.trim() || !kind} onClick={() => void make()}>
          {t("giveMake")}
        </button>
      }
    >
      <div class="stack">
        <label class="field">
          <span class="field-label">{t("giveName")}</span>
          <input type="text" name="give-name" maxLength={40} autocomplete="off" value={name} onInput={(event) => setName(event.currentTarget.value)} />
        </label>
        <div class="field" role="group" aria-label={t("giveKind")}>
          <span class="field-label">{t("giveKind")}</span>
          <div class="kind-tiles">
            {SHOP_KINDS.map((one) => (
              <button key={one} type="button" class="kind-tile tint" data-kind={one} aria-pressed={kind === one} onClick={() => setKind(one)}>
                <span class="kind-tile-icon" aria-hidden="true">
                  <KindIcon kind={one} />
                </span>
                {kindWord(one)}
                <span class="kind-tile-tick" aria-hidden="true">
                  <IconCheck size={14} />
                </span>
              </button>
            ))}
          </div>
        </div>
        {wrong && (
          <p class="problem" role="alert">
            {t(wrong)}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** 今天, over a shop that waits: what's to be done before it's sent (goods, or what else it takes; its looks), and sending it. `ready`: it takes something already. */
export function GiveCard({ shop, give, ready, now, say, load }: { shop: MyShop; give: Give; ready: boolean; now: number; say: (text: string) => void; load: () => Promise<void> }) {
  const [sending, setSending] = useState(false);
  return (
    <section class="panel" aria-labelledby="give-card">
      <div class="setup">
        <h2 class="setup-title" id="give-card">
          {t("giveCard")}
        </h2>
        <p class="hint">{t("giveCardLine")}</p>
        {!ready && <SellWays shop={shop} first />}
        {ready && !shop.dressed && <Step step={{ icon: <IconPalette />, name: "shopEditTitle", line: "firstDressLine", href: `${BASE}/my/s/${shop.slug}` }} next />}
        {ready && <Step step={{ icon: <IconEye />, name: "giveSee", line: "giveSeeLine", href: `${giveLink(shop.slug, give.key)}&own` }} />}
        <button type="button" class={ready ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"} onClick={() => setSending(true)}>
          <IconLink />
          {t("giveSend")}
        </button>
        <p class="hint center">{seenWords(give, now)}</p>
      </div>
      {sending && <SendSheet shop={shop} give={give} now={now} say={say} load={load} onClose={() => setSending(false)} />}
    </section>
  );
}

function SendSheet({ shop, give, now, say, load, onClose }: { shop: MyShop; give: Give; now: number; say: (text: string) => void; load: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const over = give.until <= now;
  const link = `${location.origin}${giveLink(shop.slug, give.key)}`;
  const text = t("giveText", { name: shop.name, link });
  const shares = typeof navigator.share === "function";
  async function renew() {
    setBusy(true);
    try {
      await renewGive(shop.slug);
      await load();
      say(t("giveNewDone"));
    } catch (e) {
      say(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
    }
    setBusy(false);
  }
  const anew = (
    <button type="button" class={over ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"} aria-busy={busy} disabled={busy} onClick={() => void renew()}>
      {t("giveNew")}
    </button>
  );
  return (
    <Sheet
      title={t("giveSend")}
      onClose={onClose}
      footer={
        over ? (
          anew
        ) : (
          <div class={shares ? "merchant-pair" : "stack"}>
            <button type="button" class="btn btn-primary" onClick={() => void copyText(text).then(setCopied)}>
              {copied ? <IconCheck size={18} /> : <IconCopy />}
              <span aria-live="polite">{t(copied ? "copied" : "giveCopy")}</span>
            </button>
            {shares && (
              <button type="button" class="btn btn-quiet" onClick={() => void navigator.share({ text }).catch(() => undefined)}>
                {t("giveShare")}
              </button>
            )}
          </div>
        )
      }
    >
      {over ? (
        <p>{t("giveOver")}</p>
      ) : (
        <div class="stack">
          <p class="give-text">{text}</p>
          <p class="hint">{t("giveUntil", { when: dayText(give.until) })}</p>
          <div class="give-scan">
            <QrCode text={link} label={t("giveScan")} />
            <p>{t("giveScan")}</p>
          </div>
          <div class="give-new">
            {anew}
            <p class="hint center">{t("giveNewLine")}</p>
          </div>
        </div>
      )}
    </Sheet>
  );
}
