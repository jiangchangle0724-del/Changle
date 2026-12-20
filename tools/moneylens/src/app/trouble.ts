export type Trouble = "signed-out" | "busy" | "offline" | "server";

/** Why an answer is not the one asked for. Not let in any more (401, 403) is "signed out": the screen behind this one says which. */
export function troubleOf(answer: { status: number } | null): Trouble {
  if (answer === null) return "offline";
  if (answer.status === 401 || answer.status === 403) return "signed-out";
  // (too many requests from this address in a minute: nothing is wrong with the server)
  return answer.status === 429 ? "busy" : "server";
}
