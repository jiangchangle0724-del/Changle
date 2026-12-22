/** The part of the floor the crowd can be on, in scene units: x from -halfWidth to halfWidth, z from far (back) to near (front). */
export interface FloorBox {
  halfWidth: number;
  near: number;
  far: number;
  /** how tall a person stands: the far row's heads have to be on screen too */
  height: number;
}

/** How much of the screen stays clear of the crowd, as fractions of its height (top, bottom) and width (side). */
export interface ScreenMargins {
  top: number;
  bottom: number;
  side: number;
}

export interface Framing {
  position: [number, number, number];
  target: [number, number, number];
  /** vertical field of view, degrees */
  fov: number;
}

/**
 * The camera that shows the whole floor as big as the screen allows: the front row's feet just above
 * the bottom margin, everyone across the width inside the side margins, the back row's heads under the
 * top margin. Whatever room is left over stays at the top, where the far side of the place shows.
 * A camera at a fixed downward tilt (pitch) and field of view, moved back just as far as it needs.
 */
export function frameFloor(aspect: number, box: FloorBox, margins: ScreenMargins, pitchDegrees = 50, fovDegrees = 24): Framing {
  const ratio = Number.isFinite(aspect) && aspect > 0.2 ? Math.min(aspect, 5) : 16 / 9;
  const pitch = (Math.min(85, Math.max(10, pitchDegrees)) * Math.PI) / 180;
  const fov = Math.min(80, Math.max(8, fovDegrees));
  const tanY = Math.tan((fov * Math.PI) / 360);
  const tanX = tanY * ratio;
  const up = { y: Math.cos(pitch), z: -Math.sin(pitch) };
  const forward = { y: -Math.sin(pitch), z: -Math.cos(pitch) };
  const bottomLimit = -1 + 2 * margins.bottom;
  const topLimit = 1 - 2 * margins.top;
  const sideLimit = 1 - 2 * margins.side;

  // a point's place on screen (-1..1 both ways) for a camera this far back, looking at (0, 0, targetZ)
  const project = (distance: number, targetZ: number, x: number, y: number, z: number) => {
    const cy = distance * Math.sin(pitch);
    const cz = targetZ + distance * Math.cos(pitch);
    const dy = y - cy;
    const dz = z - cz;
    const depth = dy * forward.y + dz * forward.z;
    return { x: x / (depth * tanX), y: (dy * up.y + dz * up.z) / (depth * tanY) };
  };
  // where to look so the front row's feet sit on the bottom margin (moving the camera forward slides the floor up the screen)
  const targetFor = (distance: number) => {
    let lo = box.far - 40;
    let hi = box.near + 40;
    for (let step = 0; step < 60; step++) {
      const mid = (lo + hi) / 2;
      if (project(distance, mid, 0, 0, box.near).y > bottomLimit) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  };
  const fits = (distance: number) => {
    const targetZ = targetFor(distance);
    const top = project(distance, targetZ, 0, box.height, box.far).y;
    const side = Math.max(
      Math.abs(project(distance, targetZ, box.halfWidth, 0, box.near).x),
      Math.abs(project(distance, targetZ, box.halfWidth, box.height, box.near).x)
    );
    return top <= topLimit && side <= sideLimit;
  };
  let near = 2;
  let far = 400;
  for (let step = 0; step < 50; step++) {
    const mid = (near + far) / 2;
    if (fits(mid)) far = mid;
    else near = mid;
  }
  const distance = far;
  const targetZ = targetFor(distance);
  return {
    position: [0, distance * Math.sin(pitch), targetZ + distance * Math.cos(pitch)],
    target: [0, 0, targetZ],
    fov
  };
}

/** A part of the screen, as fractions of its width and height from its top left corner. */
export interface ScreenPart {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * The camera that shows the whole floor inside one part of the screen, as big as fits there, the place
 * going on past it on every side (the big screen's lobby: the warm-up is played between the title, the
 * code to scan and the players along the foot). The same lens and tilt as the game's own view, so the
 * camera can fly from one to the other: it only stands further off, and to the side.
 */
export function frameFloorIn(aspect: number, box: FloorBox, part: ScreenPart, pitchDegrees = 50, fovDegrees = 24): Framing {
  const ratio = Number.isFinite(aspect) && aspect > 0.2 ? Math.min(aspect, 5) : 16 / 9;
  const pitch = (Math.min(85, Math.max(10, pitchDegrees)) * Math.PI) / 180;
  const fov = Math.min(80, Math.max(8, fovDegrees));
  const tanY = Math.tan((fov * Math.PI) / 360);
  const tanX = tanY * ratio;
  const up = { y: Math.cos(pitch), z: -Math.sin(pitch) };
  const forward = { y: -Math.sin(pitch), z: -Math.cos(pitch) };
  // the part's edges on the projection's own scale (-1 to 1, up is up)
  const want = { left: part.left * 2 - 1, right: part.right * 2 - 1, top: 1 - part.top * 2, bottom: 1 - part.bottom * 2 };
  /** the floor's box on screen, for a camera this far back that looks at (x, 0, z) */
  const bounds = (distance: number, targetX: number, targetZ: number) => {
    const seen = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity };
    for (const x of [-box.halfWidth, box.halfWidth])
      for (const y of [0, box.height])
        for (const z of [box.near, box.far]) {
          const dy = y - distance * Math.sin(pitch);
          const dz = z - targetZ - distance * Math.cos(pitch);
          const depth = dy * forward.y + dz * forward.z;
          const px = (x - targetX) / (depth * tanX);
          const py = (dy * up.y + dz * up.z) / (depth * tanY);
          seen.left = Math.min(seen.left, px);
          seen.right = Math.max(seen.right, px);
          seen.top = Math.max(seen.top, py);
          seen.bottom = Math.min(seen.bottom, py);
        }
    return seen;
  };
  /** where to look so the floor sits in the middle of the part (a step or two of correction each way is exact enough) */
  const centred = (distance: number) => {
    let x = 0;
    let z = 0;
    let seen = bounds(distance, x, z);
    for (let step = 0; step < 24; step++) {
      x += ((seen.left + seen.right - want.left - want.right) / 2) * distance * tanX * 0.9;
      z -= ((seen.top + seen.bottom - want.top - want.bottom) / 2) * distance * tanY * 0.9;
      seen = bounds(distance, x, z);
    }
    return { x, z, seen };
  };
  let near = 4;
  let far = 400;
  for (let step = 0; step < 40; step++) {
    const mid = (near + far) / 2;
    const { seen } = centred(mid);
    if (seen.right - seen.left <= want.right - want.left && seen.top - seen.bottom <= want.top - want.bottom) far = mid;
    else near = mid;
  }
  const { x, z } = centred(far);
  return { position: [x, far * Math.sin(pitch), z + far * Math.cos(pitch)], target: [x, 0, z], fov };
}
