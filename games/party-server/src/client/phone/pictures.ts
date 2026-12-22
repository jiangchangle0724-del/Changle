// Where the drawn pictures are (scripts/covers.cjs): each song's cover, each 团子's face, and it
// standing (-a) and jumping (-b).
export const cover = (id: string) => `/party/covers/${id}.webp?v=__COVERS__`;
export const face = (look: number, pose: "" | "-a" | "-b" = "") => `/party/people/${look}${pose}.webp?v=__PEOPLE__`;
