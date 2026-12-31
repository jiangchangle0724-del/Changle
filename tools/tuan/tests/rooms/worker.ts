// A stand-in for the rooms server (site/worker), which isn't part of this tool. It knows the
// sessions in tests/accounts.ts and nothing else:
//   GET /api/me     answered the way site/worker does: 200 { user }, or 401, or 503
//   GET /api/doors  whether an order asks for a sign-in (/test/doors?order=1 from then on; or `down`: no answer)
//   Mail.send()     the rooms server's mail door (site/worker/mail.ts): it "mails" only these
//                   accounts, and keeps what it sent for the tests to read
//   https://push.test/…   a stand-in push service, for the unit tests only (the Worker's PUSH_SINK
//                   binding, vitest.config.ts): it keeps each push for the tests to read, and says
//                   a phone whose address has /gone/ in it is gone (410), as a real one would
// The unit tests run it beside the Worker (vitest.config.ts), and so does a local run without the
// real rooms server: `npm run dev:alone`, which is also what the phone-in-a-browser tests use.
import { WorkerEntrypoint } from "cloudflare:workers";
import { ACCOUNTS } from "../accounts.ts";

interface Notice {
  app?: unknown;
  to?: unknown;
}

const emails = new Set(Object.values(ACCOUNTS).flatMap((account) => (account === "down" ? [] : [account.email])));
let mails: Notice[] = [];
let pushes: { endpoint: string; headers: Record<string, string>; body: string }[] = [];
let door = "open";
let asks = { order: false, down: false };

export class Mail extends WorkerEntrypoint {
  async send(notice: Notice | null): Promise<{ status: "sent" } | { status: "full" } | { status: "failed"; why: string }> {
    if (door === "full") return { status: "full" };
    if (door === "down") return { status: "failed", why: "mail" };
    if (!notice || notice.app !== "tuan" || typeof notice.to !== "string" || !emails.has(notice.to)) return { status: "failed", why: "to" };
    mails.push(notice);
    return { status: "sent" };
  }
}

/** The networks shut out, and what was told of (site/worker/trapsDoor.ts): the tests set the first and read the second. */
let shut: string[] = [];
let rung: unknown[] = [];
export class Traps extends WorkerEntrypoint {
  async shut(): Promise<string[]> {
    return shut;
  }
  async ring(hit: unknown): Promise<void> {
    rung.push(hit);
  }
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.host === "push.test") {
      if (url.pathname.includes("/gone/")) return new Response(null, { status: 410 });
      const bytes = new Uint8Array(await req.arrayBuffer());
      let body = "";
      for (const byte of bytes) body += String.fromCharCode(byte);
      pushes.push({ endpoint: url.href, headers: Object.fromEntries(["authorization", "content-encoding", "content-type", "ttl", "urgency"].map((name) => [name, req.headers.get(name) ?? ""])), body: btoa(body) });
      return new Response(null, { status: 201 });
    }
    if (url.pathname === "/test/pushes") {
      const sent = pushes;
      pushes = [];
      return Response.json(sent);
    }
    // for the tests only: what the door sent since last asked, and how the door answers from now on
    if (url.pathname === "/test/mails") {
      const sent = mails;
      mails = [];
      return Response.json(sent);
    }
    if (url.pathname === "/test/door") {
      door = url.searchParams.get("is") || "open";
      return Response.json({ door });
    }
    if (url.pathname === "/test/doors") {
      asks = { order: url.searchParams.get("order") === "1", down: url.searchParams.has("down") };
      return Response.json(asks);
    }
    if (url.pathname === "/test/traps") {
      const told = rung;
      rung = [];
      shut = url.searchParams.getAll("shut");
      return Response.json(told);
    }
    if (url.pathname === "/api/doors") return asks.down ? new Response("down", { status: 503 }) : Response.json({ eat: false, go: false, tuan: false, order: asks.order, keep: false });
    if (url.pathname !== "/api/me" || req.method !== "GET") return Response.json({ error: "notfound" }, { status: 404 });
    const auth = req.headers.get("authorization") ?? "";
    const account = ACCOUNTS[auth.startsWith("Bearer ") ? auth.slice(7) : ""];
    if (account === "down") return Response.json({ error: "paused" }, { status: 503 });
    return account ? Response.json({ user: account }) : Response.json({ error: "signin" }, { status: 401 });
  },
};
