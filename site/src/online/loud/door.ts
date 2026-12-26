/** 闹一闹 (LoudSheet.tsx) comes when somebody opens it; it is fetched from the moment a finger is on its button. */
export const loadLoud = () => import("./LoudSheet");
export const warmLoud = () => void loadLoud().catch(() => {});
