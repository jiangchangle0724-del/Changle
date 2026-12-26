import { Crown } from "lucide-react";
import type { Team } from "../../shared/passphrase/rules";
import { Stand, type Stander } from "../stand/Stand";
import { teamName } from "./say";
import "./board.css";

/** One of each, over the teams. */
export const Pair = () => (
  <div className="psp-pair">
    {["red1", "blue2"].map((x) => (
      <img key={x} src={`/art/v1/passphrase/${x}.webp`} alt="" width={360} height={360} draggable={false} />
    ))}
  </div>
);

/** A team of 接头暗号 on its stand: every agent in the team's hat, the captain behind dark glasses. `team` null: the one who guesses for both. */
export function Agents({ team, people, captain, zh, me, join, onPerson, label }: { team: Team | null; people: Stander[]; captain?: string | null; zh: boolean; me?: { id: string; name: string }; join?: { says: string; go: () => void }; /** a finger on somebody makes them the captain */ onPerson?: (id: string) => void; label?: (who: Stander) => string | undefined }) {
  return (
    <Stand
      color={team ? `var(--${team === "red" ? "gel-coral" : "gel-cyan"})` : "var(--gel-amber)"}
      name={team ? teamName(team, zh) : zh ? "两边都帮" : "For both"}
      people={people}
      wear={(id) => (team ? `${id === captain ? "cap" : "hat"}-${team}` : undefined)}
      tag={(id) => id === captain && <Crown aria-hidden="true" />}
      me={me}
      join={join}
      onPerson={onPerson}
      label={label}
    />
  );
}
