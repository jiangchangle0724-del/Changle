// Changing the passphrase, and a new recovery code (VAULT-7): two screens laid over the Privacy page. Each asks for one
// of the two secrets again, even with the vault open (assessment 1.3), makes the new way in on this device
// (src/app/door.ts, `prepareReplace`) and has the server replace the old one with it (`replace`). A new recovery code is
// shown, and has to be written down, before it is sent: until then nothing has changed, and once it is, the old code
// opens nothing. An answer that did not come is said as it is, and the same replacement can be sent again: done once,
// it is not done twice.
import { useEffect, useRef, useState } from "preact/hooks";
import { prepareReplace, replace, standing, type Ask, type Replacement, type ReplaceResult } from "../../../src/app/door";
import type { OpenVault, Secret } from "../../../src/vault/crypto";
import { weakness } from "../../../src/vault/passphrase";
import { readRecovery } from "../../../src/vault/recovery";
import { t, type Key } from "../i18n";
import { Note, SecretField, Shell, WEAK, isWeak, sayOf, useLang } from "./common";
import { Matches, PassphraseGauge, RecoveryCard } from "./first";

type Said = { key: Key; values?: Record<string, number>; more?: { key: Key; values?: Record<string, number> } };
type Failed = Exclude<ReplaceResult, { ok: true }>;

/** The answers after which the same replacement may be sent again: it was not done, or it is not known whether it was. */
const AGAIN: Partial<Record<Failed["why"], Key>> = { offline: "secretsOffline", server: "secretsServer", unknown: "secretsUnknown", busy: "busy" };

/**
 * One of the two screens. `what`: the passphrase or the recovery code. `locked`: the vault is to be opened again (this
 * session no longer holds it open); `gone`: it is gone, or another is there now; `signedOut`: the session is over.
 */
export function Secrets({ what, ask, vault, back, locked, gone, signedOut, passkeys }: { what: "passphrase" | "recovery"; ask: Ask; vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void; passkeys?: () => void }) {
  useLang();
  const [byCode, setByCode] = useState(false);
  const [typed, setTyped] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  /** The new way in, made here and not yet known to be in place: shown (a new code), or waiting to be sent again. */
  const [made, setMade] = useState<Replacement | null>(null);
  const [kept, setKept] = useState(false);
  const [lockedOut, setLockedOut] = useState(false);
  const [done, setDone] = useState<{ calledOff: boolean } | null>(null);
  /**
   * The vault's passkeys after a change, which a change of the passphrase or the code leaves as they were (assessment
   * 1.21): how many, or null when the server did not say, and then it is said in general.
   */
  const [keysKept, setKeysKept] = useState<number | null>(0);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const forget = (): void => {
    setTyped("");
    setFirst("");
    setSecond("");
  };

  const send = async (replacement: Replacement): Promise<void> => {
    setBusy(true);
    setSaid(null);
    const result = await replace(ask, replacement);
    if (!alive.current) return;
    setBusy(false);
    if (result.ok) {
      forget();
      setMade(null);
      setDone({ calledOff: result.calledOff === true });
      // (whoever knew the old secret may have added a passkey of their own: the owner is told the passkeys are still there)
      const now = await standing(ask);
      if (alive.current) setKeysKept(now.at === "vault" ? now.passkeys.length : null);
      return;
    }
    if (result.why === "signed-out") return signedOut();
    if (result.why === "gone" || result.why === "another") return gone();
    const again = AGAIN[result.why];
    // (sent again, the same one: whichever way it went, the answer to it settles it)
    if (again) return setSaid({ key: again });
    // not done, and not to be sent again: the way proved with no longer opens, or the vault is locked here
    const void_: Said["more"] = replacement.recoveryCode ? { key: "secretsCodeVoid" } : undefined;
    setMade(null);
    setKept(false);
    if (result.why === "locked") {
      setLockedOut(true);
      return setSaid({ key: "secretsLocked", ...(void_ ? { more: void_ } : {}) });
    }
    if (result.why === "changed") return setSaid({ key: "secretsChanged", ...(void_ ? { more: void_ } : {}) });
    // (the proof the server took a moment ago is turned away now: as for any wrong try, or the count is full)
    const turned = result.why === "wrong-secret" || result.why === "too-many" ? sayOf(result, byCode) : { key: "serverBody" as const };
    setSaid(void_ && !("more" in turned && turned.more) ? { ...turned, more: void_ } : turned);
  };

  const start = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy || done) return;
    if (made && what === "passphrase") return void send(made);
    if (!typed) return;
    if (byCode) {
      const read = readRecovery(typed);
      if (!read.ok) return setSaid(read.why === "wrong-length" ? { key: "codeLength", values: { n: read.symbols } } : { key: read.why === "typo" ? "codeTypo" : "codeMalformed" });
    }
    if (what === "passphrase") {
      const weak = weakness(first);
      if (weak) return setSaid({ key: WEAK[weak] });
      if (first !== second) return setSaid({ key: "mismatch" });
    }
    setBusy(true);
    setSaid(null);
    const by: Secret = byCode ? { kind: "recovery", code: typed } : { kind: "passphrase", passphrase: typed };
    const prepared = await prepareReplace(ask, vault.id, by, what === "passphrase" ? { kind: "passphrase", passphrase: first } : { kind: "recovery" });
    if (!alive.current) return;
    setBusy(false);
    if (!prepared.ok) {
      if (prepared.why === "signed-out") return signedOut();
      return setSaid(prepared.why in WEAK ? { key: WEAK[prepared.why as keyof typeof WEAK] } : sayOf(prepared as Exclude<typeof prepared, { why: keyof typeof WEAK }>, byCode));
    }
    setTyped("");
    // (kept until it is known to be in place or not, so that an answer that did not come is settled by sending the same one again)
    setMade(prepared.replacement);
    // (a new code: shown first, and sent only once it is written down)
    if (what === "passphrase") return void send(prepared.replacement);
  };

  /** What was said of the new passphrase, forgotten once it changes (what was said of the one now in use stays). */
  const forgetOwn = (): void => setSaid((was) => (was && (isWeak(was.key) || was.key === "mismatch") ? null : was));
  const swap = (): void => {
    setByCode(!byCode);
    setTyped("");
    setSaid(null);
  };
  const problem = said && (
    <Note tone="error" quiet={isWeak(said.key)}>
      {t(said.key, said.values)}
      {said.more && ` ${t(said.more.key, said.more.values)}`}
    </Note>
  );

  if (done)
    return (
      <Shell back={back} heading={what === "passphrase" ? "secretsPassphraseTitle" : "secretsCodeTitle"}>
        <Note tone="done">{t(what === "passphrase" ? "secretsPassphraseDone" : "secretsCodeDone")}</Note>
        {done.calledOff && <Note>{t("secretsCalledOff")}</Note>}
        {keysKept !== 0 && <Note tone="warn">{keysKept === null ? t("secretsPasskeysMaybe") : t("secretsPasskeysKept", { n: keysKept })}</Note>}
        <div class="row">
          <button type="button" class="btn btn-primary" onClick={back}>
            {t("secretsFinish")}
          </button>
          {keysKept !== 0 && passkeys && (
            <button type="button" class="btn btn-quiet" onClick={passkeys}>
              {t("secretsSeePasskeys")}
            </button>
          )}
        </div>
      </Shell>
    );

  // a new recovery code, made here: written down, then put in place of the old one
  if (what === "recovery" && made?.recoveryCode)
    return (
      <Shell back={back} heading="codeTitle">
        <p class="lead">{t("codeLead")}</p>
        <RecoveryCard code={made.recoveryCode} />
        <Note tone="warn">{t("secretsCodeWarn")}</Note>
        <label class="check">
          <input type="checkbox" checked={kept} onChange={(event) => setKept(event.currentTarget.checked)} disabled={busy} />
          <span>{t("codeKept")}</span>
        </label>
        {problem}
        <button type="button" class="btn btn-primary btn-lg btn-block" disabled={!kept || busy} onClick={() => void send(made)}>
          {t(busy ? "secretsWorking" : said ? "secretsAgain" : "secretsCodeDo")}
        </button>
      </Shell>
    );

  const waiting = made !== null && what === "passphrase";
  return (
    <Shell back={back} heading={what === "passphrase" ? "secretsPassphraseTitle" : "secretsCodeTitle"}>
      <p class="lead">{t(what === "passphrase" ? "secretsPassphraseLead" : "secretsCodeLead")}</p>
      <form class="panel" onSubmit={start} noValidate>
        <SecretField key={byCode ? "code" : "passphrase"} id="secret-now" label={byCode ? "secretsCurrentCode" : "secretsCurrent"} value={typed} onInput={setTyped} autoComplete={byCode ? "off" : "current-password"} plain={byCode} invalid={said !== null && !waiting && !isWeak(said.key) && said.key !== "mismatch"} disabled={busy || waiting} />
        <button type="button" class="link-btn" onClick={swap} disabled={busy || waiting}>
          {t(byCode ? "usePassphrase" : "useCode")}
        </button>
        {what === "passphrase" && (
          <>
            <SecretField id="secret-new" label="secretsNew" value={first} onInput={(typed) => (setFirst(typed), forgetOwn())} autoComplete="new-password" invalid={isWeak(said?.key)} describedBy="secret-new-hint" disabled={busy || waiting} />
            <PassphraseGauge id="secret-new-hint" text={first} told={isWeak(said?.key)} />
            <SecretField id="secret-again" label="passphraseAgain" value={second} onInput={(typed) => (setSecond(typed), forgetOwn())} autoComplete="new-password" invalid={said?.key === "mismatch"} disabled={busy || waiting} />
            <Matches first={first} second={second} />
          </>
        )}
        {problem}
        {lockedOut ? (
          <button type="button" class="btn btn-primary btn-block" onClick={locked}>
            {t("secretsOpenAgain")}
          </button>
        ) : (
          <button type="submit" class="btn btn-primary btn-block" disabled={busy || (!waiting && (!typed || (what === "passphrase" && (!first || !second))))}>
            {t(busy ? (what === "passphrase" ? "secretsWorking" : "secretsMaking") : waiting ? "secretsAgain" : what === "passphrase" ? "secretsPassphraseDo" : "secretsCodeMake")}
          </button>
        )}
      </form>
    </Shell>
  );
}
