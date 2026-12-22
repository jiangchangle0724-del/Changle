/** 国王游戏 · everyone at the table in a colour of their own: fifteen people, fifteen colours nobody mixes up. */
export const PEOPLE = ["#ff5fa2", "#31b9ff", "#4be38f", "#ffb82e", "#b072ff", "#ff6b5e", "#2ed3d9", "#f5df3b", "#8c86ff", "#b6e83a", "#ff9cc5", "#ff8c42", "#5b9bff", "#e765f0", "#22d3a6"];
export const colorAt = (i: number) => PEOPLE[(i < 0 ? 0 : i) % PEOPLE.length];
