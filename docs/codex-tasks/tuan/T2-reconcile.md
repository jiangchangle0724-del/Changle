# T2: bank notices read and matched to orders (收款对账)

**Files:** `tools/tuan/src/engine/reconcile.ts` (new), `tools/tuan/tests/reconcile.test.ts` (new). Nothing else.
**Command:** in `tools/tuan`: `npx vitest run tests/reconcile.test.ts`, then `npm run typecheck` and `npm test`.

A merchant is paid by Interac e-Transfer, and every buyer is asked to put their order code in the
transfer's message. Today the merchant looks each payment up by hand. With this they paste what
the bank sent (the notification emails, a list of their subject lines, or rows copied from online
banking) and the page says which orders those payments are for. You write the two plain functions:
one reads the pasted text into notices, one matches notices to orders. Claude Code wires the page
afterwards; don't.

The text holds real people's names and payments. These functions keep nothing, send nothing and
log nothing (no `console`). They never throw, whatever is pasted.

Read first: `src/engine/ids.ts` (`ORDER_RE`: what an order code is made of).

## What it exports

```ts
/** The pasted text is cut at this many characters, and at most this many notices are read out of it. */
export const PASTE_MAX = 60_000;
export const NOTICES_MAX = 200;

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

/** The cents a line of text says were received, or null (see "Money on a line"). */
export function amountOn(line: string): number | null;

/** The notices in a pasted text. `known`: this shop's order codes, upper case. */
export function readNotices(text: string, known: ReadonlySet<string>): Notice[];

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

/** Whether two names share a word (see "Names alike"). */
export function nameAlike(a: string, b: string): boolean;

export function matchNotices(notices: readonly Notice[], orders: readonly OpenOrder[]): Match[];
```

## Reading the text: `readNotices`

**Tidy first.** Cut the text at `PASTE_MAX` characters. `text.normalize("NFKC")` (full-width
letters and digits, `＄` and no-break spaces become plain ones). `\r\n` and `\r` become `\n`.
`’` and `‘` become `'`. Then work line by line; a line's own leading and trailing spaces don't count.

**Money on a line** (`amountOn`). Scan the line left to right for money, in these forms:

| Form | Examples | Cents |
| --- | --- | --- |
| a dollar sign in front (`CA`, `C` or `CAD ` may come before it), thousands with commas, 0 to 2 decimals | `$45`, `$45.5`, `$45.00`, `$1,250.00`, `$ 45.00`, `CA$12.34` | 4500, 4550, 4500, 125000, 4500, 1234 |
| a dollar sign behind, thousands with spaces, a comma or a point before the decimals | `45,00 $`, `1 250,00 $`, `45.00 $`, `45 $` | 4500, 125000, 4500, 4500 |
| `CAD` beside it | `CAD 80.00`, `80.00 CAD` | 8000 |
| bare, with exactly two decimals, only when the line has none of the forms above | `64.25`, `14,820.10`, `1320,50`, `1 320,50` | 6425, 1482010, 132050, 132050 |

- A bare number counts only when it stands alone: before it the start of the line, a space, a tab
  or one of `, ; " ' ( | = :`; after it the end of the line, a space, a tab or one of `, ; " ' ) |`.
  So `2026-12-10`, `12:30`, `1-888-234-5678`, `v2.10` and `45` give nothing.
- Money is negative when a `-` stands right before it (`-$6.00`, `$-6.00`, `-6.00`) or it is in
  round brackets (`($45.00)`).
- **The first money on the line decides.** When it is negative, zero, or more than 10,000,000
  cents, the line gives no amount (`-$6.00  $8,404.55` gives null: money going out, then a
  balance). Otherwise it is the line's amount (`$45.00  $8,410.55` gives 4500).

**Message text.** A line is message text when it begins with a message label (`Message:`,
`Message :`, `Memo:`, `Note:`, `备注:`, `留言:`; any case) or when the nearest line above it that
isn't empty is such a label with nothing after it. Message text is never a start marker and never
read for a name: the buyer typed it.

**Start markers.** A line that isn't message text is a start marker of the first kind it fits:

1. `subject`: it contains `e-Transfer:` or `Virement Interac :` (any case, a space or none before
   the colon), as in `INTERAC e-Transfer: You've received ...`.
2. `greeting`: it begins with `Hi`, `Hello`, `Dear`, `Bonjour` or `Salut` followed by a space or a
   comma (any case), or with `你好` or `您好`.
3. `headline`: the whole line is `Funds Deposited!` or `Your funds await!` (any case, the `!` or not).
4. `sentence`: it contains `sent you`, `You've received`, `You have received`, `vous a envoyé` or
   `Vous avez reçu` (any case).

**Splitting into notices.**

- *The text has no start marker at all* (rows from online banking, a list typed by hand): every
  line with an amount starts a notice; every other line that isn't empty joins the notice above it
  (and is dropped when there is none yet).
- *It has one or more* (emails, their subject lines): walk the lines. A start marker begins a new
  notice when the notice being built already has a line that isn't a start marker, or already has
  a start marker of the same kind. Every other line that isn't empty joins the notice being built
  (the first one begins one). So a subject, the greeting under it and the `Funds Deposited!` under
  that are one notice; two subject lines in a row are two.

**What each notice holds.**

- `amount`: the amount of its first line that gives one, else null. (An email says its amount two
  or three times; the later ones change nothing.)
- `codes`: take every run of letters and digits in its lines that is 6 to 12 long, upper-cased,
  except the reference number; every stretch of 6 characters of such a run that is in `known` is a
  code. In the order found, each once. (`p3n8wd` and `order9X3E5R!` both count.)
- `ref`: after `Reference Number`, `Reference`, `Ref` or `Numéro de référence` (any case; a `.`,
  `#`, `:` and spaces may follow the label): the run of 6 or more letters and digits. The first one.
- `memo`: at its first message label, what follows the label on that line; when nothing does, the
  next line of the notice that isn't empty. Trimmed, 80 characters at most.
- `name`: go through its lines top to bottom, skipping message text; on each line try these in
  order, and stop at the first that gives a name:
  1. `from NAME and it has been`, `from NAME and the money`, `from NAME has been automatically`
  2. `NAME has sent you`, `NAME sent you`: NAME is what stands between the last `:`, `,`, `!` or
     `?` before it (or the line's start) and those words
  3. `de NAME et les fonds`
  4. `NAME vous a envoyé`: the same way as 2
  5. a label at the line's start, `Sent From:`, `From:`, `Sender:`, `Expéditeur :`, `De :`,
     `发件人:`, `付款人:`, `汇款人:`: the rest of the line
  6. rows from online banking: after `received`, `recd`, `rcvd`, `reçu` or `recu` (a `from` or `de`
     may follow), or after `from`, then perhaps ` - ` or `:`: the run of letters, spaces, `'`, `.`
     and `-` that follows, which ends before anything else (a digit, a quote, a comma, a tab, `$`)

  All of them any case. Then tidy it: spaces inside become one, spaces and `- : , . ; " ' ( )` at
  its ends go, 40 characters at most.
- A notice is kept when it has an amount, a code or a name. A later notice with the same `ref` as
  an earlier one (not "") is dropped: the same email pasted twice. Then the first `NOTICES_MAX`.

## Matching: `matchNotices`

Orders are looked up by code (the first one wins if two share a code). An order is *claimed* once
a notice is matched to it as `sure` or `look`.

**First every notice with codes, in order.** Its codes that are no order's are passed over. Of
the others, the unpaid orders not claimed yet are the ones it *pays* (say there are `n`).

- `n` is 1 or more and the notice's amount equals what they come to together (their `due` added
  up): each is `sure`, `together: n`. They are claimed.
- `n` is 1 or more otherwise: each is `look`, `together: n`, `why: "noamount"` when the notice has
  no amount, else `why: "amount"`. They are claimed.
- Each of its orders that is unpaid but already claimed: `twice` (a second payment for the same
  order, or the same notice pasted twice).
- Each that is paid: `already`. Each that is cancelled: `cancelled`.
- When none of its codes is an order's, it is handled below like a notice with no codes.

**Then every notice with no codes, in order.**

- No amount: `none`, `same: 0`.
- The *candidates* are the unpaid orders not claimed whose `due` equals the amount; the *alike*
  are the candidates whose name is alike the notice's (`nameAlike`).
  - one candidate: `look`, `why: "name"` when it is alike, else `why: "only"`. It is claimed.
  - several candidates, exactly one alike: `look`, `why: "name"`, that one. It is claimed.
  - otherwise: `none`, `same`: how many candidates.

The matches come back in the order of the notices, and within a notice in the order of its codes.

**Names alike** (`nameAlike`): lower-case both and strip accents (`normalize("NFD")`, drop the
combining marks); a name's words are its runs of letters (`\p{L}`) 2 or more long; alike when a
word of one is a word of the other. (`"HANNAH MERCER"` and `"Hannah M"`: yes. `"DAVID CHEN"` and
`"陈大卫"`: no.)

## Fixtures

Hand-made after the layouts banks really send (the names, codes and numbers are made up). Use
them as they are, and add your own cases around them. `known` here is
`new Set(["K7M2QX", "P3N8WD", "9X3E5R", "4M7T2B"])`.

**F1. Two emails in the layout of today, one after the other, the same amount:**

```
INTERAC e-Transfer: You've received $45.00 from HANNAH MERCER and it has been automatically deposited.
Hi Maple Kitchen,

Funds Deposited!
$45.00

Your funds have been automatically deposited into your account at RBC Royal Bank.

Transfer Details

Message:
K7M2QX thanks

Date: December 10, 2026
Reference Number: C1AxPq7mNd2k
Sent From: HANNAH MERCER
Amount: $45.00

INTERAC e-Transfer: You've received $45.00 from DAVID CHEN and it has been automatically deposited.
Hi Maple Kitchen,

Funds Deposited!
$45.00

Your funds have been automatically deposited into your account at RBC Royal Bank.

Transfer Details

Message:
p3n8wd

Date: December 10, 2026
Reference Number: C1AyTr5kLm9w
Sent From: DAVID CHEN
Amount: $45.00
```

gives

```ts
[
  { amount: 4500, name: "HANNAH MERCER", memo: "K7M2QX thanks", ref: "C1AxPq7mNd2k", codes: ["K7M2QX"] },
  { amount: 4500, name: "DAVID CHEN", memo: "p3n8wd", ref: "C1AyTr5kLm9w", codes: ["P3N8WD"] },
]
```

**F2. An email in the earlier layout:**

```
Hi Maple Kitchen,

KEVIN PATEL has sent you $1,045.90 (CAD) and the money has been automatically deposited into your bank account at Vancity.

Message: 9X3E5R

Reference Number: CA7hTm2Q

Please do not reply to this email.
```

gives `[{ amount: 104590, name: "KEVIN PATEL", memo: "9X3E5R", ref: "CA7hTm2Q", codes: ["9X3E5R"] }]`.
Pasted twice, one under the other, it still gives that one notice (the same `ref`).

**F3. In French:**

```
Bonjour Atelier Nordique,

AMANDA ROY vous a envoyé 1 320,50 $ (CAD) et les fonds ont été déposés automatiquement dans votre compte bancaire auprès de Desjardins.

Message :
Commande 4M7T2B - merci!

Numéro de référence : C1D7736251
```

gives `[{ amount: 132050, name: "AMANDA ROY", memo: "Commande 4M7T2B - merci!", ref: "C1D7736251", codes: ["4M7T2B"] }]`.

**F4. Subject lines copied from an inbox:**

```
INTERAC e-Transfer: You've received $148.50 (CAD) from Sarah Jenkins and it has been automatically deposited.
INTERAC e-Transfer: MARCUS VANCE sent you money.
Virement INTERAC : Vous avez reçu 62,00 $ (CAD) de Jean-Luc Tremblay et les fonds ont été déposés automatiquement.
```

gives three notices, with no memo, ref or codes: `{ amount: 14850, name: "Sarah Jenkins" }`,
`{ amount: null, name: "MARCUS VANCE" }`, `{ amount: 6200, name: "Jean-Luc Tremblay" }`.

**F5. Rows copied from online banking** (the third row's gaps are tabs):

```
Date,Description,Withdrawals,Deposits,Balance
2026-12-10,"E-TRANSFER RECEIVED - HANNAH MERCER","","45.00","14820.10"
Dec 10, 2026	INTERAC e-Transfer From DAVID CHEN	$45.00	$8,410.55
2026-12-10;VIREMENT INTERAC RECU DE AMANDA ROY;;1320,50;9540,25
Dec 11, 2026	Monthly account fee	-$6.00	$8,404.55
```

gives three notices, with no memo, ref or codes: `{ amount: 4500, name: "HANNAH MERCER" }`,
`{ amount: 4500, name: "DAVID CHEN" }`, `{ amount: 132050, name: "AMANDA ROY" }`. (The first line
has no amount and nothing above it. The last one's first money is negative, so it joins the notice
above and changes nothing.)

**F6. Typed by hand:**

```
张三 $45 K7M2QX
李四 45.00 p3n8wd
$1,045.90
Message: order9X3E5R!
```

gives `{ amount: 4500, name: "", memo: "", ref: "", codes: ["K7M2QX"] }`,
`{ amount: 4500, name: "", memo: "", ref: "", codes: ["P3N8WD"] }`,
`{ amount: 104590, name: "", memo: "order9X3E5R!", ref: "", codes: ["9X3E5R"] }`.

**F7. Matching.** With these orders

| code | name | due | state |
| --- | --- | --- | --- |
| K7M2QX | Hannah M | 4500 | unpaid |
| P3N8WD | 陈大卫 | 4500 | unpaid |
| 9X3E5R | Kevin Patel | 104590 | unpaid |
| 4M7T2B | Amanda | 132050 | unpaid |
| H4W8N3 | Sarah Jenkins | 14850 | unpaid |
| B6R2TY | Lee | 2000 | unpaid |
| C8V4JK | Lee | 2000 | unpaid |
| D5F9GH | Wen | 6000 | paid |
| E3S7MN | Ray | 3000 | cancelled |
| F2A6PQ | Mia | 2500 | unpaid |
| G9C3RS | Mia | 1500 | unpaid |

and these notices (memo and ref ""), the matches are, in this order:

| # | amount | name | codes | matches |
| --- | --- | --- | --- | --- |
| 0 | 4500 | HANNAH MERCER | K7M2QX | `sure` K7M2QX, together 1 |
| 1 | 4000 | DAVID CHEN | P3N8WD | `look` P3N8WD, why amount, together 1 |
| 2 | null | | 9X3E5R | `look` 9X3E5R, why noamount, together 1 |
| 3 | 14850 | Sarah Jenkins | | `look` H4W8N3, why name |
| 4 | 2000 | TOM LEE | | `none`, same 2 |
| 5 | 6000 | WEN | D5F9GH | `already` D5F9GH |
| 6 | 3000 | | E3S7MN | `cancelled` E3S7MN |
| 7 | 4500 | HANNAH MERCER | K7M2QX | `twice` K7M2QX |
| 8 | 4000 | MIA | F2A6PQ, G9C3RS | `sure` F2A6PQ, together 2; `sure` G9C3RS, together 2 |
| 9 | 132050 | | | `look` 4M7T2B, why only |
| 10 | 9999 | X | | `none`, same 0 |
| 11 | null | MARCUS VANCE | | `none`, same 0 |

## Done when

- The fixtures above pass as written, and `amountOn` passes every row of the money table and its
  three notes.
- Your own tests cover at least: text with nothing in it, text that is only noise (no notice), a
  text longer than `PASTE_MAX`, more notices than `NOTICES_MAX`, a notice whose code is glued to
  Chinese text (`订单K7M2QX谢谢`), a code inside the reference number (not a code), full-width
  text (`＄４５.００`), and a notice that names an unpaid order and a paid one together.
- `npm run typecheck` and `npm test` pass. No new dependency.
