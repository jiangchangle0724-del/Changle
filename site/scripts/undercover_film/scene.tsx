// The stage alone, told what to show from Python: window.__set({cast, looks, shot, light, free}). Dev server only.
import "@fontsource-variable/unbounded/wght.css";
import "@fontsource-variable/figtree/wght.css";
import "/src/styles/tokens.css";
import "/src/styles/global.css";
import "/src/games/Undercover.css";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Stage } from "/src/party/undercover/Stage";
function App() {
  const [s, set] = useState<any>(null);
  const engine = useRef<any>(null);
  useEffect(() => { (window as any).__set = (x: any) => set((o: any) => ({ ...o, ...x })); (window as any).__engine = engine; }, []);
  if (!s) return null;
  return (
    <div className="screen" style={{ position: "fixed", inset: 0 }}>
      <div className="uc-fill" style={{ position: "fixed", inset: 0 }}>
        <Stage cast={s.cast} looks={s.looks} shot={s.shot} light={s.light ?? "on"} watch={s.watch ?? null} free={s.free} engineRef={engine} bulbs={s.bulbs ?? null} threads={s.threads} label="x" />
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
