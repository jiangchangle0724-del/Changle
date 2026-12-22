import { useEffect } from "react";
import { Clock3, Coins, Scale, type LucideIcon } from "lucide-react";
import type { T } from "../i18n";
import { launchTile, useToolTaps, warmTools } from "../lib/launch";
import "../lib/launch.css";
import { useStore } from "../store";
import { Tile } from "../ui/Tile";
import { TOOLS, type ToolId } from "./ids";
import { FinanceCard } from "./FinanceCard";
import { loadSplit, Split as SplitCard } from "./Split";
import { Suibian } from "./Suibian";
import { Tuan } from "./Tuan";
import { WhatsOn } from "./WhatsOn";
import { When as WhenCard, WHEN_ON_TAB } from "./When";
// the tools' styles come with the tab, not with the home page
import "../styles/tools.css";
// a tool's page comes in the same file as the tab (one download for both, and none on the home page)
export { ToolPage } from "./ToolPage";

// The home turntable imports URLs from these two cards. Bind the launcher here to keep it in the tab chunk.
const When = () => <WhenCard launch={launchTile} />;
const Split = () => <SplitCard launch={launchTile} />;

/** The tools that open on a page of their own: their cards say what they do in one line. */
const ON_A_PAGE: { id: ToolId; icon: LucideIcon; line: T }[] = [
  {
    id: "currency",
    icon: Coins,
    line: { zh: "加元、人民币、美元、港元，实时一起换算", en: "Dollars, yuan and more, converted together at live rates." },
  },
  {
    id: "clock",
    icon: Clock3,
    line: { zh: "各地现在几点，拖一下尺子一起变", en: "The time in every city. Slide the ruler and they all move." },
  },
  {
    id: "price",
    icon: Scale,
    line: { zh: "两样东西，看一眼就知道买哪个；斤、磅、公斤也能换", en: "Two price tags, one answer. And any price per kg, lb or jin." },
  },
];

/**
 * Everyday tools, each a card in a tool's amber: when to meet (约时间, at /when; its card follows
 * `WHEN_ON_TAB`), what's on around town (玩什么, at /go), where to eat (随便, at /eat), group buys
 * (跟一单, at /tuan), a trip's bills (两清, at /split), one's own money (心里有数, at /tools/finance), and money,
 * time across cities and price per unit,
 * which open on a page of their own (/tools/currency, /tools/clock, /tools/price; ToolPage.tsx).
 */
export function ToolsTab() {
  const { lang } = useStore();
  useEffect(() => warmTools(loadSplit), []);
  const taps = useToolTaps();
  return (
    <div className="tools" {...taps}>
      {WHEN_ON_TAB && <When />}
      <WhatsOn />
      <Suibian />
      <Tuan />
      <Split />
      <FinanceCard />
      {ON_A_PAGE.map((t) => (
        <Tile key={t.id} {...launchTile(t.id, TOOLS[t.id], t.icon)} lang={lang} category="tool" line={t.line[lang]} href={`/tools/${t.id}`} />
      ))}
    </div>
  );
}
