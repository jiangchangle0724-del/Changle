/** 团子 where somebody's face would be (its picture has a wide margin all round, which a face has not). */
export function DangoFace({ size, pose = "idle" }: { size: number; pose?: "idle" | "point" }) {
  return (
    <span className="dgp-dango" style={{ width: size, height: size }}>
      <img src={`/art/v1/mascot/${pose}.webp`} alt="" draggable={false} />
    </span>
  );
}
