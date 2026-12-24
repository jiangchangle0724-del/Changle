// 到货告诉我 (T126; src/server/stock.ts): a good that's sold out isn't the end of it. A tap where the + was, and this phone
// waits for it: told when it's back where it can be (a phone's own notification, once), and kept among 收藏的商品 either way,
// where 我的 says 到货了. The shop sees how many wait, and nobody's name.
import { useEffect, useState } from "preact/hooks";
import type { PublicItem } from "../../api";
import { fullName } from "../../engine/types";
import { ApiFail, askWait, keepGood, noteWait, waitHere } from "../api";
import { getLang, t } from "../i18n";
import { IconBell, IconCheck } from "./common";
import { tick as felt } from "./haptic";
import { useGuide } from "./install";
import { keptToo, phoneFrom, pushCan } from "./push";

export interface Waiting {
  offerId: string;
  item: Pick<PublicItem, "id" | "name" | "variant" | "photo" | "price" | "unit">;
  /** the page's toast */
  say: (text: string) => void;
  /** it's kept now too (its heart fills); and it turned out to be there after all (the page is read again) */
  onKept?: () => void;
  onBack: () => void;
}

function useWait({ offerId, item, say, onKept, onBack }: Waiting) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const token = waitHere(offerId, item.id);
    setOn(token !== undefined);
    if (token === undefined) return;
    // (asked before: told since, or it came and went, and this phone isn't among those who wait any more)
    let left = false;
    askWait(offerId, item.id, { do: "check", token }).then(
      (still) => {
        if (still.on) return;
        noteWait(offerId, item.id, null);
        if (!left) setOn(false);
      },
      () => undefined,
    );
    return () => void (left = true);
  }, [offerId, item.id]);

  async function press() {
    if (busy) return;
    const token = waitHere(offerId, item.id);
    if (on) {
      setOn(false);
      noteWait(offerId, item.id, null);
      if (token) void askWait(offerId, item.id, { do: "off", token }).catch(() => undefined);
      return say(t("waitOffSaid"));
    }
    felt();
    setBusy(true);
    // (the phone's permission asked for straight from the tap, as Safari wants it; it may stand unanswered, so the wait is
    // noted without it, and gets where to be told once there's a yes)
    const phone = phoneFrom().catch(() => null);
    let noted: string;
    try {
      const got = await askWait(offerId, item.id, { do: "on", lang: getLang() });
      setBusy(false);
      if (got.here) {
        say(t("waitHere"));
        return onBack();
      }
      setOn(true);
      if (got.demo || !got.token) return say(t("waitDemo"));
      noted = got.token;
    } catch (e) {
      setBusy(false);
      return say(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
    }
    noteWait(offerId, item.id, noted);
    keepGood({ offerId, itemId: item.id, name: fullName(item), photo: item.photo, price: item.price, unit: item.unit, out: true }, true);
    void keptToo({ offerId, itemId: item.id }, true);
    onKept?.();
    const sub = await phone;
    // (taken back meanwhile)
    if (waitHere(offerId, item.id) !== noted) return;
    const rings = sub !== null && (await askWait(offerId, item.id, { do: "on", token: noted, sub, lang: getLang() }).then((got) => got.on, () => false));
    say(t(rings ? "waitSaidPhone" : "waitSaidHere"));
  }
  return { on, busy, press };
}

/** Where 加购物车 was, on the good's page and in its sheet. */
export function WaitButton(props: Waiting) {
  const { on, busy, press } = useWait(props);
  const install = pushCan() === "install";
  const { guide, teach, coming } = useGuide("push", props.say, on && install);
  return (
    <div class="wait">
      <button type="button" class={on ? "btn btn-quiet btn-block" : "btn btn-primary btn-block"} aria-pressed={on} aria-busy={busy ? "true" : undefined} onClick={() => void press()}>
        {on ? <IconCheck size={18} /> : <IconBell />}
        {t(on ? "waitOn" : "waitAsk")}
      </button>
      {/* (an iPhone's page can't ring until it's on its home screen, nor WeChat's at all: how, for whoever wants it to) */}
      {on && install && (
        <button type="button" class="link-btn" aria-busy={coming ? "true" : undefined} onClick={teach}>
          {t("waitRing")}
        </button>
      )}
      {guide}
    </div>
  );
}

/** Where the round + was, on a row of a list. */
export function WaitBell(props: Waiting) {
  const { on, busy, press } = useWait(props);
  return (
    <button type="button" class={on ? "add add-wait add-waits" : "add add-wait"} aria-pressed={on} aria-busy={busy ? "true" : undefined} aria-label={t("waitOf", { name: fullName(props.item) })} onClick={() => void press()}>
      {on ? <IconCheck size={18} /> : <IconBell />}
    </button>
  );
}
