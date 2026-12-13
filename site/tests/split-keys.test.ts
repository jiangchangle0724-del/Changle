/**
 * 两清's keyboard keys (src/split/keys.ts): Enter goes to the next field or puts the keyboard away,
 * and does nothing while an input method is composing. Run with `npx tsx tests/split-keys.test.ts`.
 */
import { doneLeaves, enterGoesTo, isEnter } from "../src/split/keys";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

/** A made-up key press on a field, and what came of it. */
function pressed(key: string, { composing = false, keyCode = key === "Enter" ? 13 : 65 } = {}) {
  const seen = { blurred: 0, prevented: 0 };
  const e = {
    key,
    keyCode,
    nativeEvent: { isComposing: composing },
    preventDefault: () => void seen.prevented++,
    currentTarget: { blur: () => void seen.blurred++ },
  };
  return { e, seen };
}
const field = () => {
  const f = { focused: 0, focus: () => void f.focused++ };
  return f;
};

ok(isEnter(pressed("Enter").e), "Enter is Enter");
ok(!isEnter(pressed("a").e), "another key isn't");
ok(!isEnter(pressed("Enter", { composing: true }).e), "Enter while an input method is composing picks the words, it isn't Enter");
ok(!isEnter(pressed("Enter", { keyCode: 229 }).e), "nor is a key the input method took (229), on browsers that don't say composing");

{
  const { e, seen } = pressed("Enter");
  doneLeaves(e);
  ok(seen.blurred === 1, "完成: Enter puts the keyboard away");
}
{
  const { e, seen } = pressed("Enter", { composing: true });
  doneLeaves(e);
  ok(seen.blurred === 0, "完成 while composing: the keyboard stays");
}
{
  const { e, seen } = pressed("a");
  doneLeaves(e);
  ok(seen.blurred === 0, "完成 with another key: nothing");
}
{
  const next = field();
  const { e, seen } = pressed("Enter");
  enterGoesTo(() => next)(e);
  ok(next.focused === 1 && seen.prevented === 1 && seen.blurred === 0, "下一项: Enter goes to the next field, and nothing else happens (no form is sent)");
}
{
  const next = field();
  const { e, seen } = pressed("Enter", { composing: true });
  enterGoesTo(() => next)(e);
  ok(next.focused === 0 && seen.prevented === 0, "下一项 while composing: it stays, and the input method has its Enter");
}
{
  const next = field();
  const { e } = pressed("Enter", { keyCode: 229 });
  enterGoesTo(() => next)(e);
  ok(next.focused === 0, "下一项 with a key the input method took: it stays");
}
{
  const next = field();
  const { e, seen } = pressed("Tab");
  enterGoesTo(() => next)(e);
  ok(next.focused === 0 && seen.prevented === 0, "下一项 with another key: nothing");
}
{
  const { e } = pressed("Enter");
  let threw = false;
  try {
    enterGoesTo(() => null)(e);
  } catch {
    threw = true;
  }
  ok(!threw, "下一项 with no field there: nothing, and nothing breaks");
}
{
  // the field is looked for when the key is pressed, not when the handler is made (a ref set later)
  let ref: ReturnType<typeof field> | null = null;
  const go = enterGoesTo(() => ref);
  ref = field();
  go(pressed("Enter").e);
  ok(ref.focused === 1, "下一项 finds the field as it is when Enter is pressed");
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");
