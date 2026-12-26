// A page that breaks as it's drawn (a fault of ours) says so and offers another try, instead of standing there blank or half
// drawn; and it's told (../oops.ts, T135). Round each page, so the next one starts whole.
import { Component, type ComponentChildren } from "preact";
import { t } from "../i18n";
import { oops } from "../oops";
import { EmptyArt } from "./common";

/** `front`: where this side of the app begins. */
export class Guard extends Component<{ front: string; children: ComponentChildren }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(error: unknown) {
    oops(error);
  }
  render({ front, children }: { front: string; children: ComponentChildren }) {
    if (!this.state.broken) return children;
    return (
      <div class="page page-room page-mid">
        <div class="empty" role="alert">
          <EmptyArt />
          <h1>{t("brokenTitle")}</h1>
          <p>{t("brokenBody")}</p>
          <div class="row">
            <button type="button" class="btn btn-primary" onClick={() => location.reload()}>
              {t("retry")}
            </button>
            {location.pathname !== front && (
              <a class="btn btn-quiet" href={front}>
                {t("brokenFront")}
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
