// A shop's receipt photographed for 记一笔 (Enter.tsx): the picture as it is read, in the place of the fields it will fill
// in; then, over them, the part of it that says what it came to, and what there is to know before it is kept. Read on
// this device (pictures.ts), and kept nowhere: only what the person saves is.
import { useEffect, useState } from "preact/hooks";
import type { Txn } from "../../../src/core/model";
import { endReader } from "../../../src/web/readerload";
import { t } from "../i18n";
import { amountText, Note, todayHere } from "./common";
import { merchantText } from "./MerchantName";
import { dayText } from "./meters";
import { readReceipt, type ReceiptRead, type Went } from "./pictures";
import { ShotsReading, Strip } from "./Shots";

/** What a picture gave, or why it gave nothing. */
export type Read = ReceiptRead;

/** `read`: what it gave, once it has; `held`: a line that is here already and is as much. */
export function Receipt({ file, usual, read, held, currency, filled, done, stop }: {
  file: File; usual: string; read: Read | null; held?: Pick<Txn, "description" | "posted" | "amount"> | undefined; currency: string; /** there is an amount now */ filled?: boolean; done: (read: Read) => void; stop: () => void;
}) {
  return read ? <Said read={read} held={held} currency={currency} filled={!!filled} /> : <Reading file={file} usual={usual} done={done} stop={stop} />;
}

function Reading({ file, usual, done, stop }: { file: File; usual: string; done: (read: Read) => void; stop: () => void }) {
  const [now, setNow] = useState<Went | null>(null);
  useEffect(() => {
    let here = true;
    const reading = readReceipt(file, usual, () => here, setNow);
    void reading.done.then((read) => { if (here && read) done(read); });
    return () => { here = false; reading.stop(); endReader(); };
  }, [file]);
  return <ShotsReading now={now} stop={stop} />;
}

function Said({ read, held, currency, filled }: { read: Read; held?: Pick<Txn, "description" | "posted" | "amount"> | undefined; currency: string; filled: boolean }) {
  if ("why" in read) return <Note tone="warn">{t(read.why === "no-receipt" ? "receiptNone" : "receiptUnread")}</Note>;
  const { receipt: { where, paid, total, currency: said } } = read, other = total !== undefined && said !== undefined && said !== currency;
  return <div class="receipt">
    {where && <Strip files={[read.file]} where={where} />}
    {total === undefined ? <Note tone="warn">{t("receiptNoTotal")}</Note> : where?.unsure && <Note tone="warn">{t("receiptDoubt")}</Note>}
    {held ? <Note tone="done">{t("receiptHeld", { name: merchantText(held.description), amount: amountText(Math.abs(held.amount), currency), day: dayText(held.posted, todayHere()) })}</Note>
      : <p class="hint" role="status">{other && <>{t(filled ? "receiptOther" : "receiptOtherOnly", { amount: amountText(total, said) })} </>}{t(paid === "card" ? "receiptCard" : "receiptFilled")}</p>}
  </div>;
}
