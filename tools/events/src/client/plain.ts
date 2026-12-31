// The pages beside the app (src/plain.ts: sending an event in, the weekend's pictures, the owner's) don't have its script,
// and they are typed on: an iPhone draws whatever is pinned to the screen too high once a keyboard has gone. Here too the
// bar stays where it is (site/src/lib/still.ts).
import { keepStill } from "../../../../site/src/lib/still";

keepStill();
