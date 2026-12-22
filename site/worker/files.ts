/**
 * An app's own files, for the Workers of games/* and tools/* that answer with `env.ASSETS.fetch(req)`.
 *
 * A file that isn't there is answered "not here, and don't keep that". Our `_headers` tell phones to keep
 * a whole folder for a year, and Cloudflare puts that on a 404 as well. While a new version spreads, a
 * phone can ask for a file that its data centre doesn't have yet: it then remembered "not here" for a
 * year, and the app never opened on that phone again (seen on /hang-on, /eat, /hide, /party and /when,
 * Dec 22, 2026).
 */
export async function fileOf(assets: { fetch(req: Request): Promise<Response> }, req: Request): Promise<Response> {
  const found = await assets.fetch(req);
  if (found.status !== 404) return found;
  const headers = new Headers(found.headers);
  headers.set("cache-control", "no-store");
  return new Response(found.body, { status: 404, headers });
}
