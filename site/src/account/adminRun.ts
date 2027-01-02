import { useState } from "react";
import { api, ApiError, siteNotice } from "../lib/api";
import { useStore } from "../store";
import { useToast } from "../ui/Toast";

/** Does one thing through the back office and reads it all again; says so when it didn't go through (`why`: in words of its own for some answers). */
export function useRun(reload: () => Promise<unknown>) {
  const toast = useToast();
  const { lang } = useStore();
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: unknown, then?: () => unknown, why?: (code: string) => string | undefined) => {
    setBusy(true);
    try {
      const r = await api<{ paused?: boolean }>(path, { body });
      if (path === "/admin/pause") siteNotice(r.paused ? "paused" : "open");
      await reload();
      await then?.();
    } catch (e) {
      toast((e instanceof ApiError && why?.(e.code)) || (lang === "zh" ? "没成功，再试一次" : "That didn't go through. Try again"), { tone: "danger" });
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
