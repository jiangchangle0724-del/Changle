import { useEffect } from "react";
import { TopBar } from "../../components/TopBar";
import { GAME_BY_ID } from "../../games/registry";
import { useStore } from "../../store";
import { HallButton } from "../../ui/HallButton";
import { HIDE, handOff } from "./link";
import "../../styles/hide.css";

/**
 * 藏在人群里 on one phone: the game's practice page, its levels or a round of your choice against
 * computers hidden in the crowd (playing with friends needs a phone each, from a table).
 */
export function HideSolo({ onBack }: { onBack: () => void }) {
  const { lang, players, sound } = useStore();
  useEffect(() => {
    handOff(players[0]?.name ?? "", lang, sound);
    window.location.assign(`${HIDE}/practice`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="screen">
      <TopBar title={GAME_BY_ID.hide.name} lead={<HallButton lang={lang} onClick={onBack} />} />
      <p className="hint hide-opening">{lang === "zh" ? "正在打开关卡地图…" : "Opening the levels…"}</p>
    </div>
  );
}
