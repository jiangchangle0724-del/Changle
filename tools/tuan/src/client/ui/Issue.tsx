// 订单有问题 (the rules: src/engine/issue.ts), as a delivery app's "something's wrong with my order".
// On a buyer's order page, once the order is in their hands: a quiet line under it opens a sheet to
// say what went wrong (one of a few kinds, which of its goods, a few words, up to three pictures);
// after that the page shows what they said and what the shop answered, with what it wrote down as
// given back. The shop's people see the same on the order's card and answer there (MyOffer.tsx).
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { TAIL_HEADER, type OrderPage } from "../../api";
import { ISSUE_KINDS, ISSUE_PHOTOS_MAX, ISSUE_WORDS_MAX, type Issue, type IssueKind } from "../../engine/issue";
import { ApiFail, session, raiseIssue, uploadIssuePhoto } from "../api";
import { type Key, said, t, whenText } from "../i18n";
import { IconCheck, Lines, money, Sheet } from "./common";
import { PhotoPicks, PhotoRow } from "./Reviews";

// Keep authenticated bytes in component state only. The page permits data: pictures.
function IssueImage({ code, tail, id, small, alt }: { code: string; tail?: string; id: string; small: boolean; alt: string }) {
  const [attempt, setAttempt] = useState(0);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const headers = new Headers();
    if (tail) headers.set(TAIL_HEADER, tail);
    else headers.set("authorization", `Bearer ${session()}`);
    setSrc(null);
    setFailed(false);
    const fail = () => { if (!signal.aborted) setFailed(true); };
    async function load() {
      const response = await fetch(`${BASE}/api/orders/${code}/issue/photos/${id}${small ? "/s" : ""}`, {
        headers, cache: "no-store", signal,
      });
      if (!response.ok) return fail();
      const reader = new FileReader();
      reader.onerror = fail;
      reader.onload = () => { if (!signal.aborted) setSrc(String(reader.result)); };
      reader.readAsDataURL(await response.blob());
    }
    void load().catch(fail);
    return () => controller.abort();
  }, [code, tail, id, small, attempt]);

  const retry = () => setAttempt(n => n + 1);
  // PhotoRow owns the thumbnail button. While failed, the same button retries for touch and keyboard.
  const fallback = useRef<HTMLSpanElement>(null);
  const label = t("issuePhotoRetry");
  useLayoutEffect(() => {
    if (!failed || !small) return;
    const button = fallback.current?.closest("button");
    if (!button) return;
    const original = button.ariaLabel;
    const onRetry = (event: MouseEvent) => {
      event.stopImmediatePropagation();
      retry();
    };
    button.ariaLabel = label;
    button.addEventListener("click", onRetry, true);
    return () => {
      button.ariaLabel = original;
      button.removeEventListener("click", onRetry, true);
    };
  }, [failed, label, small]);
  if (failed) return small ? (
    <span ref={fallback} class="photo-retry">{label}</span>
  ) : (
    <button type="button" class="btn btn-quiet photo-retry" onClick={retry}>{label}</button>
  );
  if (!src) return <span class="hint" role="status">{t("loading")}</span>;
  return <img class={small ? undefined : "look-photo"} src={src} alt={alt} onError={() => setFailed(true)} />;
}

const KIND_WORDS: Record<IssueKind, Key> = { missing: "issueMissing", damaged: "issueDamaged", wrong: "issueWrong", other: "issueOther" };
/** A problem's kind in words (订单动态 says it too); one this doesn't know reads as "something else". */
export const issueKindWord = (kind: string): string => t(KIND_WORDS[ISSUE_KINDS.find((one) => one === kind) ?? "other"]);

/** What was raised, as both sides read it: its kind and when, the goods it's about, the words, the pictures (`name`: whose they are). */
export function IssueSaid({ code, tail, issue, lines, name }: { code: string | undefined; tail?: string; issue: Issue; lines: readonly { itemId: string; name: string }[]; name: string }) {
  const goods = issue.items
    .map((id) => said(lines.find((line) => line.itemId === id)?.name ?? ""))
    .filter(Boolean)
    .join(t("homeAnd"));
  return (
    <>
      <p class="issue-kind">
        <strong>{t(KIND_WORDS[issue.kind])}</strong>
        <span class="hint">{whenText(issue.at)}</span>
      </p>
      {goods && <p class="issue-goods">{goods}</p>}
      {issue.words && <Lines class="issue-words" text={issue.words} />}
      {code && <PhotoRow photos={issue.photos} name={name} image={(id, small, alt) => <IssueImage code={code} tail={tail} id={id} small={small} alt={alt} />} />}
    </>
  );
}

/** The shop's answer under a problem: its words, and what it wrote down as given back (`mine`: read by the shop itself). */
export function IssueAnswered({ issue, mine = false }: { issue: Issue; mine?: boolean }) {
  if (!issue.reply && issue.refund === null) return null;
  return (
    <div class="review-reply">
      <span class="field-label">{t(mine ? "issueYourReply" : "issueReply")}</span>
      {issue.reply && <Lines text={issue.reply} />}
      {issue.refund !== null && <p class="issue-refund">{t(mine ? "issueRefundNoted" : "issueRefund", { amount: money(issue.refund) })}</p>}
    </div>
  );
}

/** On a buyer's order page: the problem they raised and its answer; or, while one may be raised, the line that opens the sheet to raise it. */
export function IssuePanel({ page, code, tail, onPage }: { page: OrderPage; code: string; tail: string; onPage: (page: OrderPage) => void }) {
  const [open, setOpen] = useState(false);
  const mine = page.issue ?? null;
  if (mine) {
    return (
      <section class="panel">
        <div class="issue-top">
          <h2 class="panel-title">{t("issueMine")}</h2>
          <span class={`chip${mine.closed ? " chip-good" : mine.repliedAt ? " chip-new" : ""}`}>{t(mine.closed ? "issueClosed" : mine.repliedAt ? "issueAnswered" : "issueWaiting")}</span>
        </div>
        <div class="fact">
          <IssueSaid code={code} tail={tail} issue={mine} lines={page.order.lines} name={page.order.name} />
        </div>
        <IssueAnswered issue={mine} />
        {!mine.repliedAt && !mine.closed && <p class="hint">{t("issueWaitingHint")}</p>}
      </section>
    );
  }
  if (!page.mayIssue) return null;
  return (
    <>
      <button type="button" class="link-btn center" onClick={() => setOpen(true)}>
        {t("issueAsk")}
      </button>
      {open && (
        <IssueSheet
          page={page}
          code={code}
          tail={tail}
          onClose={() => setOpen(false)}
          onPage={(got) => {
            setOpen(false);
            onPage(got);
          }}
        />
      )}
    </>
  );
}

function IssueSheet({ page, code, tail, onPage, onClose }: { page: OrderPage; code: string; tail: string; onPage: (page: OrderPage) => void; onClose: () => void }) {
  const [kind, setKind] = useState<IssueKind | null>(null);
  const [items, setItems] = useState<ReadonlySet<string>>(() => new Set());
  const [words, setWords] = useState("");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const lines = page.order.lines;
  async function send() {
    if (!kind) return setProblem(t("issueNeedKind"));
    if (kind === "other" && !words.trim()) return setProblem(t("issueNeedWords"));
    setBusy(true);
    setProblem(null);
    try {
      onPage(await raiseIssue(code, tail, { kind, items: [...items], words, photos }));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "issued" ? "issueDone" : why === "late" ? "issueLate" : why === "network" ? "netDown" : "failed"));
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={t("issueTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" disabled={busy || sending} onClick={() => void send()}>
          {t("issueSend")}
        </button>
      }
    >
      <p class="hint">{t("issueLead")}</p>
      <fieldset class="issue-set">
        <legend class="field-label">{t("issueKindLabel")}</legend>
        {ISSUE_KINDS.map((one) => (
          <label key={one} class="choice">
            <input
              type="radio"
              name="issue-kind"
              value={one}
              checked={kind === one}
              onChange={() => {
                setKind(one);
                setProblem(null);
              }}
            />
            <span>{t(KIND_WORDS[one])}</span>
          </label>
        ))}
      </fieldset>
      {/* which of its goods: only worth asking when it had more than one */}
      {lines.length > 1 && (
        <fieldset class="issue-set">
          <legend class="field-label">{t("issueItems")}</legend>
          {lines.map((line) => (
            <label key={line.itemId} class="choice choice-tick">
              <input
                type="checkbox"
                name="issue-item"
                checked={items.has(line.itemId)}
                onChange={(event) => {
                  const next = new Set(items);
                  if (event.currentTarget.checked) next.add(line.itemId);
                  else next.delete(line.itemId);
                  setItems(next);
                }}
              />
              <span class="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <span>{line.name}</span>
            </label>
          ))}
        </fieldset>
      )}
      <label class="field">
        <span class="field-label">{t(kind === "other" ? "issueWordsNeeded" : "issueWords")}</span>
        <textarea name="issue-words" rows={3} maxLength={ISSUE_WORDS_MAX} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
      </label>
      <PhotoPicks photos={photos} max={ISSUE_PHOTOS_MAX} sending={sending} previews={previews} send={async (large, small) => {
        const sent = await uploadIssuePhoto(code, tail, large, small);
        const reader = new FileReader();
        reader.onload = () => setPreviews(had => ({ ...had, [sent.id]: String(reader.result) }));
        reader.readAsDataURL(small);
        return sent;
      }} onPhotos={setPhotos} onSending={setSending} onProblem={setProblem} />
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </Sheet>
  );
}
