/**
 * What a 两清 ledger is made of: the shapes only, no arithmetic. The phone keeps these, the server
 * (later) stores them, and the tests' second implementation (tests/split/) reads nothing but this.
 *
 * Money is always a whole number of the currency's smallest unit: cents for dollars, one yen for
 * yen (money.ts).
 */

/**
 * One person in a ledger. The order of `Ledger.members` is the roster's order, and never changes.
 * `pay` is how they take money (收款方式, 2026-11-26: an e-Transfer email or phone, as they typed
 * it), shown to whoever pays them; one line, and a member without one has none. `code` is the text
 * inside their 收款码 (2026-12-02: WeChat Pay, Alipay, UnionPay or PayPal; paycode.ts), drawn again
 * for whoever pays them. A 查看链接 gets neither (tools/split/src/room/ledger.ts, look).
 * `away` (Steve, 2026-12-30: 可以一键删除…弹出一个选项问你是不是要apply 到所有的账单里面): not counted from here on. What
 * they are in so far stands, and they settle up like anybody; what is recorded next starts without them (ops.ts, staying).
 */
export type Member = { id: string; name: string; pay?: string; code?: string; away?: true };

/** Who an expense is shared between, and how. The ids are members' ids. */
export type Split =
  /** the same for everyone in `among` */
  | { how: "equal"; among: string[] }
  /** in proportion to whole numbers of shares (1 to 999); a member not listed (or with 0) takes no part */
  | { how: "shares"; shares: Record<string, number> }
  /** what each one owes, in smallest units; they add up to the expense */
  | { how: "exact"; amounts: Record<string, number> };

/**
 * A line of a receipt kept on an expense, for each one to claim what they had (一起认领,
 * Expense.items). `amount` is in smallest units of what was paid (`paidIn`'s currency when there is
 * one, else the ledger's), above zero. `by` is who had it and how much of it: a whole number for
 * each (1 to MAX_PORTION, core/items.ts), the line shared in proportion (1 and 1, half each; 2 and
 * 1, two thirds and a third). A line nobody has claimed has no `by`.
 */
export type Item = { id: string; name: string; amount: number; by?: Record<string, number> };

/** Something one member paid for, shared between some of them. */
export type Expense = {
  kind: "expense";
  id: string;
  /** when it was recorded (ms since 1970) */
  at: number;
  /** who paid (of several, the one who paid the most: see `payers`) */
  payer: string;
  /**
   * 几个人一起付 (2026-11-27, as Splitwise's several payers): what each one paid of it, in the
   * ledger's currency, when more than one did. Two or more of the ledger's people, each more than
   * nothing, adding up to `amount`, `payer` among them; only in the ledger's own currency (no
   * `paidIn`). Without it, `payer` paid it all.
   */
  payers?: Record<string, number>;
  /** what it cost, in the ledger's currency, in smallest units */
  amount: number;
  note: string;
  split: Split;
  /** whose turn it was for the odd cents when this was recorded (split.ts); it never changes after */
  rot: number;
  /**
   * paid in another currency: that currency's code, the amount in its smallest units, and the rate
   * used ("this many of the ledger's currency for one of that one"). Kept to show and to check;
   * `amount` is what counts, so a rate that moves later never changes an old entry.
   */
  paidIn?: { currency: string; amount: number; rate: string };
  /**
   * receipt photos and files kept with it: their ids, in the order they were added (at most
   * MAX_FILES, changes.ts). The files themselves are on the server (tools/split), each read with the
   * ledger's key; nothing here sums them, and an expense with none has no `files`.
   */
  files?: string[];
  /**
   * what its receipt says went to the tip, and to tax: in the currency it was paid in (`paidIn`'s
   * when there is one, else the ledger's), in smallest units, each above zero, the two together no
   * more than was paid (ops.ts, soundExtras). Kept to show and to sum up: they never change what
   * anyone owes, since the amount already holds them. An expense with neither has neither.
   */
  tip?: number;
  tax?: number;
  /**
   * the day it was spent, as the calendar of whoever recorded it says ("2026-11-15"): read off its
   * receipt, or picked (ops.ts, isDay). Without one, the day it was recorded (`at`) stands for it.
   * Shown and sorted by; what anyone owes never depends on it.
   */
  date?: string;
  /**
   * where it was bought and how it was paid, as its receipt says or as someone typed them: the
   * business ("McDonald's"), the place ("Aldergrove, BC") and what paid ("Mastercard"). Each one
   * line of at most DETAIL_MAX characters (ops.ts), never empty: an expense without one has none.
   * Shown, and nothing more: what anyone owes never depends on them.
   */
  merchant?: string;
  place?: string;
  payment?: string;
  /**
   * what kind of spending it was (categories.ts): read off its receipt, or picked. Without one, its
   * words are guessed from. Shown and summed up, and nothing more.
   */
  category?: "food" | "groceries" | "transport" | "lodging" | "fun" | "shopping" | "other";
  /**
   * 退款 (2026-11-26, as Tricount's money received): money that came back to the people sharing it
   * (a refund, a deposit returned) rather than money paid out. `payer` is who got it; it is shared
   * as an expense is, the other way round: each one's part of it comes off what they bear, and
   * whoever got it holds it for them (ledger.ts, netsOf). Never with a tip or tax.
   */
  refund?: true;
  /**
   * 一起认领 (2026-12-02, as Splitwise's Itemize and the live bill splitters, Tab and Fygit): its
   * receipt's lines, each claimed by whoever had it, on their own phones. It is then shared by what
   * each had (core/items.ts): a line by whoever claimed it, in proportion to their portions; a line
   * nobody has claimed yet by everyone `split` says it is for, as if it weren't itemized; and what
   * no line says (tax, tip, a fee, a discount) in proportion to all that, so the parts come to
   * `amount`. Only with a split equally or by shares, and never on a refund. One without lines has
   * no `items`.
   */
  items?: Item[];
  /**
   * 上一本带过来的 (Steve, 2026-12-24; carry.ts): nothing bought here. What was still to be paid in another ledger, brought to
   * be settled in this one: whoever was owed there paid it, whoever owed bears it. That ledger's id, and its name when it
   * was. It counts in what everyone owes, and never in what was spent (ledger.ts, boughtOf).
   */
  carried?: { from: string; name: string; /** the transfers it stands for, as that ledger had them; one from before they were kept has none (carry.ts, movesOf) */ moves?: CarriedMove[] };
  /**
   * 改金额 (Steve, 2026-12-25: 我之前在别的事情上欠了 20 刀，那我可以在这边抵消; offset.ts): nothing bought here. Two people agreed
   * that one of them transfers less, or more, than their share comes to, for something else between them, and the other
   * makes it up: `payer` is the one it goes to, and the one other person it is split to makes it up. It counts in what
   * those two owe, and never in what was spent (ledger.ts, boughtOf), nor in how long anything has waited (late.ts); and
   * it changes the transfer between them, not the others' (ledger.ts, settlement).
   */
  offset?: true;
  /**
   * 替别人付 (Steve, 2026-12-25: 他愿意把别人的一起付了; cover.ts): an `offset` that is somebody paying for somebody else. While it
   * is there the two are one (2026-12-30: 把他们两个人合成同一个; ledger.ts, joined): whatever is `payer`'s to pay or to get, of what is
   * bought later too, is that of whoever makes it up. `amount` is what it came to as it was made: shown nowhere but in
   * the record, and nothing is worked out from it. Only on an offset.
   */
  covers?: true;
  /** when it was taken out, if it was: any number here means taken out (0 too), and it counts for nothing */
  gone?: number;
};

/** One of the transfers that something brought from another ledger stands for (Expense.carried): between whom, and how much of this ledger's money, interest and all; `tick` is the one it was given there (Transfer.moved). */
export type CarriedMove = { tick: string; from: string; to: string; amount: number };

/** One member paying another back (已转). */
export type Transfer = {
  kind: "transfer";
  id: string;
  at: number;
  from: string;
  to: string;
  amount: number;
  /**
   * 带到下一本了 (2026-12-24; carry.ts): nobody paid. It went to another ledger, to be settled there: that one's id, its name
   * when it did, and the entry it is part of there. It counts here as paid does: nobody owes it here any more.
   */
  moved?: { to: string; name: string; as: string };
  /**
   * 上一本的单独转了 (Steve, 2026-12-25: 我导入了上一份账单，这个人临时给我转了上一份的钱; carry.ts): it pays one of the transfers that
   * something brought here from another ledger stands for: that entry's id. It is none of this ledger's plan's own: whoever
   * paid it has that much less to make (ledger.ts, settlement). It counts while that entry does.
   */
  part?: string;
  /**
   * 利息 paid with it (2026-12-24; late.ts), in smallest units, on top of `amount` and no more than it: `amount` alone is what
   * it squares. One paid in time, or let off, has none.
   */
  late?: number;
  gone?: number;
};

export type Entry = Expense | Transfer;

/** 过几天没转加利息 (late.ts): the days with nothing added, how much a day after them (ten-thousandths of what is unpaid), and when it was switched on or last changed (ms). */
export type Late = { days: number; rate: number; since: number };

export type Ledger = {
  id: string;
  name: string;
  /** the currency everything is settled in (a code from tools/money.ts) */
  currency: string;
  members: Member[];
  entries: Entry[];
  /**
   * when its owner locked it, if it is locked: any number here means locked. A locked ledger can be
   * read and takes no changes until its owner opens it again. Only the server sets this (no change
   * a phone sends can); the sums take no notice of it.
   */
  locked?: number;
  /**
   * 都转给一个人 (Steve, 2026-12-20): when set, the plan to settle up goes through this member
   * (settleThrough): everyone who owes pays them, and they pay everyone who is owed. Unset (or no
   * longer on the roster): the fewest transfers. Anyone in the ledger can set it, for everyone, until it is `kept`.
   */
  hub?: string;
  /**
   * 锁定怎么转 (Steve, 2026-12-30: 作为房主可以锁定用哪种方案结算，别人点开链接就能看到房主选的那种): whoever started the ledger
   * settled which way it is, through `hub` or in the fewest transfers, and only they change it (changes.ts, way).
   */
  kept?: true;
  /**
   * 小世界 (2026-12-21): the little world picked for it, one of worlds.ts's. Unset (or one this side
   * doesn't know): the one its name asks for. Shown, and nothing more.
   */
  world?: string;
  /**
   * 过几天没转加利息 (Steve, 2026-12-24; late.ts): when set, what is still to be paid grows a little every day once it has
   * waited long enough. Anyone in the ledger can set it, for everyone, or take it off. The plan and what everyone owes take
   * no notice of it: it is worked out beside them.
   */
  late?: Late;
};
