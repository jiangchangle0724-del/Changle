// 站长 (T81), of 商家后台's places (Desk.tsx): the site's owner alone. What to do first (Owner.tsx's
// FirstThings), what broke (Faults.tsx), the shops asking to open (Review.tsx), 帮人开店 (Give.tsx), and the panel that sets
// shops up by hand.
import { useEffect, useRef, useState } from "preact/hooks";
import type { MyHome } from "../../api";
import type { FaultSeen } from "../../engine/faults";
import { getFaults } from "../api";
import { t } from "../i18n";
import { Desk } from "./Desk";
import { Faults } from "./Faults";
import { GivePanel } from "./Give";
import { FirstThings, OwnerPanel } from "./Owner";
import { Review } from "./Review";

export function SiteTab() {
  const focusNext = useRef(false);
  const [faults, setFaults] = useState<FaultSeen[] | null>(null);
  useEffect(() => void getFaults().then((page) => setFaults(page.faults), () => undefined), []);
  const site = (home: MyHome, load: () => Promise<void>, loading: boolean) => (
    <>
      <FirstThings home={home} loading={loading} focusNext={focusNext} />
      {!!faults?.length && <Faults faults={faults} />}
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
      {faults && !faults.length && <p class="hint">{t("faultsNone")}</p>}
    </>
  );
  return (
    <Desk at="site" title={t("wbSite")} without={site}>
      {({ home, load, loading }) => site(home, load, loading)}
    </Desk>
  );
}
