// Before MoneyLens is used (CON-1 to CON-6; assessment 1.22): what matters said first, in plain words (CON-3), then a
// box of its own for each thing agreed to, none of them ticked (CON-1): the Terms, the Privacy Notice, the Financial
// and AI Disclaimer, whose accounts may be imported (CON-6), and who may use it (CON-5). Each document is a tap away.
// Someone who does not live in British Columbia, or is under 19, is told it is not for them yet. Only the items the
// account has still to agree to are asked: all five the first time, the changed ones after a change that matters. A
// vault that is there already can be opened without agreeing again ("later"), and is asked again next time.
// What is recorded is each text's version and the hash of what was shown (src/app/consent.ts).
import { useEffect, useRef, useState } from "preact/hooks";
import { agree } from "../../../src/app/consent";
import type { Ask } from "../../../src/app/door";
import { CONSENT_ITEMS, CURRENT, type ConsentItem } from "../../../src/core/consent";
import { t, type Key } from "../consent-words";
import { getLang } from "../first-words";
import { TEXTS, appVersion, partsOf, type Document } from "../legal";
import { Note, Shell, Title, useLang } from "./common";
import { Sign } from "./glyphs";
import { MARK } from "./marks";

const LABEL: Record<Document, Key> = { terms: "consentTerms", privacy: "consentPrivacy", disclaimers: "consentDisclaimers" };
/** What using it means, each with its sign: kept locked, lost for good, not advice, only one's own accounts. */
const POINTS: readonly (readonly [Key, string])[] = [
  ["consentPointPrivate", MARK.lock],
  ["consentPointLost", MARK.key],
  ["consentPointAdvice", MARK.look],
  ["consentPointOwn", MARK.person],
];
const isDocument = (item: ConsentItem): item is Document => item === "terms" || item === "privacy" || item === "disclaimers";

/**
 * `ticked`: the boxes ticked so far, kept by the page, so that reading a document laid over this screen and coming back
 * leaves them as they were (the review of 1.22, finding 9); the page empties them when this screen is left.
 */
export function Consent({ ask, needed, opening, done, later, signedOut, signOut, read, ticked, setTicked }: { ask: Ask; needed: ConsentItem[]; opening: boolean; done: () => void; later?: () => void; signedOut: () => void; signOut: () => Promise<boolean>; read: (document: Document) => void; ticked: ConsentItem[]; setTicked: (change: (was: ConsentItem[]) => ConsentItem[]) => void }) {
  const lang = useLang();
  // (nothing agreed to yet, a vault or not: the first time, with what matters said first; otherwise what changed)
  const first = needed.length === CONSENT_ITEMS.length;
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Key | null>(null);
  const [notFor, setNotFor] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const all = needed.every((item) => ticked.includes(item));

  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy || !all) return;
    setBusy(true);
    setSaid(null);
    const shown = getLang();
    const result = await agree(ask, needed.map((item) => ({ item, version: CURRENT[item], text: TEXTS[item][shown] })), shown, appVersion());
    if (!alive.current) return;
    setBusy(false);
    if (result.ok) return result.needed.length === 0 ? done() : setSaid("consentNewer");
    if (result.why === "signed-out") return signedOut();
    setSaid(result.why === "refused" ? "consentNewer" : result.why === "busy" ? "busy" : result.why === "offline" ? "offlineBody" : "serverBody");
  };

  if (notFor)
    return (
      <section class="hero">
        <Title large>{t("consentNotForTitle")}</Title>
        <p class="lead">{t("consentNotFor")}</p>
        <button type="button" class="btn btn-quiet btn-block" onClick={() => setNotFor(false)}>
          {t("consentBack")}
        </button>
        <button type="button" class="btn btn-primary btn-block" onClick={() => void signOut()}>
          {t("signOut")}
        </button>
      </section>
    );

  const toggle = (item: ConsentItem, on: boolean): void => setTicked((was) => (on ? [...was.filter((one) => one !== item), item] : was.filter((one) => one !== item)));
  return (
    <form class="hero" onSubmit={submit} noValidate>
      <Title large>{t(first ? "consentTitle" : "consentTitleAgain")}</Title>
      <p class="lead">{t(first ? "consentLead" : "consentLeadAgain")}</p>
      {first && (
        <ul class="consent-points">
          {POINTS.map(([point, sign]) => (
            <li key={point}>
              <Sign d={sign} />
              <span>{t(point)}</span>
            </li>
          ))}
        </ul>
      )}
      <div class="panel consent-boxes">
        {/* (one box that ticks the others, and unticks them: each below stays its own box, unticked until ticked, and
            what is agreed to is still recorded one by one, CON-1; it ticks nothing optional, there being none here) */}
        {needed.length > 1 && (
          <div class="consent-item consent-all">
            <label class="check">
              <input type="checkbox" checked={all} onChange={(event) => { const on = event.currentTarget.checked; setTicked((was) => (on ? [...was.filter((one) => !needed.includes(one)), ...needed] : was.filter((one) => !needed.includes(one)))); }} disabled={busy} />
              <span>{t("consentAll")}</span>
            </label>
          </div>
        )}
        {needed.map((item) => (
          <div class="consent-item" key={item}>
            <label class="check">
              <input type="checkbox" checked={ticked.includes(item)} onChange={(event) => toggle(item, event.currentTarget.checked)} disabled={busy} />
              <span>{isDocument(item) ? t(LABEL[item]) : TEXTS[item][lang]}</span>
            </label>
            {isDocument(item) && (
              <button type="button" class="link-btn consent-read" onClick={() => read(item)} disabled={busy}>
                {t("consentRead", { title: partsOf(TEXTS[item][lang]).title })}
              </button>
            )}
          </div>
        ))}
      </div>
      {lang === "zh" && <p class="hint">{t("consentEnglish")}</p>}
      {said && <Note tone="error">{t(said)}</Note>}
      {/* (the way on stays in sight while the page scrolls: the reading above is long on a phone) */}
      <div class="consent-go">
        <button type="submit" class="btn btn-primary btn-lg btn-block" disabled={busy || !all}>
          {t(busy ? "consentWorking" : "consentDo")}
        </button>
      </div>
      <div class="ways-out">
        {needed.includes("eligibility") && (
          <button type="button" class="link-btn" onClick={() => setNotFor(true)} disabled={busy}>
            {t("consentNotForLink")}
          </button>
        )}
        {later && (
          <button type="button" class="link-btn" onClick={later} disabled={busy}>
            {t("consentLater")}
          </button>
        )}
      </div>
    </form>
  );
}

/** One of the documents, to read: laid over the screen it was opened from, in the page's language. */
export function LegalDoc({ document, back }: { document: Document; back: () => void }) {
  const lang = useLang();
  const { title, parts } = partsOf(TEXTS[document][lang]);
  return (
    <Shell back={back} heading="legalTitle">
      <article class="legal" lang={lang === "zh" ? "zh-CN" : "en"}>
        <h2 class="sub">{title}</h2>
        {parts.map((part, at) =>
          part.kind === "heading" ? (
            <h3 key={at}>{part.text}</h3>
          ) : part.kind === "point" ? (
            <p key={at} class="legal-point">
              {part.text}
            </p>
          ) : (
            <p key={at}>{part.text}</p>
          ),
        )}
      </article>
    </Shell>
  );
}
