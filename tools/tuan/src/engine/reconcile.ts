import { ORDER_LENGTH } from "./ids";
import { asSeen } from "./text";

/** The pasted text is cut at this many characters, and at most this many notices are read out of it. */
export const PASTE_MAX = 60_000;
export const NOTICES_MAX = 200;
/** A line is read this far: no line of a notice is longer, and a paste with no line breaks can't keep the phone busy. */
export const LINE_MAX = 1_000;

/** One payment notice read out of the pasted text. */
export interface Notice {
  /** Positive settlement evidence from the bank, never from the sender’s memo. */
  readonly deposited?: boolean;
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
  /** cents they had paid before it was weighed again (T204): only the rest is still to come */
  had?: number;
}

export type MatchKind = "sure" | "look" | "already" | "cancelled" | "twice" | "superseded" | "none";
export type LookWhy = "unconfirmed" | "amount" | "noamount" | "name" | "only" | "mixed";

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

const excluded = /(?:\b(?:balance|bal|available|avail|solde|disponible|fees?|frais|charge)|余额|可用|手续费|费用)[\s:=.]*$/i;
const front = /(?:(?:\bCAD\s*|CA|C)?\$|\bCAD)\s*-?\s*$/i;
const rear = /^\s*(?:\$|CAD\b)(?!\s*-?\s*\d)/i;

// Keep outgoing money distinct from a line with no money, so it can start a discarded row.
function moneyOn(line: string): number | null | "out" {
  // ("$20,7EDCXA" and "$21 899NWS" are an amount and an order's code; "45.00CAD" is one amount)
  const numbers = /(\d{1,3}(?:[ ,]\d{3})+(?!(?!CAD\b)[\da-z])|\d+)(?:[.,](\d{1,2})(?!(?!CAD\b)[\da-z]))?/gi;
  let bare: number | null | "out" | undefined;
  // Hide entire dates, times and phone numbers before deciding which side of CAD to use.
  const text = line.replace(/\d+(?:[-/:]\d+)+/g, "#");
  for (const m of text.matchAll(numbers)) {
    const left = text.slice(0, m.index);
    const right = text.slice(m.index + m[0].length);
    // (more of the same number goes on: a digit, a point and digits, or a comma and digits after a
    // number with no decimals yet; a comma after decimals is the next column, "45.00,1234.56"; letters
    // right behind it make it part of a word, as in the reference "CAd1r796cF8")
    if (/[\d.]$/.test(left) || /^(?:\d|\.\d|(?!CAD\b)[a-z])/i.test(right) || (!m[2] && /^,\d+(?![\da-z])/i.test(right))) continue;
    const prefix = front.exec(left)?.[0] ?? "";
    const suffix = prefix ? "" : rear.exec(right)?.[0] ?? "";
    const before = left.slice(0, left.length - prefix.length);
    const after = right.slice(suffix.length);
    const negative = prefix.includes("-") || before.endsWith("-") ||
      (before.trimEnd().endsWith("(") && after.trimStart().startsWith(")"));
    const context = before.replace(/-$/, "");
    if (excluded.test(before)) continue;
    const cents = Number(m[1].replace(/[ ,]/g, "") + (m[2] ?? "").padEnd(2, "0"));
    const value = negative ? "out" : cents > 0 && cents <= 10_000_000 ? cents : null;
    if (prefix || suffix) return value;
    if (bare === undefined && m[2]?.length === 2 &&
        /(?:^|[ \t,;"'(|=:])$/.test(context) && /^(?:$|[ \t,;"')|])/.test(after)) {
      bare = value;
    }
  }
  return bare ?? null;
}

export function amountOn(line: string): number | null {
  const money = moneyOn(line);
  return money === "out" ? null : money;
}

const message = /^(?:message|memo|note|备注|留言)\s*:\s*(.*)$/i;
// (with a digit in it: "Reference Number" over a number on the next line has none, and "Number" isn't it)
const reference = /\b(?:reference number|reference|ref|numéro de référence)[.#:\s]+(?=[a-z-]*\d)([a-z0-9][a-z0-9-]{4,}[a-z0-9])/gi;
const referenceNext = /^(?:reference number|reference|ref|numéro de référence)[\s.#:]*$/i;
const referenceAlone = /^(?=[a-z-]*\d)[a-z0-9][a-z0-9-]{4,}[a-z0-9]$/i;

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
  // ("You received an e-Transfer of $45.00 from HANNAH MERCER.")
  /\bfrom (\p{L}[\p{L} '.-]*?)(?=\s(?:has|and|was|to|on|for|with|via|in)\b|\s?[(,;:!]|\.\s|\.?$)/iu,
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

// A negative status anywhere in a notice overrides a positive subject or column.
const outgoing = /\b(?:sent(?!\s+(?:you\b|from\s*:))|send\b|transfer\b(?:[^.:]|\.\d){0,60}?\bto (?!(?:your?|me|my|account|acct|chequing|savings)\b)|withdrawal|outgoing|recipient|destinataire|d[ée]bit|retrait|envoi|envoy[ée])|转出|汇出|支出|扣款|借记|已发送|付款给|对方账户|收款方/iu;
const pendingOrReturned = /\b(?:pending|await|waiting|cancel|declin|reject|revers|refund|return|expir|fail|not\b|\w+n't\b|never|will\b|accept|request|attente|annul|refus|rejet|contrepass|rembours|retourn|pas\b|sera\b|accepter)|待|未|取消|拒绝|退回|退款|退还|冲正|撤销|撤回|失败|过期|将于/iu;
const settled = /\b(?:deposited|credited|e-?transfer\s+(?:received|rcvd|recd)|e-?transfer\s*-\s*auto-?deposit|(?:interac\s+)?e-?(?:transfer|trf)\s+dep(?:osit)?(?!\s+(?:is|was|will|pending|request))|virement interac\s+(?:re[cç]u|d[ée]pos[ée])|fonds (?:ont [ée]t[ée] )?(?:d[ée]pos[ée]s|cr[ée]dit[ée]s))(?=$|[^\p{L}])|已(?:经)?(?:到账|入账|存入)|到账成功|入账成功/iu;

function unsettled(line: string): boolean {
  const wording = line.replace(/vous a envoy[ée]|please do not reply/gi, "");
  return outgoing.test(wording) || pendingOrReturned.test(wording);
}

const debit = /^(?:withdrawals?|debits?|débits?|retraits?|支出|借方|转出)$/i;
const credit = /^(?:deposits?|credits?|crédits?|dépôts?|收入|贷方|入账)$/i;

/** Only trust a column when the row fits its header, including quoted CSV fields. */
function columns(line: string, separator: string): string[] {
  const cells = [""];
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === separator) cells.push("");
    else cells[cells.length - 1] += ch;
  }
  return quoted ? [] : cells.map(cell => cell.trim());
}

/** "已转 32.5 P3N8WD", "K7M2QX 45刀": how much, in a line somebody wrote by hand beside an order's code. */
const byHand = /(?:(?<![\w.#$*-])(\d{1,5}\.\d{1,2})(?![\w.])|(?:转(?:了|账|帐)?|轉(?:了|帳)?|付了?|(?<![a-z])(?:paid|sent)) ?(\d{1,5})(?![\w.%]| ?[份袋盒个個])|(?<![\w.#$*-])(\d{1,5}(?:\.\d{1,2})?) ?(?:刀|块|塊|元|加币))/i;
function saidByHand(line: string): number | null {
  const said = byHand.exec(line.replace(/\d+(?:[-/:]\d+)+/g, "#"))?.slice(1).find(Boolean);
  const cents = Math.round(Number(said ?? 0) * 100);
  return cents > 0 && cents <= 10_000_000 ? cents : null;
}

/** The shop's order codes in a line, each once. */
function codesIn(line: string, known: ReadonlySet<string>): string[] {
  const codes = new Set<string>();
  for (const run of line.toUpperCase().match(/[A-Z0-9]+/g) ?? [])
    for (let j = 0; run.length <= 12 && j <= run.length - ORDER_LENGTH; j++) if (known.has(run.slice(j, j + ORDER_LENGTH))) codes.add(run.slice(j, j + ORDER_LENGTH));
  return [...codes];
}

export function readNotices(text: string, known: ReadonlySet<string>): Notice[] {
  const tidy = asSeen(text.slice(0, PASTE_MAX)).normalize("NFKC").replace(/[’‘]/g, "'");
  let pending = false;
  let before = "";
  let header: { separator: string; size: number; incoming: number; outgoing: number } | undefined;
  const lines = tidy.split(/\r\n?|\n/).map(s => s.slice(0, LINE_MAX).trim()).filter(Boolean).map(line => {
    const label = message.exec(line)?.[1];
    const isMessage = pending || label !== undefined;
    pending = label === "";
    // (a bank's reference may have "CAD" and digits in it, and an order's code nothing but digits)
    const isReference = referenceAlone.test(line) && referenceNext.test(before);
    before = line;
    const said = line.replace(reference, " ");
    const codes = isReference ? [] : codesIn(said, known);
    const rest = codes.reduce((left, code) => left.replace(new RegExp(code, "gi"), " # "), said);
    let amount = isMessage || isReference ? null : moneyOn(rest);
    // A memo can contradict the bank but can never prove a deposit.
    let blocked = amount === "out" || unsettled(line);
    let deposited = !isMessage && settled.test(line.split(/\b(?:message|memo|note)\s*:|备注:|留言:/i, 1)[0]);
    if (!isMessage && /[,\t;|]/.test(line)) {
      const separator = line.match(/[\t;|]/)?.[0] ?? ",";
      const cells = columns(line, separator);
      const incoming = cells.findIndex(cell => credit.test(cell));
      const outgoing = cells.findIndex(cell => debit.test(cell));
      if (amount === null && (incoming >= 0 || outgoing >= 0)) {
        header = { separator, size: cells.length, incoming, outgoing };
      } else if (header && header.separator === separator) {
        const fits = cells.length === header.size;
        const paid = fits ? cells[header.incoming] : "";
        const spent = fits ? cells[header.outgoing] : "";
        if (spent || !paid) blocked = true;
        if (paid || spent) amount = moneyOn(spent || paid);
        deposited = !!paid && typeof amount === "number";
      }
    }
    return {
      blocked, deposited, line, label, start: isMessage ? "" : marker(line),
      name: isMessage ? "" : sender(line),
      amount, codes, rest,
    };
  });
  const email = lines.some(row => row.start);
  // (a line written by hand, or WeChat's: an order's code, with or without what was paid)
  if (!email) for (const row of lines) if (row.amount === null && row.codes.length && row.label === undefined) row.amount = saidByHand(row.rest);
  const groups: { rows: typeof lines; amounts: Set<number>; codes: Set<string>; name: string }[] = [];
  const seen = new Set<string>();
  let group: (typeof groups)[number] | undefined;
  let pastSentence = false;
  /** under a row of money going out */
  let out = false;
  for (const row of lines) {
    const { start, amount, name } = row;
    if (!email && amount === "out") {
      // Ignore this row and its continuations until another deposit starts.
      group = undefined;
      out = true;
      continue;
    }
    const differentAmount = group && typeof amount === "number" &&
      group.amounts.size > 0 && !group.amounts.has(amount);
    const differentName = name && group?.name && !nameAlike(group.name, name);
    const bankRow = amount !== null && (row.deposited || row.blocked) && !start;
    const split = email
      ? !group || (group.amounts.size > 0 && (bankRow || start === "subject")) ||
        (start && (seen.has(start) || pastSentence || differentAmount || differentName))
      // (what was paid may stand under the code it's for; and another order's code is another payment)
      : amount !== null ? !group || group.amounts.size > 0 || group.codes.size === 0
        : row.codes.length > 0 && !out && (!group || (group.codes.size > 0 && !row.codes.some(code => group!.codes.has(code))));
    if (amount !== null) out = false;
    if (split) {
      group = { rows: [], amounts: new Set(), codes: new Set(), name: "" };
      groups.push(group);
      seen.clear();
      pastSentence = false;
    }
    if (!group) continue;
    if (start) seen.add(start);
    else if (seen.has("sentence")) pastSentence = true;
    if (typeof amount === "number") group.amounts.add(amount);
    group.name ||= name;
    for (const code of row.codes) group.codes.add(code);
    group.rows.push(row);
  }

  const notices: Notice[] = [];
  const refs = new Set<string>();
  for (const { rows: group, amounts, codes, name } of groups) {
    const amount = amounts.size === 1 ? [...amounts][0] : null;
    const deposited = group.some(row => row.deposited) && !group.some(row => row.blocked);
    const notice: Notice = { amount, name, memo: "", ref: "", codes: [] };
    // Settlement is local to the parsed notice. Copying its public fields must not copy approval.
    if (deposited) Object.defineProperty(notice, "deposited", { value: true });
    for (const [i, row] of group.entries()) {
      if (row.label !== undefined && !notice.memo) {
        notice.memo = (row.label || group[i + 1]?.line || "").slice(0, 80);
      }
      if (i > 0 && referenceNext.test(group[i - 1].line) && referenceAlone.test(row.line)) notice.ref ||= row.line;
      for (const [, ref] of row.line.matchAll(reference)) notice.ref ||= ref;
    }
    if (!notice.amount && !notice.name && !codes.size) continue;
    // A pending email and its later settlement share the bank reference.
    if (notice.ref) {
      const key = String(deposited) + ":" + notice.ref;
      if (refs.has(key)) continue;
      refs.add(key);
    }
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

export function matchNotices(notices: readonly Notice[], all: readonly OpenOrder[]): Match[] {
  const orders = all.map((one): OpenOrder => one.had === undefined || one.state !== "unpaid" ? one : one.had >= one.due ? { ...one, state: "paid" } : { ...one, due: one.due - one.had });
  const byCode = new Map<string, OpenOrder>();
  const ambiguous = new Set<string>();
  for (const order of orders) {
    if (byCode.has(order.code)) ambiguous.add(order.code);
    if (!byCode.has(order.code)) byCode.set(order.code, order);
  }
  const unclaimed = new Set([...byCode.values()].filter(o => o.state === "unpaid"));
  const results: Match[][] = notices.map(() => []);

  // Reserve exact deposits first, without changing display order. An earlier pending
  // email cannot claim the order or present a second checkbox for the same code.
  const coded = notices.map(({ codes, amount, deposited }, notice) => {
    const named = codes.flatMap(code => byCode.get(code) ?? []);
    const confirmed = !!deposited && named.length > 0 && named.length === codes.length &&
      named.every(o => o.state === "unpaid" && !ambiguous.has(o.code)) &&
      amount === named.reduce((sum, o) => sum + o.due, 0);
    return { named, amount, notice, confirmed, deposited };
  });
  const settledCodes = new Set<string>();
  coded.sort((a, b) => Number(b.confirmed) - Number(a.confirmed));
  for (const { named, amount, notice, confirmed, deposited } of coded) {
    const paying = named.filter(o => unclaimed.has(o));
    const total = paying.reduce((sum, o) => sum + o.due, 0);
    const together = paying.length;
    results[notice] = named.map((order): Match => {
      const { code, state } = order;
      const base = { notice, code };
      if (state === "paid") return { ...base, kind: "already" };
      if (state === "cancelled") return { ...base, kind: "cancelled" };
      if (!deposited && settledCodes.has(code)) return { ...base, kind: "superseded" };
      if (!unclaimed.delete(order)) return { ...base, kind: "twice" };
      if (amount === total && named.length > together) return { ...base, kind: "look", together, why: "mixed" };
      if (amount === total && !confirmed) {
        return { ...base, kind: "look", together, why: "unconfirmed" };
      }
      if (confirmed && named.length === together) {
        settledCodes.add(code);
        return { ...base, kind: "sure", together };
      }
      return { ...base, kind: "look", together, why: amount === null ? "noamount" : "amount" };
    });
  }

  notices.forEach(({ amount, name }, notice) => {
    if (results[notice].length) return;
    const candidates = [...unclaimed].filter(o => o.due === amount);
    // Sender names are not order identifiers. Equal totals always need a code.
    const chosen = candidates.length === 1 ? candidates[0] : null;
    if (chosen) {
      unclaimed.delete(chosen);
      results[notice].push({ notice, code: chosen.code, kind: "look", why: nameAlike(name, chosen.name) ? "name" : "only" });
    } else {
      results[notice].push({ notice, code: null, kind: "none", same: candidates.length });
    }
  });
  return results.flat();
}
