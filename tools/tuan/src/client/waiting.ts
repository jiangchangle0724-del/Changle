// The number on the app's icon (T117): how many orders, bookings and things to make wait for this merchant's word, at all
// their shops. The pages say it each time they've counted (ui/Desk.tsx); while none is open, each push that brings one
// more adds it (src/client/sw.js), on what's kept here. Only where the app is on a home screen or a dock, and the phone
// has a place for it: an iPhone once it may notify.
import { onHomeScreen } from "./ui/install";

type Icon = Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };

export async function countOnIcon(n: number): Promise<void> {
  const icon = navigator as Icon;
  if (!icon.setAppBadge || !onHomeScreen()) return;
  try {
    await (n > 0 ? icon.setAppBadge(n) : icon.clearAppBadge?.());
    const cache = await caches.open("tuan-waiting");
    // (taken out first: a private window of WebKit's, once every page that had it open is gone, puts nothing over it)
    await cache.delete("/tuan/waiting");
    await cache.put("/tuan/waiting", new Response(String(n)));
  } catch {
    // (not allowed, or nowhere to keep it: the pages say it themselves)
  }
}
