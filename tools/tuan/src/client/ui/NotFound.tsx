// An address with nothing at it.
import { BASE } from "../../base";
import { t } from "../i18n";
import { TopBar, useLang, useTitle } from "./common";

export function NotFound() {
  useLang();
  useTitle(t("notFoundTitle"));
  return (
    <div class="page page-room page-mid">
      <TopBar />
      <div class="empty">
        <h1>{t("notFoundTitle")}</h1>
        <p>{t("notFoundBody")}</p>
        <a class="btn btn-quiet" href={`${BASE}/`}>
          {t("brand")}
        </a>
      </div>
    </div>
  );
}
