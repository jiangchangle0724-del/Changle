// Tables opened without signing in (先用后登录, the 2026-12 roadmap): a few a day for the whole site,
// so that trying the tool costs nothing in the end (each table asks Google for places, photos and
// reviews, and Google's free allowance covers about a hundred tables a month). Past that, the page
// asks to sign in, as it always did. Nothing here says who anybody is: a phone is its random id, a
// network is a fingerprint that means nothing the next day, and both go when the day does.

export interface GuestDay {
  day: string;
  /** Tables opened by guests today, on the whole site. */
  n: number;
  /** Today's tables by phone, and by network. */
  phones: Record<string, number>;
  nets: Record<string, number>;
}

/** One phone, and one network (a home, a restaurant's Wi-Fi), in a day. */
export const GUEST_PHONE = 2;
export const GUEST_NET = 4;

/** Today's count with one more table on it, or null when this phone, network or the whole site has had its share. */
export function oneMore(now: GuestDay | undefined, who: { day: string; phone: string; net: string }, site: number): GuestDay | null {
  const d: GuestDay = now?.day === who.day ? now : { day: who.day, n: 0, phones: {}, nets: {} };
  const phone = d.phones[who.phone] ?? 0;
  const net = d.nets[who.net] ?? 0;
  if (d.n >= site || phone >= GUEST_PHONE || net >= GUEST_NET) return null;
  return { day: d.day, n: d.n + 1, phones: { ...d.phones, [who.phone]: phone + 1 }, nets: { ...d.nets, [who.net]: net + 1 } };
}
