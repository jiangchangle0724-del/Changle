// The site's owner answering applications to open a shop, at the top of their home (/tuan/my): each
// one as it would read on its shop's page, with what the merchant told the owner alone, and three
// answers. Approve opens the shop at once; send back says what to change; decline may say why. The
// merchant who asked hears of each by mail (the server sends it).
import { useState } from "preact/hooks";
import type { Application } from "../../api";
import { BASE } from "../../base";
import { ApiFail, answerApplication } from "../api";
import { t, whenText } from "../i18n";
import { kindWord, Lines, PayHow, PermitsLine, Reach } from "./common";


function Fact({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <div class="fact">
      <h4>{label}</h4>
      <Lines text={text} />
    </div>
  );
}

type ReviewCopy = Application & { revision?: string };

/** `loading`: the page may still be showing what it kept from before; decide only on what the server says now. */
function One({ application, loading, onChange, onStale }: { application: ReviewCopy; loading: boolean; onChange: (decided?: boolean) => void; onStale: () => void }) {
  const { shop } = application;
  const [step, setStep] = useState<"accept" | "return" | "decline" | null>(null);
  const [reply, setReply] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function answer() {
    if (!step || busy || loading || done) return;
    if (step === "return" && !reply.trim()) return setProblem(t("reviewErrReply"));
    setBusy(true);
    setProblem(null);
    try {
      const decision = step === "accept" ? { do: step, revision: application.revision } : { do: step, reply };
      await answerApplication(shop.slug, decision);
      setDone(true);
      onChange(true);
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : "failed";
      if (code === "busy" || code === "notfound") {
        setStep(null);
        setBusy(false);
        return onStale();
      }
      setProblem(t(code === "reply" ? "reviewErrReply" : code === "decided" ? "reviewErrDecided" : code === "network" ? "netDown" : "editErrFailed"));
      if (code === "decided") onChange();
    }
    setBusy(false);
  }

  const choose = (next: typeof step) => {
    setStep(next);
    setProblem(null);
  };
  return (
    <article id={`review-${shop.slug}`} class="stack" data-decided={done ? "" : undefined}>
      <div class="row-between">
        <h3 class="review-name">{shop.name}</h3>
        {application.state === "returned" && <span class="chip">{t("reviewSentBack")}</span>}
      </div>
      <p class="hint">
        {kindWord(shop.kind)} · {`changle.ca${BASE}/s/${shop.slug}`}
        <br />
        {application.email} · {whenText(application.sentAt)}
      </p>
      <Fact label={t("ownerAbout")} text={shop.about} />
      <Reach look={shop.look} contact={shop.contact} heading="h4" />
      <PayHow shop={shop} heading="h4" />
      <PermitsLine shop={shop} heading="h4" />
      <Fact label={t("reviewNote")} text={application.note} />
      {application.state === "returned" && <Fact label={t("reviewReturn")} text={application.reply} />}

      {step === null ? (
        <div class="merchant-pair">
          <button type="button" class="btn btn-primary btn-sm" disabled={loading} onClick={() => choose("accept")}>
            {t("reviewAccept")}
          </button>
          <button type="button" class="btn btn-quiet btn-sm" disabled={loading} onClick={() => choose("return")}>
            {t("reviewReturn")}
          </button>
          <button type="button" class="btn btn-quiet btn-sm" disabled={loading} onClick={() => choose("decline")}>
            {t("reviewDecline")}
          </button>
        </div>
      ) : (
        <form
          class="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void answer();
          }}
        >
          {step === "accept" ? (
            <p>{t("reviewAcceptAsk")}</p>
          ) : (
            <label class="field">
              <span class="field-label">{t(step === "return" ? "reviewReturnHint" : "reviewDeclineHint")}</span>
              <textarea
                name="reply"
                rows={3}
                maxLength={300}
                value={reply}
                onInput={(event) => {
                  setReply(event.currentTarget.value);
                  setProblem(null);
                }}
              />
            </label>
          )}
          {problem && (
            <p class="problem" role="alert">
              {problem}
            </p>
          )}
          <div class="row">
            <button type="submit" class={`btn btn-sm ${step === "decline" ? "btn-danger" : "btn-primary"}`} disabled={busy || loading || done}>
              {t(step === "accept" ? "reviewAcceptYes" : step === "return" ? "reviewReturn" : "reviewDeclineYes")}
            </button>
            <button type="button" class="btn btn-quiet btn-sm" disabled={busy || loading || done} onClick={() => choose(null)}>
              {t("reviewNo")}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

/** The applications waiting for the owner, then those sent back and not yet sent again. */
export function Review({ applications, loading = false, onChange }: { applications: ReviewCopy[]; loading?: boolean; onChange: (decided?: boolean) => void }) {
  const [changed, setChanged] = useState(false);
  return (
    <section class="panel" aria-labelledby="review-title">
      <h2 class="panel-title" id="review-title">
        {t("reviewTitle", { n: applications.length })}
      </h2>
      {changed && <p class="problem" role="alert">{t("reviewChanged")}</p>}
      {applications.map((application) => (
        <One key={application.revision ?? application.shop.slug} application={application} loading={loading} onChange={onChange}
          onStale={() => { setChanged(true); onChange(); }} />
      ))}
    </section>
  );
}
