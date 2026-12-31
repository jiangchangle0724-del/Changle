// 隐私说明 (/tuan/privacy): what's counted, what's kept and for how long, and how to stop it.
import { came } from "../came";
import { t, type Key } from "../i18n";
import { TopBar, useLang, useTitle } from "./common";

const SAYS: readonly Key[] = ["privacyCount", "privacyOrders", "privacySeen", "privacyWords", "privacyOwn", "privacyPhotos", "privacyCustom", "privacyTalk", "privacyTold", "privacyDoor", "privacyRun", "privacyPresent", "privacyParty", "privacyWait", "privacyPromo", "privacyKeep", "privacyFaults", "privacyCookie", "privacyStop"];

export function Privacy() {
  useLang();
  useTitle(t("privacyTitle"));
  return (
    <div class="page page-room page-mid">
      <TopBar />
      <section class="panel">
        <h1>{t("privacyTitle")}</h1>
        {SAYS.map((key) => (
          <p key={key}>{t(key)}</p>
        ))}
        <a class="link-btn" href="mailto:jiangchangle0724@gmail.com">
          jiangchangle0724@gmail.com
        </a>
      </section>
    </div>
  );
}

came("privacy", { Privacy });
