import { Shuffle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { sliceLabel, type Slice } from "../../data/wheel";
import { hitsOf } from "../../data/wheelNight";
import { playOf } from "../../data/wheelPlays";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import { Crew, HitCall, type Mate } from "../../games/wheel/Crew";
import type { Show } from "../../games/wheel/engine";
import { colorsFor } from "../../games/wheel/looks";
import { GoButton, WheelAsk, WheelCard, WheelName, WheelToast } from "../../games/wheel/parts";
import { caughtWords, Rules } from "../../games/wheel/Plays";
import { SendSheet, type Tonight } from "../../games/wheel/Send";
import { WheelShop } from "../../games/wheel/Shop";
import { PutIn, PutInAsk, PutInHead, WhoseSlice } from "../../games/wheel/Write";
import { wheelSfx } from "../../games/wheel/sound";
import { useSideways, WheelStage } from "../../games/wheel/Stage";
import { WheelPulse } from "../../games/wheelUi";
import { GAME_BY_ID } from "../../games/registry";
import { Sheet } from "../../components/Sheet";
import { UI } from "../../i18n";
import type { SeatView, WheelSliceView, WheelView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { first } from "../names";
import { NetFrame, useFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers } from "../players";
import { useRoom } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { useNetWheel } from "../useNetWheel";
import { HostButton, HostRow, joinNames, SeatPicker, useYourTurn, Waiting } from "./common";
import { useHit } from "./wheelHit";
import "../../games/wheel.css";

// (the end of the night comes with the first landing, long before anybody asks for it)
const loadFinale = () => import("../../games/wheel/finale/Finale");
const Finale = lazy(loadFinale);

/**
 * 命运转盘 at an online table: the same wheel as on one phone (games/wheel/Stage.tsx), turning on every
 * phone at once. Whoever's turn it is flings it; the cards, the names and what comes next stand over
 * its foot, and each turn hands over to the next by itself. 大家来写: everyone puts a slice on it from
 * their own phone (games/wheel/Write.tsx).
 */
export function NetWheel({ v, onLeave }: { v: WheelView; onLeave: () => void }) {
  const { me, isHost, g, nameOf, room, pens, now } = useRoom();
  const { ui, tr, lang, sound, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  // a built-in drinking slice reads as the table's own penalty, when the host set one
  const label = (s: WheelSliceView) => tr(sliceLabel(s, custom));
  const players = usePlayers();
  const mine = v.turn === me;
  const canAct = mine || isHost;
  const mySpin = v.phase === "spin" && mine;
  const [editing, setEditing] = useState(false);
  /** a guest takes the wheel home, as a picture (the host's shelf has the same) */
  const [keeping, setKeeping] = useState(false);
  const loud = (room?.screens ?? 0) > 0 ? 0.3 : 0.55;
  const w = useNetWheel({ v, label, lang, dry: custom, hand: mySpin, sound, vol: mine ? 1 : loud });
  useYourTurn(mySpin);

  const result = v.result !== null ? v.slices[v.result] : null;
  const colors = colorsFor(v.slices.length);
  const tint = v.result !== null ? colors[v.result] : colors[0];
  /** what it stopped on is up, and the table has moved on to what that means */
  const shown = !w.moving && v.phase !== "spin" && v.phase !== "spinning" && v.phase !== "fate";
  const chosen = w.names && w.landed !== null ? w.names.list[w.landed] : null;
  const doer = v.doer ?? v.turn;
  const others = players.filter((p) => p.id !== v.turn);

  // 小游戏, 立规矩: whoever spun and the host say whom it caught, everybody else says it for themselves
  const say = caughtWords(zh);
  const play = shown && v.phase === "prompt" && v.play ? playOf(v.play.id) : undefined;
  const isIn = v.play?.in ?? [];
  const runs = canAct || players.some((p) => p.id === v.turn && !p.on);
  const [caught, setCaught] = useState<string[] | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const game = play?.kind === "game" ? play.id : null;
  useEffect(() => setCaught(null), [game, v.turn]);
  // (the rule that was asked about is over, or the wheel is off again)
  const asked = v.rules?.find((r) => r.id === broken);
  const quiet = !w.close && v.phase !== "write" && v.phase !== "end";
  useEffect(() => {
    if (broken && (!asked || !quiet)) setBroken(null);
  }, [broken, asked, quiet]);

  const over = (shown && (v.phase === "prompt" || v.phase === "pick")) || !!broken;
  const sideways = useSideways();
  const beside = sideways && (over || (shown && canAct));
  useEffect(() => w.wheel.makeRoom(beside), [w.wheel, beside]);

  // 大家来写: everyone is writing, each on their own phone
  const write = v.phase === "write" ? (v.write ?? null) : null;
  // whose slice it landed on: nobody hears before it has, and the stamp says it again
  const by = v.by && v.phase === "spinning" && !w.moving && w.landed !== null ? v.by : null;
  // one of mine has come up, or I sat down after the writing: a new one can go in, or not
  const [putting, setPutting] = useState(false);
  const [noThanks, setNoThanks] = useState(false);
  const [onItsWay, setOnItsWay] = useState(false);
  useEffect(() => {
    if (by === me) setNoThanks(false);
  }, [by, me]);
  useEffect(() => {
    if (!onItsWay) return;
    const id = window.setTimeout(() => setOnItsWay(false), 2400);
    return () => window.clearTimeout(id);
  }, [onItsWay]);
  const top = v.night?.top;
  const whose = players.findIndex((p) => p.id === top?.by);
  const tonight: Tonight = { net: true, people: players, wrote: !!v.wrote, ready: v.ready, night: v.night && { spins: v.night.spins, top: top && { ...top, by: whose < 0 ? undefined : whose } } };

  const asks = !!v.due && !noThanks && v.phase === "spin" && !w.close;

  // 被抽中几次: by everybody over the wheel, and at a landing whom it is for
  const mates: Mate[] = players.map((s) => ({ id: s.id, name: s.name, n: hitsOf(v.had?.[s.id]), color: AV_COLORS[seatColor(s)], away: !s.on, face: (mood) => <Sitter seat={s} mood={s.on ? mood : "sleep"} later /> }));
  const hit = useHit(v, w, players);
  // 掉线: whose phone is gone. Their turn comes all the same, and the wheel turns for them (shared/engine/games/wheel.ts)
  const off = (id: string) => players.some((p) => p.id === id && !p.on);
  const gone = useGone(players, me);

  // 结束: the show, and the night's summary, on every screen at once
  const ended = v.phase === "end" ? (v.over ?? null) : null;
  const [ending, setEnding] = useState<{ show: Show; sum: boolean } | null>(null);
  const spun = (v.night?.spins ?? 0) > 0;
  useEffect(() => {
    if (!spun) return;
    const id = window.setTimeout(() => void loadFinale().catch(() => {}), 1500);
    return () => window.clearTimeout(id);
  }, [spun]);

  const help = (
    <>
      <p>
        {zh
          ? "轮到谁谁转：用手指甩转盘，或者点按钮（按住能蓄力）。转盘在每部手机上一起转，指针停在哪一格就照那一格做，然后自动轮到下一个。"
          : "Whoever's turn it is spins: fling the wheel, or tap the button (hold it to wind up). It turns on every phone at once. Do what the slice under the pointer says; then it's the next person's turn."}
      </p>
      <p>
        {zh
          ? "停在小游戏上，全桌一起玩，谁中招谁在自己手机上点一下，转的人和主人也能替 TA 点。停在规矩上，这条规矩管到 TA 下次转；有人犯规，谁都可以点一下转盘下面的那条。现成的转盘，玩过的格子会换成新的。"
          : "On a game, the whole table plays; whoever it catches taps their own phone, or the spinner or the host does it for them. A rule holds until whoever spun it spins again: when somebody breaks it, anybody can tap it under the wheel. On a ready-made wheel, what you've played makes room for something new."}
      </p>
      <p>
        {zh
          ? "主人点转盘下面那一行，可以换一套转盘、自己写每一格，或者选「大家来写」：每个人用自己的手机往转盘里塞，转到了才知道是谁塞的。也可以让转盘再转一次，点名谁来做。每个人被抽中了几次，头像下面看得到；玩够了，主人点「结束」，看今晚的总结。"
          : "The host can tap the line under the wheel to swap wheels, write the slices, or have everyone put some in from their own phone: whose it was comes out when the wheel stops on it. A second spin can also pick who does it. Under everyone's face is how often the wheel has picked them; when you've had enough, the host taps End and it sums up the night."}
      </p>
      <p>
        {zh
          ? "掉线躲不掉：转盘替 TA 转，在 TA 回来之前，被抽中的机会是别人的两倍。点一个人的头像，可以发起投票，过半数同意就请 TA 离席。"
          : "A phone that drops is no way out: the wheel spins for them, and until they're back they're twice as likely to be picked. Tap a face to start a vote: if more than half agree, they leave the table."}
      </p>
    </>
  );
  return (
    <NetFrame title={UI.gameWheel} rules={help} onLeave={onLeave} className="net-wheel" dock={!write && (!ended || !!ending?.sum)}>
      {ended ? null : write ? (
        <PutInHead
          title={zh ? "大家来写" : "Fill the wheel"}
          line={
            zh
              ? `每人往转盘里塞 ${write.each} 格，转到了才知道是谁塞的`
              : `${write.each === 1 ? "One slice" : `${["", "", "Two", "Three", "Four"][write.each] ?? write.each} slices`} each. Whose is whose comes out when the wheel stops`
          }
        />
      ) : (
        <Everybody people={mates} turn={v.turn} me={me} hold={w.close || pens.length > 0} lang={lang} onHit={() => sound && wheelSfx.pop()} />
      )}
      <HitCall hit={hit} people={mates} lang={lang} />
      <WheelPulse color={tint} on={shown && v.phase === "result" && result?.id === "all" && !w.still} />
      <WheelStage
        wheel={w.wheel}
        slices={w.faces}
        sizes={w.sizes}
        side={w.side}
        front={w.front}
        hand={mySpin && !w.moving && !editing && !broken}
        show={ended ? (ending?.show ?? null) : null}
        className={ended ? (ending?.sum ? "is-sum" : "is-show") : w.close ? "is-close" : ""}
        label={zh ? `转盘，${v.slices.length} 格：${v.slices.map(label).join("、")}` : `A wheel of ${v.slices.length}: ${v.slices.map(label).join(", ")}`}
        onPoke={() => {
          if (w.moving) return;
          w.wheel.poke(performance.now());
          if (sound) wheelSfx.poke();
        }}
      >
        <p className={`wheel-result ${w.still ? "" : "ui-visually-hidden"}`} style={{ color: chosen ? w.faces[w.landed!]?.color : tint }} role="status">
          {ended || w.moving || !w.close ? "" : chosen ? nameOf(chosen) : result ? label(result) : ""}
        </p>
        <AnimatePresence>
          {w.nudged && mySpin && !w.moving ? (
            <WheelToast key="nudge">{zh ? "再用力一点" : "Harder than that"}</WheelToast>
          ) : onItsWay ? (
            <WheelToast key="way">{zh ? "下一轮就在转盘上" : "On the wheel from the next turn"}</WheelToast>
          ) : gone && !w.close && !write && !ended ? (
            <WheelToast key={`gone-${gone}`}>{zh ? `${first(nameOf(gone))}掉线了，更容易被抽中` : `${nameOf(gone)}'s phone dropped: picked more often now`}</WheelToast>
          ) : null}
        </AnimatePresence>
      </WheelStage>
      {!!v.rules?.length && !write && !ended && <Rules rules={v.rules} name={(id) => first(nameOf(id))} away={w.close || !!broken} onTap={players.some((p) => p.id === me) ? setBroken : undefined} />}

      <AnimatePresence>
        {by && (
          <WhoseSlice key={by} face={<SeatFace seat={room?.seats.find((s) => s.id === by)} size={34} />}>
            {by === me ? (by === v.turn ? (zh ? "你自己塞的！" : "Your own idea!") : zh ? "你塞的！" : "That one's yours!") : by === v.turn ? (zh ? `${nameOf(by)} 自己塞的！` : `${nameOf(by)}'s own idea!`) : zh ? `${nameOf(by)} 塞的` : `${nameOf(by)} put this in`}
          </WhoseSlice>
        )}
      </AnimatePresence>

      {ended && (
        <Suspense fallback={null}>
          <Finale
            key={ended.at}
            guests={players.map((s) => ({ id: s.id, name: s.name, color: AV_COLORS[seatColor(s)], had: v.had?.[s.id] ?? {}, c: seatColor(s), h: s.h, seat: s }))}
            dry={custom}
            spins={v.night?.spins ?? 0}
            ms={ended.ms}
            most={top ? { slice: v.slices[top.i] as Slice, n: top.n, by: top.by && nameOf(top.by) } : null}
            clock={() => (now() - ended.at) / 1000}
            from={w.wheel.turned}
            loud={!sound || (room?.screens ?? 0) > 0 ? 0 : isHost ? 1 : 0.35}
            onStage={setEnding}
            face={(id, mood) => {
              const seat = room?.seats.find((s) => s.id === id);
              return seat && <Sitter seat={seat} mood={mood} later />;
            }}
            me={me}
            net
          />
        </Suspense>
      )}
      {ended && ending?.sum && (
        <div className="wf-foot" data-follow="no">
          {isHost ? (
            <div className="wf-ways">
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => g("back")}>
                {zh ? "接着转" : "Keep going"}
              </button>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => g("again")}>
                {zh ? "再来一局" : "Play again"}
              </button>
            </div>
          ) : (
            <Waiting>{zh ? "等主人再开一局" : "Waiting for the host to start another"}</Waiting>
          )}
        </div>
      )}
      {write && <Writing write={write} dry={custom} sound={sound} />}
      {!write && !ended &&
        (asks ? (
          <PutInAsk go={v.due === "late" ? (zh ? "塞一格" : "Add one") : zh ? "换个新的" : "New one"} onYes={() => setPutting(true)} onNo={() => setNoThanks(true)}>
            {v.due === "late" ? (zh ? "这里还没有你塞的" : "None are yours yet") : zh ? "你塞的被转到了" : "Yours came up"}
          </PutInAsk>
        ) : (
          <WheelName slices={v.slices as Slice[]} ready={v.ready} heat={v.heat} fate={v.who === "fate"} wrote={!!v.wrote} away={w.close || !!broken} disabled={w.close || !!broken} onOpen={isHost ? () => setEditing(true) : undefined} onKeep={() => setKeeping(true)} onEnd={isHost && spun ? () => g("finish") : undefined} />
        ))}

      {!write && !ended && (
        <div className={`wheel-foot ${w.moving || (w.close && !shown) || over ? "is-away" : ""}`}>
          {v.phase === "result" ? (
            canAct ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
                {ui("next")}
              </button>
            ) : null
          ) : mine ? (
            <GoButton wheel={w.wheel} sound={sound} disabled={!mySpin || w.moving} onGo={(speed) => w.wheel.fling(speed, performance.now())}>
              <span className="wheel-go-say">{v.again ? (zh ? "再转一次！" : "Spin again!") : zh ? "轮到你，转！" : "Your turn: spin!"}</span>
            </GoButton>
          ) : off(v.turn) ? (
            <Waiting>
              {v.extra ? (zh ? `${first(nameOf(v.turn))}掉线了，加转一把` : `${nameOf(v.turn)}'s phone dropped: an extra spin`) : zh ? `${first(nameOf(v.turn))}掉线了，转盘替 TA 转` : `${nameOf(v.turn)}'s phone dropped: the wheel spins for them`}
            </Waiting>
          ) : (
            <Waiting>{zh ? `等 ${nameOf(v.turn)} 转` : `Waiting for ${nameOf(v.turn)} to spin`}</Waiting>
          )}
        </div>
      )}

      <AnimatePresence>
        {asked && quiet ? (
          <WheelAsk key="broke" title={tr(playOf(asked.id)?.ask ?? { zh: say.broke, en: say.broke })} color={tint}>
            <p className="wheel-ask-line">{tr(playOf(asked.id)?.label ?? { zh: "", en: "" })}</p>
            <SeatPicker
              onPick={(pid) => {
                g("broke", { rule: asked.id, who: pid });
                setBroken(null);
              }}
            />
            <button type="button" className="btn btn-ghost btn-lg wheel-fate" onClick={() => setBroken(null)}>
              {say.nobody}
            </button>
          </WheelAsk>
        ) : play && caught && runs ? (
          <WheelAsk key="caught" title={say.ask} color={tint}>
            <SeatPicker selected={play.one ? undefined : caught} onPick={(pid) => (play.one ? g("lost", { who: [pid] }) : setCaught((x) => (x?.includes(pid) ? x.filter((id) => id !== pid) : [...(x ?? []), pid])))} />
            <div className="wheel-card-ways">
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => setCaught(null)}>
                {say.back}
              </button>
              {!play.one && (
                <button type="button" className="btn btn-primary btn-lg" disabled={!caught.length} onClick={() => g("lost", { who: caught })}>
                  {say.these(caught.length)}
                </button>
              )}
            </div>
          </WheelAsk>
        ) : play && v.prompt ? (
          <WheelCard
            key={`play-${play.id}`}
            kind={play.kind}
            who={nameOf(doer)}
            face={<SeatFace seat={room?.seats.find((s) => s.id === doer)} size={34} />}
            title={tr(play.label)}
            text={v.prompt}
            color={tint}
            deal={v.prompt.zh}
            foot={
              play.kind === "rule" ? (
                <>
                  <p className="wheel-card-no">{play.tap ? tr(play.tap) : say.tap}</p>
                  {runs && (
                    <div className="wheel-card-ways">
                      <button type="button" className="btn btn-primary btn-lg" onClick={() => g("done")}>
                        {say.got}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {isIn.length > 0 && (
                    <ul className="wheel-in" aria-label={say.ask}>
                      {isIn.map((id) => (
                        <li key={id}>
                          <span aria-hidden="true">
                            <SeatFace seat={room?.seats.find((s) => s.id === id)} size={28} />
                          </span>
                          <span>{first(nameOf(id))}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {runs ? (
                    <div className="wheel-card-ways">
                      <button type="button" className="btn btn-ghost btn-lg" onClick={() => (isIn.length ? setCaught(isIn) : g("lost", { who: [] }))}>
                        {isIn.length ? say.more : say.none}
                      </button>
                      <button type="button" className="btn btn-primary btn-lg" onClick={() => (isIn.length ? g("lost", { who: isIn }) : setCaught([]))}>
                        {isIn.length ? say.these(isIn.length) : say.who}
                      </button>
                    </div>
                  ) : players.some((p) => p.id === me) ? (
                    <div className="wheel-card-ways">
                      <button type="button" className={`btn btn-lg ${isIn.includes(me) ? "btn-ghost" : "btn-primary"}`} aria-pressed={isIn.includes(me)} onClick={() => g("in", { on: !isIn.includes(me) })}>
                        {isIn.includes(me) ? say.not : say.me}
                      </button>
                    </div>
                  ) : null}
                </>
              )
            }
          />
        ) : shown && v.phase === "prompt" && v.prompt ? (
          <WheelCard
            key="card"
            kind={v.promptKind === "dare" ? "dare" : "truth"}
            who={nameOf(doer)}
            face={<SeatFace seat={room?.seats.find((s) => s.id === doer)} size={34} />}
            title={result ? label(result) : ""}
            text={v.prompt}
            color={tint}
            deal={v.prompt.zh}
            foot={
              doer === me || canAct ? (
                <div className="wheel-card-ways">
                  {(doer === me || (isHost && off(doer))) && (
                    <button type="button" className="btn btn-penalty btn-lg" onClick={() => g("pass")}>
                      {doer === me ? ui("pass") : zh ? "TA 认罚" : "They pay"}
                    </button>
                  )}
                  <button type="button" className="btn btn-jade btn-lg" onClick={() => g("done")}>
                    {zh ? "做完了" : "Done"}
                  </button>
                </div>
              ) : (
                <p className="wheel-card-no">{zh ? `看 ${nameOf(doer)} 的` : `Over to ${nameOf(doer)}`}</p>
              )
            }
          />
        ) : shown && v.phase === "pick" ? (
          <WheelAsk key="ask" title={mine ? (custom ? (zh ? "你说罚谁？" : "Who takes the penalty?") : zh ? "你说谁喝？" : "Who drinks?") : custom ? (zh ? `${nameOf(v.turn)} 在挑谁受罚` : `${nameOf(v.turn)} is choosing who takes the penalty`) : zh ? `${nameOf(v.turn)} 在挑谁喝` : `${nameOf(v.turn)} is choosing who drinks`} color={tint}>
            {canAct && (
              <>
                <SeatPicker only={others.map((p) => p.id)} onPick={(pid) => g("pick", { target: pid })} />
                {others.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-lg wheel-fate" onClick={() => g("fate")}>
                    <Shuffle size={18} aria-hidden="true" /> {zh ? "让命运来挑" : "Let fate pick"}
                  </button>
                )}
              </>
            )}
          </WheelAsk>
        ) : null}
      </AnimatePresence>

      <HostRow>
        {!ended && v.phase !== "spinning" && v.phase !== "fate" && !w.moving && !mine && (
          <motion.span initial={false}>
            <HostButton onClick={() => g("skip", { at: `${v.phase}:${v.turn}` })}>{ui("skip")}</HostButton>
          </motion.span>
        )}
      </HostRow>

      <Sheet open={putting && !!v.due} onClose={() => setPutting(false)} gel={GAME_BY_ID.wheel.gel} title={zh ? "往转盘里塞一格" : "Put one on the wheel"}>
        <PutIn
          mine={[]}
          taken={v.slices.map((x) => x.label.zh)}
          each={1}
          dry={custom}
          sound={sound}
          onPut={(list) => {
            g("put", { slices: list });
            setPutting(false);
            setOnItsWay(true);
          }}
        />
      </Sheet>
      {isHost && (
        <WheelShop
          open={editing}
          onClose={() => setEditing(false)}
          slices={v.slices as Slice[]}
          ready={v.ready}
          onUse={(list, ready) => g("slices", { slices: list, ...(ready ? { ready } : {}) })}
          onWrite={players.length > 1 ? () => g("write") : undefined}
          heat={v.heat}
          onHeat={(heat) => g("heat", { heat: family ? 1 : heat })}
          doer={v.who}
          onDoer={(who) => g("who", { who })}
          tonight={tonight}
        />
      )}
      <SendSheet open={keeping} onClose={() => setKeeping(false)} gel={GAME_BY_ID.wheel.gel} slices={v.slices as Slice[]} tonight={tonight} />
    </NetFrame>
  );
}

/** Everybody over the wheel, each a tap away from who they are (and, for whoever has gone, from the vote on whether they should leave). */
function Everybody(props: Parameters<typeof Crew>[0]) {
  const { room } = useRoom();
  const { openPerson, openDress } = useFrame();
  return (
    <Crew
      {...props}
      onTap={(id) => {
        const seat = room?.seats.find((s) => s.id === id);
        if (id === props.me) openDress();
        else if (seat) openPerson(seat);
      }}
    />
  );
}

/** A phone is often back within a moment: only then it has dropped. And it's said once, for this long. */
const GONE_AFTER = 3000;
const GONE_SAID = 4200;
/** Whose phone has just dropped, for everyone to hear what that means for them. */
function useGone(players: readonly SeatView[], me: string): string | null {
  const [gone, setGone] = useState<string | null>(null);
  const off = players.filter((p) => !p.on && p.id !== me).map((p) => p.id).join();
  const known = useRef<string[] | null>(null);
  useEffect(() => {
    const now = off ? off.split(",") : [];
    // (whoever had dropped before this phone came in is old news)
    known.current = known.current?.filter((id) => now.includes(id)) ?? now;
    if (now.every((id) => known.current!.includes(id))) return;
    const id = window.setTimeout(() => {
      const fresh = now.filter((x) => !known.current!.includes(x));
      known.current = now;
      if (fresh.length) setGone(fresh[fresh.length - 1]);
    }, GONE_AFTER);
    return () => window.clearTimeout(id);
  }, [off]);
  useEffect(() => {
    if (!gone) return;
    const id = window.setTimeout(() => setGone(null), GONE_SAID);
    return () => window.clearTimeout(id);
  }, [gone]);
  return gone && off.split(",").includes(gone) ? gone : null;
}

/** 大家来写, under the disc with everyone's name: what this phone puts in, then who the table still waits for. */
function Writing({ write, dry, sound }: { write: NonNullable<WheelView["write"]>; dry: boolean; sound: boolean }) {
  const { me, isHost, g, nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const missing = Object.keys(write.in).filter((id) => write.in[id] < write.each);
  const some = Object.values(write.in).some((n) => n > 0);
  const playing = me in write.in;
  const done = !playing || !missing.includes(me);
  const others = missing.filter((id) => id !== me);
  const wait = !missing.length ? (zh ? "人齐了，翻开！" : "All in. Here it comes!") : others.length > 4 ? (zh ? `等 ${others.length} 个人写好` : `Waiting for ${others.length} people`) : zh ? `等 ${joinNames(others.map(nameOf), lang)} 写好` : `Waiting for ${joinNames(others.map(nameOf), lang)}`;
  const foot = (
    <>
      <p className="wheel-writing-wait" role="status">
        {wait}
      </p>
      {isHost && missing.length > 0 && (
        <button type="button" className="btn btn-primary btn-lg" disabled={!some} onClick={() => g("up")}>
          {zh ? "不等了，翻开" : "Don't wait: turn it over"}
        </button>
      )}
    </>
  );
  return (
    <div className="wheel-writing">
      {playing && <PutIn mine={write.mine as Slice[]} taken={write.taken} each={write.each} dry={dry} sound={sound} onPut={(list) => g("put", { slices: list })} />}
      {done && foot}
      <HostRow>
        <HostButton onClick={() => g("write", { on: false })}>{zh ? "不写了" : "Never mind"}</HostButton>
      </HostRow>
    </div>
  );
}
