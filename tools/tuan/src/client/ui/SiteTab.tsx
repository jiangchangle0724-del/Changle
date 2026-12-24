// 站长 (T81), of 商家后台's places (Desk.tsx): the site's owner alone. What to do first (Owner.tsx's
// FirstThings), the shops asking to open (Review.tsx), 帮人开店 (Give.tsx), and the panel that sets shops up by hand.
import { useRef } from "preact/hooks";
import type { MyHome } from "../../api";
import { t } from "../i18n";
import { Desk } from "./Desk";
import { GivePanel } from "./Give";
import { FirstThings, OwnerPanel } from "./Owner";
import { Review } from "./Review";

export function SiteTab() {
  const focusNext = useRef(false);
  const site = (home: MyHome, load: () => Promise<void>, loading: boolean) => (
    <>
      <FirstThings home={home} loading={loading} focusNext={focusNext} />
      {!!home.applications?.length && (
        <Review
          applications={home.applications}
          loading={loading}
          onChange={(decided) => {
            focusNext.current = !!decided;
            void load();
          }}
        />
      )}
      <GivePanel home={home} />
      <OwnerPanel home={home} onChange={() => void load()} />
    </>
  );
  return (
    <Desk at="site" title={t("wbSite")} without={site}>
      {({ home, load, loading }) => site(home, load, loading)}
    </Desk>
  );
}
