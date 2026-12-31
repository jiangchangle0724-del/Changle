import { Eye, EyeOff } from "lucide-react";
import { useMemo, useState } from "react";
import { GameShell } from "../../games/GameShell";
import { Clauses } from "../../home/wish/Clauses";
import { GAME_BY_ID } from "../../games/registry";
import { haptic, sfx } from "../../lib/sfx";
import { useStaysLit } from "../../lib/wakeLock";
import { CARDS } from "../../shared/passphrase/rules";
import { usePenaltyText, useStore } from "../../store";
import { Pair } from "./Agents";
import { Board, useArt } from "./Board";
import { readKey } from "./keycode";
import { Score } from "./Parts";
import { Night } from "./Scene";
import { rulesText, teamName } from "./say";

/** Which cards this captain has crossed out, for the code they have open (a page that was closed comes back as it was). */
const OFF = "changle.passphrase.key";
function crossed(code: string): boolean[] {
  try {
    const [was, up] = (localStorage.getItem(OFF) ?? "").split(" ");
    if (was === code && up?.length === CARDS) return [...up].map((x) => x === "1");
  } catch {
    // (private browsing)
  }
  return Array(CARDS).fill(false);
}
function keep(code: string, up: boolean[]) {
  try {
    localStorage.setItem(OFF, `${code} ${up.map(Number).join("")}`);
  } catch {
    // (as above: then a reload starts from none)
  }
}

/**
 * 底牌 on a captain's own phone (/g/passphrase/play?c=…, scanned off the phone in the middle of the table: KeyCode.tsx).
 * The other phone knows nothing of this one, so what turns over on the table is tapped here as well.
 */
export function KeyPage({ code, onBack, onPlay }: { code: string; onBack: () => void; /** the game itself, on this phone */ onPlay: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const key = useMemo(() => readKey(code), [code]);
  const [up, setUp] = useState(() => crossed(code));
  const [hidden, setHidden] = useState(false);
  useArt(key?.night);
  useStaysLit(true);
  const shell = { title: GAME_BY_ID.passphrase.name, rules: rulesText(lang, custom).map((line) => <p key={line}>{line}</p>), onBack, penalty: null, onPenaltyDone: () => {}, counted: true };

  if (!key)
    return (
      <GameShell
        {...shell}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={onPlay}>
            {zh ? "自己开一局" : "Start a game here"}
          </button>
        }
      >
        <div className="psp-lost">
          <Pair />
          <h2>{zh ? "这个码不完整" : "Part of this code is missing"}</h2>
          <p><Clauses>{zh ? "回到桌上那部手机，点「底牌码」，再扫一次" : "Go back to the phone on the table, tap Key code, and scan it again"}</Clauses></p>
        </div>
      </GameShell>
    );

  const left = (team: "red" | "blue") => key.owners.filter((o, i) => o === team && !up[i]).length;
  const first = teamName(key.first, zh);
  const score = (
      <Score
        zh={zh}
        waiting={{ red: left("red"), blue: left("blue") }}
        first={key.first}
        turn={null}
        between={
          <button type="button" className="psp-eye" aria-label={hidden ? (zh ? "看底牌" : "Show the key") : zh ? "盖住底牌" : "Cover the key"} onClick={() => (setHidden(!hidden), haptic(8))}>
            {hidden ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
          </button>
        }
      />
  );
  return (
    <GameShell {...shell}>
      <Night night={key.night} />
      <Board
        own
        every
        words={key.words ?? Array<string>(CARDS).fill("")}
        shown={key.owners.map((o, i) => (up[i] ? o : null))}
        up={up}
        zh={zh}
        night={key.night}
        keyed={hidden ? null : key.owners}
        first={key.first}
        onTap={(i) => {
          const next = up.map((x, k) => (k === i ? !x : x));
          setUp(next);
          keep(code, next);
          sfx.tap();
          haptic(8);
        }}
      />
      {score}
      <div className="psp-talk psp-foot">
        <div className="psp-says">
          <p>{key.coop ? (zh ? "底牌，只给队长看。你们找红的" : "The key, for the captain only. You're after the red ones") : zh ? `底牌，只给队长看。${first}先说` : `The key, for captains only. ${first} goes first`}</p>
        </div>
        <div className="psp-does">
          <p className="hint">
            <Clauses>
              {key.words
                ? zh
                  ? "桌上敲开哪扇窗，在这里也点一下"
                  : "When a window opens on the table, tap it here too"
                : zh
                  ? "这部手机上的词和桌上的对不上，看颜色和位置就行"
                  : "This phone has other words than the table: go by the colours and the places"}
            </Clauses>
          </p>
        </div>
      </div>
    </GameShell>
  );
}
