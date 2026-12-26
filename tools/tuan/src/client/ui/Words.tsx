// 中英对照 (T82; /tuan/my/s/<shop>/words), for a shop's people: everything the shop wrote that its buyers read,
// and how it reads to someone in the other language, a line each. The translations are made on their own a
// moment after something is saved (src/server/words.ts); a tap on one puts it in the shop's own words, which
// stay until that text itself is changed, or lets the translation have it back. Only the merchant's pages
// download it.
import { useEffect, useMemo, useState } from "preact/hooks";
import type { ShopWord } from "../../api";
import { BASE } from "../../base";
import type { WordKind } from "../../engine/words";
import { plainOf, useAlike } from "../alike";
import { ApiFail, getWords, saveWord } from "../api";
import { t, type Key } from "../i18n";
import { IconNext, IconSearch, Sheet, Skeleton, Toast, useLang, useTitle } from "./common";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";

/** The list's parts, and which of the shop's texts are in each. */
const PARTS: readonly (readonly [Key, readonly WordKind[]])[] = [
  ["wordsShop", ["shop", "line", "about", "notice", "open", "contact", "pay", "permit"]],
  ["wordsGoods", ["section", "good", "option", "pack", "set", "detail", "allergens"]],
  ["wordsBuys", ["title", "note", "arrived"]],
  ["wordsWays", ["place", "address", "when", "area"]],
  ["wordsBooking", ["booking", "bookingnote"]],
  ["wordsCustom", ["custom", "customask", "customnote"]],
  ["wordsTalk", ["coupon", "reply", "answer"]],
];
/** With so many texts or more, a box to find one. */
const FIND_FROM = 12;
/** While some are still being translated: looked at again. */
const AGAIN_MS = 8000;

export function Words({ slug }: { slug: string }) {
  useLang();
  useTitle(t("wordsTitle"));
  const { page, setPage, trouble, load } = useMerchant(`/my/shops/${slug}/words`, () => getWords(slug));
  const [typed, setTyped] = useState("");
  const alike = useAlike(typed);
  const [open, setOpen] = useState<ShopWord | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => onReturn(load), [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  const waiting = page?.on ? page.words.filter((one) => one.waits).length : 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => !document.hidden && void load(), AGAIN_MS);
    return () => clearInterval(timer);
  }, [waiting > 0, load]);
  const shown = useMemo(() => {
    const wanted = plainOf(typed).trim();
    return (page?.words ?? []).filter((one) => !wanted || plainOf(one.text).includes(wanted) || plainOf(one.said).includes(wanted));
  }, [page, typed, alike]);

  return (
    <div class="page page-grouped">
      <header class="bar">
        <BackLink or={`${BASE}/my/shop`} />
      </header>
      <section class="hero">
        <h1>{t("wordsTitle")}</h1>
        <p>{t("wordsLead")}</p>
      </section>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : !page.words.length ? (
        <div class="empty">
          <p>{t("wordsNone")}</p>
        </div>
      ) : (
        <>
          {waiting > 0 && (
            <p class="hint" role="status">
              {t("wordsWaiting", { n: waiting })}
            </p>
          )}
          {!page.on && <p class="hint">{t("wordsOff")}</p>}
          {page.words.length >= FIND_FROM && (
            <label class="search">
              <IconSearch />
              <input type="search" name="find" autocomplete="off" enterkeyhint="search" aria-label={t("wordsFind")} placeholder={t("wordsFind")} value={typed} onInput={(event) => setTyped(event.currentTarget.value)} />
            </label>
          )}
          {PARTS.map(([title, kinds]) => {
            const its = shown.filter((one) => kinds.includes(one.kind));
            return its.length ? (
              <section key={title} class="panel">
                <h2 class="panel-title">{t(title)}</h2>
                <ul class="word-rows">
                  {its.map((one) => (
                    <li key={one.text}>
                      <button type="button" class="word-row" onClick={() => setOpen(one)}>
                        <span class="word-both">
                          <span class="hint word-text" translate={false}>
                            {one.text}
                          </span>
                          {one.said ? <span class="word-said">{one.said}</span> : <span class="word-said word-none">{t(one.waits && page.on ? "wordsSoon" : "wordsMissing")}</span>}
                        </span>
                        {one.own && <span class="chip">{t("wordsOwn")}</span>}
                        <IconNext size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null;
          })}
          {!shown.length && <p class="hint center">{t("wordsFindNone")}</p>}
        </>
      )}
      {open && (
        <WordSheet
          slug={slug}
          word={open}
          on={!!page?.on}
          onClose={() => setOpen(null)}
          onSaved={(next, said) => {
            setPage(next);
            setOpen(null);
            setToast(t(said ? "wordsSaved" : "wordsBack"));
          }}
        />
      )}
      <Toast text={toast} />
    </div>
  );
}

/** One text, and the words shown in its place: the shop's own once it types some. */
function WordSheet({ slug, word, on, onClose, onSaved }: { slug: string; word: ShopWord; on: boolean; onClose: () => void; onSaved: (page: Awaited<ReturnType<typeof getWords>>, said: string) => void }) {
  const [typed, setTyped] = useState(word.said);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function save(said: string) {
    setBusy(true);
    setProblem(null);
    try {
      onSaved(await saveWord(slug, word.text, said), said);
    } catch (e) {
      setBusy(false);
      setProblem(t(e instanceof ApiFail && e.code === "network" ? "netDown" : e instanceof ApiFail && e.code === "notfound" ? "wordsGone" : "failed"));
    }
  }
  const same = typed.trim() === word.said.trim();
  return (
    <Sheet
      title={t("wordsEdit")}
      onClose={onClose}
      footer={
        <div class="row">
          {word.own && on && (
            <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void save("")}>
              {t("wordsAuto")}
            </button>
          )}
          <button type="button" class="btn btn-primary grow" disabled={busy || !typed.trim() || same} onClick={() => void save(typed)}>
            {t("editSave")}
          </button>
        </div>
      }
    >
      <div class="stack">
        <div class="field">
          <span class="field-label">{t("wordsWrote")}</span>
          <p class="lines word-text" translate={false}>
            {word.text}
          </p>
        </div>
        <label class="field">
          <span class="field-label">{t("wordsReads")}</span>
          <textarea name="said" rows={Math.min(8, Math.max(2, Math.ceil(typed.length / 34)))} value={typed} onInput={(event) => setTyped(event.currentTarget.value)} />
        </label>
        <p class="hint">{t("wordsHint")}</p>
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
      </div>
    </Sheet>
  );
}
