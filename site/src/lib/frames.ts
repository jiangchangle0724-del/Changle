import { frame, frameData, frameSteps } from "motion/react";
import { oops } from "./oops";
import { safely } from "./safely";

/**
 * Motion draws everything it moves in one loop, and that loop has no net: when anything it calls throws once (a sound
 * that can't be made any more, say), or the one frame it has asked for never comes, it never runs again, and every
 * animation on the page stands still for good. At 真心话大冒险's table the bottle then never comes to rest on that
 * phone: it says 转着呢, and whoever holds it is picked and has nothing to press. (Found 2026-12-25, looking for why a
 * friend of Steve's was picked twice and "点什么都没有用"; whether it was this isn't known.) Here what throws is told
 * to the site like any other error (oops.ts), and the loop goes on.
 */
type Step = (typeof frameSteps)["update"];
type Job = Parameters<Step["schedule"]>[0];

const netted = new WeakMap<Job, Job>();
const nets = new WeakSet<Job>();
function net(job: Job): Job {
  if (nets.has(job)) return job;
  let safe = netted.get(job);
  if (!safe) {
    safe = safely(job);
    netted.set(job, safe);
    nets.add(safe);
  }
  return safe;
}

for (const step of Object.values(frameSteps) as Step[]) {
  const { schedule, cancel } = step;
  step.schedule = (job, keep, now) => {
    schedule(net(job), keep, now);
    return job;
  };
  step.cancel = (job) => cancel(net(job));
}

const ORDER = ["setup", "read", "resolveKeyframes", "preUpdate", "update", "preRender", "render", "postRender"] as const;
let ours = false;
/**
 * Something should have moved and hasn't: is the loop still there? If the page is drawn and it isn't, it is run from
 * here for as long as the page is open.
 */
export function mindFrames() {
  if (ours) return;
  let ran = false;
  frame.update(() => (ran = true));
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (ran || ours) return;
      ours = true;
      oops("error", new Error("motion's frames had stopped"));
      const run = (now: number) => {
        requestAnimationFrame(run);
        frameData.delta = Math.min(40, Math.max(1, now - frameData.timestamp));
        frameData.timestamp = now;
        frameData.isProcessing = true;
        for (const step of ORDER) frameSteps[step].process(frameData);
        frameData.isProcessing = false;
      };
      requestAnimationFrame(run);
    }),
  );
}
