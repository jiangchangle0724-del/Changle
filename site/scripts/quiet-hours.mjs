// When nothing goes live because people are playing. Every merge into main deploys, and a new version of the rooms server drops every line to
// every table for a few seconds: not in the middle of somebody's party. Vancouver's time (seven hours behind UTC all year). A line that is over
// does nothing and may stay. Meanwhile the `keys` check of a pull request is red; run again after that, it is green. A fix that the party itself
// needs says [party] in its title.
const QUIET = [
  { from: "2026-12-31T18:00", to: "2027-01-01T04:00", why: "New Year's Eve, Steve and his friends are at the table (跨年派对)" },
];
const at = (t) => Date.parse(`${t}:00-07:00`);
const now = process.env.NOW ? Date.parse(process.env.NOW) : Date.now();
const on = QUIET.find((q) => now >= at(q.from) && now < at(q.to));
if (on && !(process.env.TITLE ?? "").includes("[party]")) {
  console.log(`::error title=Not now: people are playing::${on.why}. Nothing is wrong with this change. Merge it after ${on.to.replace("T", " ")} (Vancouver), and run this check again then. 有人在玩，先别上线：等派对结束，再把这个检查跑一遍。`);
  process.exit(1);
}
console.log(on ? "A fix for the party that is on." : "Nobody has asked for quiet now.");
