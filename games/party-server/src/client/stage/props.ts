// What the teacher holds while she dances: a red handkerchief in each hand for the yangge steps and the
// handkerchief twirls, long red silks for 红飘带. They come out of her hands as the move begins and are
// gone when it's over; the cloth moves by itself (cloth.ts).
import { HOLDS } from "../coach/holds";
import type { Doing } from "../coach/moves";
import { Cloth, type Kind } from "./cloth";
import type { Teacher } from "./teacher";

export class Props {
  private readonly all: Record<Kind, [Cloth, Cloth]> = { hanky: [new Cloth("hanky"), new Cloth("hanky")], ribbon: [new Cloth("ribbon"), new Cloth("ribbon")] };
  private of: Teacher | null = null;

  /** Every mesh there is (to get their shaders ready). */
  get meshes() {
    return [...this.all.hanky, ...this.all.ribbon].map((c) => c.mesh);
  }

  frame(t: Teacher, doing: Doing, spin: number, dt: number) {
    if (this.of !== t) {
      this.of = t;
      for (const m of this.meshes) t.mesh.add(m);
    }
    const h = doing.kind === "move" ? HOLDS[doing.id] : undefined;
    for (const kind of ["hanky", "ribbon"] as const)
      for (const [i, s] of (["R", "L"] as const).entries()) {
        const c = this.all[kind][i]!;
        const on = h?.kind === kind;
        if (!on && !c.there) continue;
        c.frame(on, t.bones.where(`hand${s}`), t.bones.way(`hand${s}`), i ? -1 : 1, h?.twirl ? (i ? -spin : spin) : null, t.bones.world, dt);
      }
  }

  dispose() {
    for (const c of [...this.all.hanky, ...this.all.ribbon]) c.dispose();
  }
}
