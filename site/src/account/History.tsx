/** One line of the games someone played, as the server gives it (worker/hub.ts history). */
export type HistoryRow = { id: number; game: string; mode: "online" | "single" | string; room: string; players: string[]; drinks: number; minutes: number; at: number };
