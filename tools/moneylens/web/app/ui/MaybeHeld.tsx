// A new account that may be one the person has (src/app/whose.ts): it says why, and each answer is one press. Beside one
// statement being looked at (Import.tsx), and over an account's statements in a list (Many.tsx), once for all of them.
import { NEW, type Target } from "../../../src/app/batch";
import { t } from "../i18n";
import { heldName } from "./MerchantName";
import { parted } from "./sentence";

/** `say`: the account it is, by its id, or `NEW`. */
export function MaybeHeld({ target, say }: { target: Target; say: (into: string) => void }) {
  if (!("fresh" in target) || !target.maybe?.length) return null;
  const [first] = target.maybe, renewed = target.because === "renewed", said = renewed ? t(first!.kind === "credit" ? "importRenewed" : "importOtherNumber", { name: heldName(first!.name) }) : t("importMaybe");
  return (
    <div class="import-maybe" role="group" aria-label={said}>
      <p>{parted(said)}</p>
      {target.maybe.slice(0, 4).map((account) => <button type="button" class="btn btn-quiet btn-small" key={account.id} onClick={() => say(account.id)}>{renewed ? t("importSame") : heldName(account.name)}</button>)}
      <button type="button" class="btn btn-quiet btn-small" onClick={() => say(NEW)}>{t("importIsNew")}</button>
    </div>
  );
}
