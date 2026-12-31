/**
 * What somebody typed to find a friend by (Steve, 2026-12-25: 「通过搜索名字或者ID，手机号，email的方式加好友」): an email
 * address, a phone number, or neither, which is a name or a friend code. The page asks differently for the first two
 * (worker/friendAsks.ts: who has an account under them is nobody's to know), so page and server tell them apart alike.
 */
export type Reach = { by: "email" | "phone"; /** the one form it is compared in */ key: string; /** what is left of it to show whoever typed it */ said: string };

/**
 * A phone number in the one form two of them are compared in: its digits, a North American one with its 1, a Chinese
 * mobile without its 86. "" when it is no whole number. Typed "(604) 555-0199", "+1 604 555 0199" or "16045550199", it is the same one.
 */
export function telKey(typed: string): string {
  let d = typed.replace(/\D/g, "").replace(/^00/, "");
  if (/^861\d{10}$/.test(d)) d = d.slice(2);
  if (d.length === 10) d = `1${d}`;
  return d.length >= 11 && d.length <= 15 ? d : "";
}

export function reachOf(typed: string): Reach | null {
  const q = typed.trim();
  if (/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(q)) {
    const key = q.toLowerCase();
    return { by: "email", key, said: `${key.slice(0, 1)}•••${key.slice(key.indexOf("@"))}` };
  }
  const key = /^[+()\d\s.-]{10,24}$/.test(q) ? telKey(q) : "";
  return key ? { by: "phone", key, said: `••• ${key.slice(-4)}` } : null;
}
