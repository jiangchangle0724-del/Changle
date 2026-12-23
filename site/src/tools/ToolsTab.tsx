import { useEffect } from "react";
import { Clock3, Coins, Scale, type LucideIcon } from "lucide-react";
import type { T } from "../i18n";
import { launchTile, useToolTaps, warmTools } from "../lib/launch";
import "../lib/launch.css";
import { useStore } from "../store";
import { Tile } from "../ui/Tile";
import { TOOLS, type ToolId } from "./ids";
import { FinanceCard } from "./FinanceCard";
import { useGlance } from "./glance";
import { JianCard } from "./JianCard";
import { loadSplit, Split as SplitCard } from "./Split";
import { Suibian } from "./Suibian";
import { Tuan } from "./Tuan";
import { WhatsOn } from "./WhatsOn";
import { When as WhenCard, WHEN_ON_TAB } from "./When";
// the tools' styles come with the tab, not with the home page
import "../styles/tools.css";
import { loadPrice, loadTool } from "./ToolPage";
// the frame of a tool's page comes in the same file as the tab; each tool itself is a file of its own, got ready once the tab has settled
export { ToolPage } from "./ToolPage";
const loadPages = () => Promise.allSettled([loadSplit(), loadTool.clock(), loadTool.currency(), loadPrice()]);

// The home turntable imports URLs from these two cards. Bind the launcher here to keep it in the tab chunk.
const When = () => <WhenCard launch={launchTile} />;
const Split = () => <SplitCard launch={launchTile} />;

/** The tools that open on a page of their own: their cards say something of the moment (glance.ts), or what they do. */
const ON_A_PAGE: { id: ToolId; icon: LucideIcon; line: T; /** a day it stops being marked 新 */ newUntil?: string }[] = [
  {
    id: "currency",
    icon: Coins,
    line: { zh: "加元、人民币、美元，按几下就换好", en: "Dollars, yuan and more at live rates" },
  },
  {
    id: "clock",
    icon: Clock3,
    line: { zh: "每个城市一扇窗，看那边天亮没亮", en: "A window on every city's sky" },
  },
  {
    id: "price",
    icon: Scale,
    line: { zh: "买哪个更划算，看一眼就知道；常买的还能记最低价", en: "Which one's the better buy, and is that sale a real one?" },
    newUntil: "2027-01-21",
  },
];

/**
 * Everyday tools, each a card in a tool's amber: when to meet (约时间, at /when; its card follows
 * `WHEN_ON_TAB`), what's on around town (玩什么, at /go), where to eat (随便, at /eat), group buys
 * (跟一单, at /tuan), a trip's bills (两清, at /split), one's own money (心里有数, at /tools/finance), a mountain
 * of one's own and a birth chart (见山, at jian.changle.ca), and money, time across cities and price per unit,
 * which open on a page of their own (/tools/currency, /tools/clock, /tools/price; ToolPage.tsx).
 */
export function ToolsTab() {
  const { lang } = useStore();
  useEffect(() => warmTools(loadPages), []);
  const taps = useToolTaps();
  const glance = useGlance(lang);
  return (
    <div className="tools" {...taps}>
      {WHEN_ON_TAB && <When />}
      <WhatsOn />
      <Suibian />
      <Tuan />
      <Split />
      <FinanceCard />
      <JianCard />
      {ON_A_PAGE.map((t) => (
        <Tile key={t.id} {...launchTile(t.id, TOOLS[t.id], t.icon)} lang={lang} category="tool" isNew={!!t.newUntil && new Date().toISOString().slice(0, 10) < t.newUntil} line={glance[t.id] ?? t.line[lang]} href={`/tools/${t.id}`} />
      ))}
    </div>
  );
}
