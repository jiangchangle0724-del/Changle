// 站长 (T81), of 商家后台's places (Desk.tsx): the site's owner alone. What to do first (Owner.tsx's
// FirstThings), what broke (Faults.tsx), the shops asking to open (Review.tsx), 帮人开店 (Give.tsx), what's promoted
// (Promos.tsx), and the panel that sets shops up by hand.
import { useEffect, useRef, useState } from "preact/hooks";
import type { MyHome, OwnerTasks, PromosPage } from "../../api";
import type { FaultSeen } from "../../engine/faults";
import type { ReportSeen } from "../../engine/reports";
import { getFaults, getPromos, getReports, session } from "../api";
import { useLookAgain } from "../back";
import { t } from "../i18n";
import { Skeleton } from "./common";
import { Desk } from "./Desk";
import { Faults } from "./Faults";
import { GivePanel } from "./Give";
import { FirstThings, OwnerPanel } from "./Owner";
import { Promos } from "./Promos";
import { Reports } from "./Reports";
import { Review } from "./Review";

/** What's read for it, each by itself; and how long the page waits for all of them. */
type Part = "tasks" | "reports" | "faults" | "promos";
const LONG_MS = 4000;
/** As they were read last, by this sign-in, for as long as the document is open: come back to, the page is whole at once. */
interface Last {
  of: string | null;
  tasks: OwnerTasks | null;
  reports: ReportSeen[] | null;
  faults: FaultSeen[] | null;
  promos: PromosPage | null;
}
let last: Last | null = null;

export function SiteTab() {
  const focusNext = useRef(false);
  const [now, setNow] = useState<Last>(() => (last?.of === session() ? last : { of: session(), tasks: null, reports: null, faults: null, promos: null }));
  const { tasks, reports, faults, promos } = now;
  const came = (part: Partial<Last>) => setNow((had) => (last = { ...had, ...part }));
  // (drawn once all of it is in, or has had its time: 有人反映 came over 帮人开一家店 a moment later, with 先停掉这家店 where
  // 开一家 had just been, T220)
  const [waits, setWaits] = useState<ReadonlySet<Part>>(() => new Set((["tasks", "reports", "faults", "promos"] as const).filter((part) => !now[part])));
  const isIn = (part: Part) => setWaits((had) => (had.has(part) ? new Set([...had].filter((one) => one !== part)) : had));
  const read = () => {
    void getReports().then(({ reports }) => came({ reports }), () => undefined).then(() => isIn("reports"));
    void getFaults().then(({ faults }) => came({ faults }), () => undefined).then(() => isIn("faults"));
    void getPromos().then((promos) => came({ promos }), () => undefined).then(() => isIn("promos"));
  };
  useEffect(read, []);
  useEffect(() => {
    const timer = setTimeout(() => setWaits(new Set()), LONG_MS);
    return () => clearTimeout(timer);
  }, []);
  useLookAgain(read);
  const site = (home: MyHome, load: () => Promise<void>, loading: boolean) => (
    <>
      {waits.size > 0 && <Skeleton />}
      <div style={{ display: waits.size ? "none" : "contents" }}>
      <FirstThings home={home} loading={loading} focusNext={focusNext} tasks={tasks} onTasks={(tasks) => (tasks && came({ tasks }), isIn("tasks"))} />
      {!!reports?.length && <Reports reports={reports} onReports={(reports) => came({ reports })} />}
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
      {!!promos?.goods.length && <Promos page={promos} onPage={(promos) => came({ promos })} />}
      <OwnerPanel home={home} onChange={() => void load()} />
      {promos && !promos.goods.length && <p class="hint">{t("adsNone")}</p>}
      {reports && !reports.length && <p class="hint">{t("repNone")}</p>}
      {faults && !faults.length && <p class="hint">{t("faultsNone")}</p>}
      </div>
    </>
  );
  return (
    <Desk at="site" title="wbSite" without={site}>
      {({ home, load, loading }) => site(home, load, loading)}
    </Desk>
  );
}
