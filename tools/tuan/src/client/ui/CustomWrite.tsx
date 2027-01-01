// 记一单 (定制, T84): one the shop agreed on somewhere else (WeChat, by phone, over the counter), written down by
// itself: everything it has to make is then on one list, by the day it's for, and that day counts as taken for
// whoever asks next. Whose it is, what, which day, how much and what's in already is enough to make it by. With a
// number, whoever it's for can follow it on their phone like any other.
import "../i18n-custom";
import "../i18n-make";
import { useRef, useState } from "preact/hooks";
import type { ShopCustom } from "../../api";
import { CUSTOM_AHEAD_MAX, CUSTOM_PRICE_MAX, CUSTOM_SENT_MAX, CUSTOM_WORDS_MAX, QUOTE_LEAST, readWritten, type CustomDay, type CustomPlan } from "../../engine/custom";
import { phoneDigits } from "../../engine/phone";
import { dayWords } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { ApiFail, newKey } from "../api";
import { sendShopCustomPhoto, writeDown, type WrittenInput } from "../api-custom";
import { cents, centsText } from "../cents";
import { halfway, leave } from "../halfway";
import { getLang, t, type Key } from "../i18n";
import { nowish } from "../now";
import { Calendar } from "./Calendar";
import { IconClose, IconPhoto, Sheet } from "./common";
import { PickPictures, readyAll, type Ready } from "./Chat";
import { tick as felt } from "./haptic";
import { LeftHere } from "./Unsaved";

const GOT: Record<WrittenInput["got"], Key> = { none: "cwGotNone", deposit: "cwGotSome", all: "cwGotAll" };
type Bad = "name" | "day" | "price" | "deposit" | "phone" | "address";

/** `example`: an example shop's: nothing of it is sent, and it's on this phone's list alone. */
export function WriteSheet({ slug, plan, now, example, onClose, onWritten }: { slug: string; plan: CustomPlan; now: number; example: boolean; onClose: () => void; onWritten: (one: ShopCustom, lost: number) => void }) {
  const lang = getLang();
  const today = vancouverDay(now);
  const blank = { name: "", kind: plan.kinds[0].id, day: "", price: "", got: "none" as WrittenInput["got"], deposit: "", words: "", phone: "", how: (plan.pickup ? "pickup" : "delivery") as WrittenInput["how"], address: "" };
  // (one shut half written is there again, as long as this tab is: halfway.ts. A kind that's gone or a day that's past is picked again)
  const kept = `made.${slug}`;
  const [left, setLeft] = useState(() => halfway<typeof blank>(kept, true));
  const [form, setForm] = useState(() => ({ ...blank, ...left, kind: plan.kinds.find((one) => one.id === left?.kind)?.id ?? blank.kind, day: left && left.day >= today ? left.day : "", how: left && plan[left.how] ? left.how : blank.how }));
  const [bad, setBad] = useState<ReadonlySet<Bad>>(new Set());
  const [picking, setPicking] = useState(!form.day);
  const [pics, setPics] = useState<Ready[]>([]);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // (sent twice, it's written down once)
  const key = useRef(newKey());
  const box = useRef<HTMLDivElement>(null);
  const set = (more: Partial<typeof form>, ...fixed: Bad[]) => {
    const next = { ...form, ...more };
    setForm((was) => ({ ...was, ...more }));
    leave(kept, JSON.stringify(next) === JSON.stringify(blank) ? null : next, true);
    setSaid(null);
    if (fixed.length) setBad((was) => new Set([...was].filter((one) => !fixed.includes(one))));
  };
  const price = cents(form.price);
  const good = price !== null && price >= QUOTE_LEAST && price <= CUSTOM_PRICE_MAX ? price : null;
  const deposit = form.got === "deposit" ? cents(form.deposit) : 0;
  // (any day from today on: the shop knows its own)
  const days: CustomDay[] = Array.from({ length: CUSTOM_AHEAD_MAX + 1 }, (_, at) => ({ day: new Date(Date.parse(`${today}T12:00:00Z`) + at * 86_400_000).toISOString().slice(0, 10), state: "open" }));

  async function add(files: File[]) {
    setReading(true);
    let room = CUSTOM_SENT_MAX - pics.length;
    const lost = await readyAll(files.slice(0, room), (one) => setPics((had) => (room-- > 0 ? [...had, one] : had)));
    setSaid(lost ? t("cfPhotoBad") : files.length > CUSTOM_SENT_MAX - pics.length ? t("cfPhotoMost", { n: CUSTOM_SENT_MAX }) : null);
    setReading(false);
  }

  async function save() {
    const wrong = new Set<Bad>();
    if (!form.name.trim()) wrong.add("name");
    if (!form.day) wrong.add("day");
    if (good === null) wrong.add("price");
    if (form.got === "deposit" && (deposit === null || deposit <= 0 || (good !== null && deposit >= good))) wrong.add("deposit");
    if (form.phone.trim() && !phoneDigits(form.phone)) wrong.add("phone");
    if (form.how === "delivery" && !form.address.trim()) wrong.add("address");
    setBad(wrong);
    if (wrong.size || good === null || deposit === null) {
      setTimeout(() => box.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-bad]')?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
      return;
    }
    felt();
    const input: WrittenInput = { kind: form.kind, name: form.name.trim(), phone: form.phone.trim(), day: form.day, price: good, deposit, got: form.got, how: form.how, address: form.address.trim(), words: form.words.trim() };
    if (example) {
      leave(kept, null, true);
      return onWritten(exampleOf(input), 0);
    }
    setBusy(t("cwSaving"));
    try {
      const { custom } = await writeDown(slug, { ...input, key: key.current });
      leave(kept, null, true);
      let lost = 0;
      for (const [at, pic] of pics.entries()) {
        setBusy(t("cfSendingPic", { n: at + 1, of: pics.length }));
        await sendShopCustomPhoto(custom.code, pic.large, pic.small, true).catch(() => lost++);
      }
      onWritten(custom, lost);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setSaid(t(why === "network" ? "netDown" : why === "limit" ? "cwErrMany" : "failed"));
      setBusy(null);
    }
  }
  /** An example shop's, made here as the server would. */
  function exampleOf(input: WrittenInput): ShopCustom {
    const read = readWritten(input, plan, nowish());
    if (typeof read === "string") throw new Error(read);
    const { kind, quote, depositAt, paidAt, words, day, how, address, name, phone } = read;
    const at = quote.at;
    return { code: "", shopId: slug, kind: kind.id, what: kind.name, answers: [], words, photos: [], like: kind.photos.slice(0, 1), day, askedDay: day, how, address, name, phone, status: "agreed", quote, agreedAt: at, depositAt, paidAt, byShop: false, why: "", rev: 0, createdAt: at, updatedAt: at, fresh: false, unseen: false };
  }

  const problem = (which: Bad, words: Key) => bad.has(which) && <span class="problem">{t(words)}</span>;
  return (
    <Sheet
      title={t("cwGo")}
      onClose={onClose}
      footer={
        <>
          {said && (
            <p class="problem" role="alert">
              {said}
            </p>
          )}
          <button type="button" class="btn btn-primary btn-block" disabled={busy !== null || reading} aria-busy={busy !== null} onClick={() => void save()}>
            {busy ?? t("cwSave")}
          </button>
        </>
      }
    >
      <div class="stack" ref={box}>
        {left ? (
          <LeftHere
            onFresh={() => {
              leave(kept, null, true);
              setLeft(null);
              setForm(blank);
              setPicking(true);
            }}
          />
        ) : (
          <p class="hint">{t("cwLead")}</p>
        )}
        <label class="field">
          <span class="field-label">{t("cwName")}</span>
          <input type="text" name="who" maxLength={40} autocomplete="off" placeholder={t("cwNameHint")} value={form.name} aria-invalid={bad.has("name") ? "true" : undefined} onInput={(event) => set({ name: event.currentTarget.value }, "name")} />
          {problem("name", "cwNameBad")}
        </label>
        {plan.kinds.length > 1 && (
          <fieldset class="made-ask">
            <legend class="field-label">{t("cwKind")}</legend>
            <div class="made-picks">
              {plan.kinds.map((kind) => (
                <button type="button" key={kind.id} class="tab made-pick" aria-pressed={kind.id === form.kind} onClick={() => (felt(), set({ kind: kind.id }))}>
                  {kind.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <div class="field" data-bad={bad.has("day") ? "" : undefined}>
          <span class="field-label">{t("csDay")}</span>
          {form.day && !picking && (
            <div class="row-between">
              <strong>{dayWords(form.day, lang)}</strong>
              <button type="button" class="link-btn" onClick={() => setPicking(true)}>
                {t("csDayOther")}
              </button>
            </div>
          )}
          {picking && <Calendar days={days} day={form.day || null} label={t("csDay")} onPick={(day) => (felt(), set({ day }, "day"), setPicking(false))} />}
          {problem("day", "cfNeedDay")}
        </div>
        <label class="field">
          <span class="field-label">{t("csPrice")}</span>
          <input type="text" name="price" inputMode="decimal" maxLength={9} autocomplete="off" class="made-price" placeholder="$" value={form.price} aria-invalid={bad.has("price") ? "true" : undefined} onInput={(event) => set({ price: event.currentTarget.value }, "price", "deposit")} />
          {problem("price", "csPriceBad")}
        </label>
        <fieldset class="made-ask">
          <legend class="field-label">{t("cwGot")}</legend>
          <div class="made-picks">
            {(["none", "deposit", "all"] as const).map((got) => (
              <button
                type="button"
                key={got}
                class="tab made-pick"
                aria-pressed={got === form.got}
                onClick={() => {
                  felt();
                  // (its usual part of the price, to start with, in whole dollars)
                  set({ got, ...(got === "deposit" && !form.deposit && good ? { deposit: centsText(Math.max(1, Math.round((good * (plan.deposit && plan.deposit < 100 ? plan.deposit : 50)) / 10_000)) * 100) } : {}) }, "deposit");
                }}
              >
                {t(GOT[got])}
              </button>
            ))}
          </div>
        </fieldset>
        {form.got === "deposit" && (
          <label class="field">
            <span class="field-label">{t("cwDeposit")}</span>
            <input type="text" name="deposit" inputMode="decimal" maxLength={9} autocomplete="off" placeholder="$" value={form.deposit} aria-invalid={bad.has("deposit") ? "true" : undefined} onInput={(event) => set({ deposit: event.currentTarget.value }, "deposit")} />
            {problem("deposit", "cwDepositBad")}
          </label>
        )}
        <label class="field">
          <span class="field-label">{t("cwWords")}</span>
          <textarea name="words" rows={3} maxLength={CUSTOM_WORDS_MAX} placeholder={t("cwWordsHint")} value={form.words} onInput={(event) => set({ words: event.currentTarget.value })} />
        </label>
        {!example && (
          <ul class="album" aria-label={t("cwPics")}>
            {pics.map((pic, at) => (
              <li key={pic.key} class="album-pic">
                <img src={pic.url} alt="" />
                <button type="button" class="icon-btn album-out" aria-label={t("cfDrop", { n: at + 1 })} disabled={busy !== null} onClick={() => setPics((had) => had.filter((one) => one.key !== pic.key))}>
                  <IconClose size={18} />
                </button>
              </li>
            ))}
            {pics.length < CUSTOM_SENT_MAX && (
              <li class={pics.length ? undefined : "made-add-first"}>
                <PickPictures class="album-add" name="look" label={t("cfAdd")} disabled={reading || busy !== null} onFiles={(files) => void add(files)}>
                  <IconPhoto size={26} />
                  {t(reading ? "cfReading" : "cfAdd")}
                </PickPictures>
              </li>
            )}
          </ul>
        )}
        {plan.delivery && (
          <>
            {plan.pickup && (
              <div class="made-how" role="group" aria-label={t("cfHow")}>
                {(["pickup", "delivery"] as const).map((how) => (
                  <button type="button" key={how} class="tab" aria-pressed={form.how === how} onClick={() => (felt(), set({ how }, "address"))}>
                    {t(how)}
                  </button>
                ))}
              </div>
            )}
            {form.how === "delivery" && (
              <label class="field">
                <span class="field-label">{t("addressLabel")}</span>
                <textarea name="address" rows={2} maxLength={200} autocomplete="off" value={form.address} aria-invalid={bad.has("address") ? "true" : undefined} onInput={(event) => set({ address: event.currentTarget.value }, "address")} />
                {problem("address", "cwAddressBad")}
              </label>
            )}
          </>
        )}
        <label class="field">
          <span class="field-label">{t("cwPhone")}</span>
          <input type="tel" name="phone" inputMode="tel" maxLength={20} autocomplete="off" value={form.phone} aria-invalid={bad.has("phone") ? "true" : undefined} onInput={(event) => set({ phone: event.currentTarget.value }, "phone")} />
          {bad.has("phone") ? <span class="problem">{t("cwPhoneBad")}</span> : <span class="hint">{t("cwPhoneHint")}</span>}
        </label>
      </div>
    </Sheet>
  );
}
