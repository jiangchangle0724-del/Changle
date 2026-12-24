// An address with nothing at it: no such page, shop or group buy. What may have gone wrong, and where to go on.
import { BASE } from "../../base";
import { t } from "../i18n";
import { EmptyArt, TopBar, useLang, useTitle } from "./common";

export function Nowhere({ title, line }: { title: string; line: string }) {
  return (
    <div class="page page-room page-mid">
      <TopBar />
      <div class="empty">
        <EmptyArt />
        <h1>{title}</h1>
        <p>{line}</p>
        <div class="row">
          <a class="btn btn-primary" href={`${BASE}/`}>
            {t("toLook")}
          </a>
          <a class="btn btn-quiet" href={`${BASE}/shops`}>
            {t("tabShops")}
          </a>
        </div>
      </div>
    </div>
  );
}

export function NotFound() {
  useLang();
  useTitle(t("notFoundTitle"));
  return <Nowhere title={t("notFoundTitle")} line={t("notFoundBody")} />;
}
