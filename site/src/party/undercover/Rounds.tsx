import type { UcRole, UndercoverView } from "../../shared/protocol";
import { Name } from "./Words";

type Who = (pid: string) => { name: string; color: number } | undefined;

/**
 * 口供: every round's lines, newest first, so the table can catch someone whose story changed. With
 * the roles out (复盘) it goes from the first round on, with who voted for whom and who went.
 */
export function Rounds({ said, who, lang, roles }: { said: UndercoverView["said"]; who: Who; lang: "zh" | "en"; roles?: Record<string, UcRole> | null }) {
  const zh = lang === "zh";
  const list = roundsOf(said, !!roles);
  const role = (pid: string) => {
    const r = roles?.[pid];
    if (!r || r === "civ") return null;
    return <small> {r === "uc" ? (zh ? "卧底" : "undercover") : zh ? "白板" : "blank"}</small>;
  };
  const name = (pid: string) => {
    const w = who(pid);
    return w ? <Name who={w} /> : <b>{zh ? "走了的人" : "someone who left"}</b>;
  };
  return (
    <div className="uc-rounds">
      {(roles ? list : [...list].reverse()).map((r) => {
        const votes: Record<string, string[]> = {};
        for (const [voter, target] of Object.entries(r.votes ?? {})) (votes[target] ??= []).push(voter);
        return (
          <section key={`${r.round}-${r.pk ? "pk" : ""}`}>
            <h3>{r.pk ? (zh ? `第 ${r.round} 轮，加赛` : `Round ${r.round}, run-off`) : zh ? `第 ${r.round} 轮` : `Round ${r.round}`}</h3>
            <ul>
              {Object.entries(r.desc).map(([pid, line]) => (
                <li key={pid}>
                  {name(pid)}
                  {role(pid)}
                  {zh ? "：" : ": "}
                  {line}
                </li>
              ))}
            </ul>
            {roles &&
              Object.entries(votes)
                .sort((a, b) => b[1].length - a[1].length)
                .map(([target, voters]) => (
                  <p key={target}>
                    {zh ? `${voters.length} 票投 ` : `${voters.length} for `}
                    {name(target)}
                    {role(target)}
                    {zh ? "：" : ": "}
                    {voters.map((x) => who(x)?.name ?? "?").join(zh ? "、" : ", ")}
                  </p>
                ))}
            {roles && r.votes && (
              <p>
                {r.outs ? (
                  // 快局: everyone who was arrested, together
                  r.outs.length ? (
                    <>
                      {zh ? "被捕：" : "Arrested: "}
                      {r.outs.map((id, i) => (
                        <span key={id}>
                          {i > 0 && (zh ? "、" : ", ")}
                          {name(id)}
                        </span>
                      ))}
                    </>
                  ) : zh ? (
                    "没人投票"
                  ) : (
                    "Nobody voted"
                  )
                ) : r.out ? (
                  <>
                    {zh ? "出局：" : "Out: "}
                    {name(r.out)}
                  </>
                ) : zh ? (
                  "平票，没人出局"
                ) : (
                  "A tie, nobody out"
                )}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** The rounds that have something to show: lines, or once the roles are out, votes too. */
export const roundsOf = (said: UndercoverView["said"], votes = false) => said.filter((r) => Object.keys(r.desc).length > 0 || (votes && r.votes && Object.keys(r.votes).length > 0));
