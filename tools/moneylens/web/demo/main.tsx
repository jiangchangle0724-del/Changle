import { openLedger } from "../../src/app/relationships";
// The demo has its own bundle. Nothing here is imported by the real app's entry.
import { render } from "preact";
import { fillDemo } from "../../src/app/demo";
import { shopsHere } from "../../src/app/shops";
import { newId } from "../../src/core/ids";
import { MemoryCache, MemoryRemote } from "../../src/vault/memory";
import { Demo } from "../app/ui/Demo";
import { Note, todayHere } from "../app/ui/common";
import { t } from "../app/demo-words";
import { setDemoRoom } from "../app/ui/room";
import { holdStill, standalone } from "../app/ui/install";
import { followLetters } from "../app/ui/letters";
import { everyPress } from "../app/ui/press";
import { styled } from "../app/screenStyles";

document.documentElement.toggleAttribute("data-standalone", standalone());
followLetters();
holdStill();
document.documentElement.addEventListener("click", () => {});
everyPress();

const place = (): HTMLElement => {
  const app = document.getElementById("app")!;
  app.textContent = "";
  return app;
};
async function start(): Promise<void> {
  const today = todayHere();
  const vault = { id: newId(), key: await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]) };
  const store = await openLedger(vault, new MemoryCache());
  if (!(await shopsHere())) throw new Error("no shops");
  fillDemo(store, today);
  const remote = Object.assign(new MemoryRemote(vault.id), { signedOut: null, locked: false });
  setDemoRoom({ vault, store, remote, sample: () => new File([
    `Date,Description,Debit,Credit\n${today},灯籽示例店 LANTERNSEED SAMPLE,12.50,\n${today},灯籽示例退款 LANTERNSEED SAMPLE REFUND,,2.00\n`,
  ], "demo-statement.csv", { type: "text/csv" }) });
  await styled();
  render(<Demo vault={vault} store={store} />, place());
}
void start().catch(() => render(<main><Note tone="error">{t("roomBroken")}</Note><p>{t("demoNotice")}</p></main>, place()));
