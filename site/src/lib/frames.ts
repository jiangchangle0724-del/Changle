import { frameSteps } from "motion/react";
import { safely } from "./safely";

/**
 * Motion draws everything it moves in one loop, and that loop has no net: when anything it calls throws once (a sound
 * that can't be made any more, say), it never runs again and every animation on the page stands still for good. That is
 * a phone that says 转着呢 for the rest of the evening: the bottle never comes to rest on it, so whoever holds it is
 * picked and has nothing to press (Steve, 2026-12-25: "我朋友昨天…卡了两次点什么都没有用"). Here what throws is told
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
