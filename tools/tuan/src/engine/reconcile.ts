import { ORDER_LENGTH } from "./ids";

/** The pasted text is cut at this many characters, and at most this many notices are read out of it. */
export const PASTE_MAX = 60_000;
export const NOTICES_MAX = 200;
/** A line is read this far: no line of a notice is longer, and a paste with no line breaks can't keep the phone busy. */
export const LINE_MAX = 1_000;

/** One payment notice read out of the pasted text. */
export interface Notice {
  /** cents received, or null when the text gave no amount */
  amount: number | null;
  /** who sent it, as the bank wrote it ("" when it couldn't be read), 40 characters at most */
  name: string;
  /** the sender's message ("" when there was none or it couldn't be read), 80 characters at most */
  memo: string;
  /** the bank's reference number, as written ("" for none) */
  ref: string;
  /** the shop's order codes found in it, upper case, in the order found, each once */
  codes: string[];
}

/** One of the shop's orders, as far as matching needs it. */
export interface OpenOrder {
  code: string;
  /** the buyer's name on the order */
  name: string;
  /** cents it comes to */
  due: number;
  state: "unpaid" | "paid" | "cancelled";
}

export type MatchKind = "sure" | "look" | "already" | "cancelled" | "twice" | "none";
export type LookWhy = "amount" | "noamount" | "name" | "only";

export interface Match {
  kind: MatchKind;
  /** which notice: its place in the list given */
  notice: number;
  /** the order's code, or null for none */
  code: string | null;
  /** look: why it needs a look */
  why?: LookWhy;
  /** sure, and look by its code: how many unpaid orders this notice pays together (1 for one) */
  together?: number;
  /** none: how many unpaid orders come to the notice's amount */
  same?: number;
}

// Search marked amounts first. Keep the decimal digits separate from the dollars.
const marked = /(?:\$|\bCAD\b)\s*-?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?!\d|\.\d)|(?<![\d.])(\d{1,3}(?:[ ,]\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(?:\$(?!\d)|CAD\b(?!\s*\d))/i;
const bare = /(?<![^ \t,;"'(|=:])-?(\d{1,3}(?:[ ,]\d{3})+|\d+)[.,](\d{2})(?=$|[ \t,;"')|])/;

export function amountOn(line: string): number | null {
  const m = marked.exec(line) ?? bare.exec(line);
  if (!m) return null;
  const before = line.slice(0, m.index);
  const after = line.slice(m.index + m[0].length).trimStart();
  // (a minus right against the money, "-$6.00", "-CA$6.00"; not a dash set apart in a description, "RECEIVED - $45.00")
  const prefix = m[0].startsWith("$") ? before.replace(/(?:CAD|CA|C)$/i, "") : before;
  if (m[0].includes("-") || prefix.endsWith("-") ||
      (prefix.trimEnd().endsWith("(") && after.startsWith(")"))) return null;
  const dollars = (m[1] ?? m[3]).replace(/[ ,]/g, "");
  const cents = Number(dollars + (m[2] ?? m[4] ?? "").padEnd(2, "0"));
  return cents > 0 && cents <= 10_000_000 ? cents : null;
}

const message = /^(?:message|memo|note|备注|留言)\s*:\s*(.*)$/i;
const reference = /\b(?:reference number|reference|ref|numéro de référence)[.#:\s]+([a-z0-9]{6,})/i;

function marker(line: string) {
  if (/e-transfer *:|virement interac *:/i.test(line)) return "subject";
  if (/^(?:(?:hi|hello|dear|bonjour|salut)[ ,]|你好|您好)/i.test(line)) return "greeting";
  if (/^(?:funds deposited|your funds await)!?$/i.test(line)) return "headline";
  if (/sent you|you've received|you have received|vous a envoyé|vous avez reçu/i.test(line)) return "sentence";
  return "";
}

const names = [
  /\bfrom (.+?) (?:and it has been|and the money|has been automatically)/i,
  /(?:^|[:,!?])([^:,!?]+?) (?:has )?sent you/i,
  /\bde (.+?) et les fonds/i,
  /(?:^|[:,!?])([^:,!?]+?) vous a envoyé/i,
  /^(?:sent from|from|sender|expéditeur|de|发件人|付款人|汇款人)\s*:(.+)/i,
  /\b(?:(?:received|recd|rcvd|reçu|recu)\b(?: +(?:from|de)\b)?|from\b) *[-:]? *([\p{L} '.-]+)/iu,
];

function sender(line: string): string {
  for (const pattern of names) {
    const raw = pattern.exec(line)?.[1];
    const name = raw?.replace(/\s+/g, " ").replace(/^[- :,.;"'()]+|[- :,.;"'()]+$/g, "");
    if (name) return name.slice(0, 40);
  }
  return "";
}

export function readNotices(text: string, known: ReadonlySet<string>): Notice[] {
  const tidy = text.slice(0, PASTE_MAX).normalize("NFKC").replace(/[’‘]/g, "'");
  let pending = false;
  const lines = tidy.split(/\r\n?|\n/).map(s => s.slice(0, LINE_MAX).trim()).filter(Boolean).map(line => {
    const label = message.exec(line)?.[1];
    const isMessage = pending || label !== undefined;
    pending = label === "";
    return { line, label, isMessage, start: isMessage ? "" : marker(line), amount: amountOn(line) };
  });
  const email = lines.some(row => row.start);
  const groups: (typeof lines)[] = [];
  const seen = new Set<string>();
  for (const row of lines) {
    // An empty marker records that the body has begun.
    const split = email
      ? !groups.length || (row.start && (seen.has("") || seen.has(row.start)))
      : row.amount !== null;
    if (split) {
      groups.push([]);
      seen.clear();
    }
    seen.add(row.start);
    groups.at(-1)?.push(row);
  }

  const notices: Notice[] = [];
  const refs = new Set<string>();
  for (const group of groups) {
    const codes = new Set<string>();
    const notice: Notice = { amount: null, name: "", memo: "", ref: "", codes: [] };
    for (const [i, row] of group.entries()) {
      notice.amount ??= row.amount;
      if (!row.isMessage && !notice.name) notice.name = sender(row.line);
      if (row.label !== undefined && !notice.memo) {
        notice.memo = (row.label || group[i + 1]?.line || "").slice(0, 80);
      }
      const content = row.line.replace(reference, (_, ref: string) => {
        notice.ref ||= ref;
        return " ";
      });
      for (const run of content.toUpperCase().match(/[A-Z0-9]+/g) ?? []) {
        if (run.length > 12) continue;
        for (let j = 0; j <= run.length - ORDER_LENGTH; j++) {
          const code = run.slice(j, j + ORDER_LENGTH);
          if (known.has(code)) codes.add(code);
        }
      }
    }
    if (!notice.amount && !notice.name && !codes.size) continue;
    if (notice.ref && refs.has(notice.ref)) continue;
    if (notice.ref) refs.add(notice.ref);
    notice.codes = [...codes];
    notices.push(notice);
    if (notices.length === NOTICES_MAX) break;
  }
  return notices;
}

function words(name: string): string[] {
  return name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/\p{L}{2,}/gu) ?? [];
}

export function nameAlike(a: string, b: string): boolean {
  const left = new Set(words(a));
  return words(b).some(word => left.has(word));
}

export function matchNotices(notices: readonly Notice[], orders: readonly OpenOrder[]): Match[] {
  const byCode = new Map<string, OpenOrder>();
  for (const order of orders) {
    if (!byCode.has(order.code)) byCode.set(order.code, order);
  }
  const unclaimed = new Set([...byCode.values()].filter(o => o.state === "unpaid"));
  const results: Match[][] = notices.map(() => []);

  // Reserve explicit codes before considering any amount-only candidates.
  notices.forEach(({ codes, amount }, notice) => {
    const named = codes.flatMap(code => byCode.get(code) ?? []);
    const paying = named.filter(o => unclaimed.has(o));
    const total = paying.reduce((sum, o) => sum + o.due, 0);
    const together = paying.length;
    results[notice] = named.map((order): Match => {
      const { code, state } = order;
      const base = { notice, code };
      if (state === "paid") return { ...base, kind: "already" };
      if (state === "cancelled") return { ...base, kind: "cancelled" };
      if (!unclaimed.delete(order)) return { ...base, kind: "twice" };
      if (amount === total) return { ...base, kind: "sure", together };
      return { ...base, kind: "look", together, why: amount === null ? "noamount" : "amount" };
    });
  });

  notices.forEach(({ amount, name }, notice) => {
    if (results[notice].length) return;
    const candidates = [...unclaimed].filter(o => o.due === amount);
    const alike = candidates.filter(o => nameAlike(name, o.name));
    const chosen = alike.length === 1 ? alike[0] : candidates.length === 1 ? candidates[0] : null;
    if (chosen) {
      unclaimed.delete(chosen);
      results[notice].push({ notice, code: chosen.code, kind: "look", why: alike.length ? "name" : "only" });
    } else {
      results[notice].push({ notice, code: null, kind: "none", same: candidates.length });
    }
  });
  return results.flat();
}
