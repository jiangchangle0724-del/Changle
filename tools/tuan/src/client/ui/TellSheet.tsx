// 怎么收款、怎么找你 (T109): the first two things a buyer asks, for a shop that hasn't said them. One small sheet from
// 今天's first steps, a few taps, and only these are saved; the rest of what a shop says is under 装修店铺, with these.
import { useEffect, useState } from "preact/hooks";
import type { MyShopPage } from "../../api";
import { NO_PAY, PAY_WAYS, readPayWays, type PayWay } from "../../engine/pay";
import { ApiFail, getMyShop, saveTells } from "../api";
import { t, type Key } from "../i18n";
import { payLabels, Sheet, Skeleton } from "./common";
import { TroublePanel, troubleOf, type Trouble } from "./My";
import { Grows } from "./Grows";

export function TellSheet({ slug, email, onClose, onTold }: { slug: string; /** the account's: what an e-Transfer most likely goes to */ email: string; onClose: () => void; onTold: () => void }) {
  const [page, setPage] = useState<MyShopPage>();
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [ways, setWays] = useState<readonly PayWay[]>([]);
  const [payee, setPayee] = useState("");
  const [wechat, setWechat] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const load = () => {
    setTrouble(null);
    getMyShop(slug).then(
      (got) => {
        const { pays = NO_PAY, look } = got.shop;
        setPage(got);
        setWays(pays.ways);
        setPayee(pays.email || email);
        setWechat(look.wechat);
        setPhone(look.phone);
      },
      (e) => setTrouble(troubleOf(e)),
    );
  };
  useEffect(load, []);
  async function save() {
    // (what the shop has said already about it stays: a card's fee, its taxes)
    const pays = readPayWays({ ...(page?.shop.pays ?? NO_PAY), ways, email: payee });
    if (typeof pays === "string") return setWrong("shopErrPayEmail");
    setBusy(true);
    setWrong(null);
    try {
      await saveTells(slug, { pays, wechat: wechat.trim(), phone: phone.trim() });
      onTold();
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setWrong(why === "network" ? "netDown" : why === "payemail" ? "shopErrPayEmail" : "failed");
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={t("firstTells")}
      onClose={onClose}
      footer={
        page && (
          <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy || (!ways.length && !wechat.trim() && !phone.trim())} onClick={() => void save()}>
            {t("editSave")}
          </button>
        )
      }
    >
      <Grows />
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : (
        <div class="stack">
          <div class="field" role="group" aria-label={t("tellPay")}>
            <span class="field-label">{t("tellPay")}</span>
            <div class="cust-tag-row">
              {PAY_WAYS.map((way) => (
                <button type="button" key={way} class="tab" aria-pressed={ways.includes(way)} onClick={() => setWays(ways.includes(way) ? ways.filter((one) => one !== way) : [...ways, way])}>
                  {t(payLabels[way])}
                </button>
              ))}
            </div>
          </div>
          {ways.includes("etransfer") && (
            <label class="field">
              <span class="field-label">{t("shopPayEmail")}</span>
              <input type="email" name="pay-email" autocomplete="off" value={payee} onInput={(event) => setPayee(event.currentTarget.value)} />
            </label>
          )}
          <label class="field">
            <span class="field-label">{t("lookWechat")}</span>
            <input type="text" name="wechat" maxLength={40} autocomplete="off" autocapitalize="off" value={wechat} onInput={(event) => setWechat(event.currentTarget.value)} />
          </label>
          <label class="field">
            <span class="field-label">{t("lookPhone")}</span>
            <input type="tel" name="phone" maxLength={20} autocomplete="off" value={phone} onInput={(event) => setPhone(event.currentTarget.value)} />
          </label>
          <p class="hint">{t("tellNote")}</p>
          {wrong && (
            <p class="problem" role="alert">
              {t(wrong)}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
