import { type CardId, mapFor, type PlayerView, type Seat, type SeatView, UNDRAFTED } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { factionUi } from '../factions/index.ts';
import { showAllChoices, useAllChoices } from '../lib/allChoices.ts';
import { latestBattle } from '../lib/battle.ts';
import { lawOfUse } from '../lib/choiceText.ts';
import {
  marksFor,
  mentions,
  noMarks,
  optionsLeft,
  playersAsked,
  stageOf,
  type Thing,
} from '../lib/choose.ts';
import { closeDetail, closeDetails, toggleDetail, useDetails } from '../lib/details.ts';
import { goalOf } from '../lib/goal.ts';
import { actingHireling } from '../lib/hirelings.ts';
import { isAbout, lastDeed } from '../lib/lastDeed.ts';
import { groupLog, isNewToTheTable, isSettingUp, sinceLastTurn, wouldUndo } from '../lib/log.ts';
import { makeNames } from '../lib/names.ts';
import { nearWin } from '../lib/nearWin.ts';
import { askedAs } from '../lib/prompt.ts';
import { changesFor } from '../lib/recap.ts';
import { backToNow, lookBack, playedLog, positionsIn } from '../lib/replay.ts';
import { factionsOf } from '../lib/seats.ts';
import { gesture, stopWatching, useRoom } from '../lib/store.ts';
import { headline, untilYourTurn, whyItGoesOn } from '../lib/waiting.ts';
import { warningFor } from '../lib/warning.ts';
import { AboutPiece } from './AboutPiece.tsx';
import { Actions, title } from './Actions.tsx';
import { Banner, useTabTitle } from './Banner.tsx';
import { BattleTray } from './BattleTray.tsx';
import { useAsked } from './board/useAsked.ts';
import { CardZoom } from './CardZoom.tsx';
import { DraftLeft } from './DraftPool.tsx';
import { Flights } from './Flights.tsx';
import { GameOver } from './GameOver.tsx';
import { HeldThing } from './HeldThing.tsx';
import { Hirelings } from './Hirelings.tsx';
import { HowToPlay, HowToPlayButton } from './HowToPlay.tsx';
import { Inspector } from './Inspector.tsx';
import { JustNow } from './JustNow.tsx';
import { PersonalLink, RoomLink } from './Links.tsx';
import { Log } from './Log.tsx';
import { MapPanel } from './MapPanel.tsx';
import { MapSetting } from './MapSetting.tsx';
import { NoAmbush } from './NoAmbush.tsx';
import { NotifySetting } from './NotifySetting.tsx';
import { OnTheSpot } from './OnTheSpot.tsx';
import { OwnBoard } from './OwnBoard.tsx';
import { OwnCards } from './OwnCards.tsx';
import { PhoneTabs, type Tab } from './PhoneTabs.tsx';
import { Question } from './Question.tsx';
import { Recap } from './Recap.tsx';
import { canRejoin, RejoinPrompt, RejoinWaiting } from './Rejoin.tsx';
import { ReplayBar } from './ReplayBar.tsx';
import { ScoreStrip } from './ScoreStrip.tsx';
import { SeatCard } from './SeatCard.tsx';
import { ShownHands } from './ShownHands.tsx';
import { SoundButton, SoundSetting } from './SoundSetting.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';
import { Supplies } from './Supplies.tsx';
import { TheirBoard } from './TheirBoard.tsx';
import { UndoButton, UndoRequest } from './Undo.tsx';
import { useWhereTo } from './useDrag.ts';
import { useIsLow, useIsPhone } from './useIsPhone.ts';
import { useKeepFocus } from './useKeepFocus.ts';
import { useSounds } from './useSounds.ts';
import { useSqueeze } from './useSqueeze.ts';
import { useTight } from './useTight.ts';
import { WhatHappened } from './WhatHappened.tsx';
import { WhyNotHere } from './WhyNot.tsx';
import { PawnNames, pawnNames } from './Wooden.tsx';
import { YourFaction } from './YourFaction.tsx';

/** Where all that can be done with the hand is one thing. */
const HAND_HINTS: Record<string, string> = {
  'hand.discard': 'Choose what to discard',
  'hand.keep': 'Choose what to put back',
};
const onThing = (thing: Thing) => gesture({ type: 'thing', thing });

export function Table({ room, view: current }: { room: RoomState; view: PlayerView }) {
  const { log: everything, draft, status, busy, past } = useRoom();
  const view = past?.view ?? current;
  const played = useMemo(() => playedLog(everything), [everything]);
  const log = useMemo(
    () => (past ? played.filter((e) => e.version <= past.version) : everything),
    [past, played, everything],
  );
  const disabled = busy || status !== 'live' || room.readOnly;
  const names = useMemo(
    () =>
      makeNames(
        room.players,
        factionsOf(view),
        view,
        view.seats.flatMap((s) => s.items),
      ),
    [room.players, view],
  );
  const isPhone = useIsPhone();
  /** Whose board beside the map says all it can. */
  const [expanded, setExpanded] = useState<Seat | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (useDetails.getState().open.length > 0) closeDetail();
      else if (useRoom.getState().lookingAt !== null) backToNow();
      else {
        gesture({ type: 'cancel' });
        setExpanded(null);
      }
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      closeDetails();
    };
  }, []);

  const groups = useMemo(() => groupLog(log, names, view.you), [log, names, view.you]);
  const settingUp = useMemo(() => isSettingUp(log), [log]);
  const seats = useMemo(() => view.seats.map((s) => s.seat), [view.seats]);
  const isReading = useDetails((s) => s.open.length > 0);
  /** Nobody can ambush a bot (Rootbotics 2.8.2). */
  const canBeSurprised =
    view.you !== null && view.seats.some((s) => s.seat !== view.you && !factionUi(s.faction).isBot);
  const hasOpenHand = view.seats.some((s) => s.seat === view.you && s.hand !== undefined);
  const openSeat = useDetails((s) => s.open.findLast((d) => d.type === 'seat')?.seat);
  const goesOn = room.goesOn === true && view.decisions[0];
  const decision = goesOn ? undefined : view.decisions[0];
  const marks = decision ? marksFor(decision, draft) : noMarks;
  // Then nothing may be folded away or cover the boards beside the map.
  const answering = useAsked();
  const whom = playersAsked(
    answering.decision ? stageOf(answering.decision, answering.draft) : { at: 'start' },
  );
  const isAnswer = whom.size > 0 || !!answering.decision?.options.some((o) => o.action === 'takeItem');
  if (isAnswer && expanded !== null) setExpanded(null);
  const [tab, setTab] = useState<Tab>('actions');
  const [folded, setFolded] = useState(false);
  const [knowsFaction, setKnowsFaction] = useState(false);
  // A new question, or something chosen on the map or in the hand, brings the actions up.
  const step = `${decision?.id} ${draft.look} ${draft.steps.length}`;
  const isMine = decision !== undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever the question changes
  useEffect(() => {
    if (!isMine) return;
    setTab('actions');
    setFolded(false);
  }, [step, isMine]);
  const dock = useRef<HTMLElement>(null);
  // Below a battle, or where a longer question was scrolled down, the next one may be out of sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever the question changes
  useEffect(() => {
    const panel = dock.current;
    const question = panel?.querySelector<HTMLElement>('[data-asked]');
    if (!isPhone || !panel || !question) return;
    panel.scrollTop = 0;
    const isCut = question.offsetTop + question.offsetHeight > panel.clientHeight;
    if (isCut) panel.scrollTop = question.offsetTop - 8;
  }, [step, tab, isPhone]);
  const seatList = useRef<HTMLOListElement>(null);
  // Always the same for four players, instead of coming and going.
  useTight(seatList, view.seats.length < 4, expanded !== null);
  const column = useRef<HTMLDivElement>(null);
  useSqueeze(column);
  useKeepFocus(dock, `${decision?.id} ${draft.look} ${draft.steps.length} ${draft.amount}`);
  const isConnected = (seat: Seat) => room.players.find((p) => p.seat === seat)?.connected ?? false;
  const asked = view.seats.find((s) => s.seat === decision?.seat);
  const warning = warningFor(asked);
  const meaning = (asked && decision && factionUi(asked.faction).meaning?.(decision, asked)) ?? null;

  const now = headline(current, room.status, names, isSettingUp(everything), goesOn !== false);
  // They needn't come back for a question that they answered in advance.
  const isAnswered = room.declinesAmbushes && current.decisions[0]?.kind === 'battle.ambush';
  useTabTitle(now, isAnswered);
  const { request } = room.undo;
  const isAskedToUndo = request && current.you !== null && request.by !== current.you;
  const open = room.goesOn || isAnswered ? undefined : current.decisions[0];
  useSounds(log, {
    yourTurn:
      current.you !== null && current.turn.seat === current.you && !isSettingUp(everything)
        ? current.turn.number
        : null,
    // Also while they look back.
    asked: open?.id ?? (isAskedToUndo ? `undo ${request.id}` : null),
    isOver: current.winners.length > 0,
  });
  // What they have begun is asked at the top too, for when they click on the table instead of the buttons.
  const isBegun = decision?.id === draft.decisionId && draft.steps.length > 0;
  const isChoosing = isBegun || (decision?.id === draft.decisionId && draft.look !== null);
  const whereTo = useWhereTo();
  const stage = decision && stageOf(decision, draft);
  // All that can be done with what was clicked.
  const looked =
    !isBegun && isChoosing && stage?.at === 'look' ? stage.choices.flatMap((c) => c.options) : [];
  const asking =
    whereTo ?? ((isBegun || looked.length === 1) && stage && title(stage, names, askedAs(decision, names)));
  const law = isBegun
    ? lawOfUse(optionsLeft(decision, draft))
    : looked.length === 1
      ? lawOfUse(looked)
      : null;
  // Before anything is begun, whatever could be part of a choice. After that, or if the only choice is which ones, what fits.
  const isUseful = (thing: Thing) =>
    isBegun || marks.amounts.size > 0
      ? marks.legal.has(thing) || marks.chosen.has(thing)
      : (decision?.options.some((o) => mentions(o, thing)) ?? false);
  const previous = positionsIn(played).at(-2);
  const since = groups.find((g) => g.key === sinceLastTurn(groups, view.you));

  const news = useMemo(() => (view.you === null ? null : changesFor(log, view.you)), [log, view.you]);
  const changes = decision && !isChoosing && !settingUp && !past ? news : null;
  const lastBattle = useMemo(() => latestBattle(past ? log : played), [past, log, played]);
  // At the start of your turn, the battle that ended the turn before makes way for what has changed since your last one.
  const battle = lastBattle?.isOver && news && !past ? null : lastBattle;
  const fought = battle?.isOver ? battle : null;
  const isLow = useIsLow();
  // Then the result is what matters, and the last battle makes way for it.
  const isOver = view.winners.length > 0 && !past;
  // Nothing that was open for reading may cover how the game ended. It can be opened again.
  useEffect(() => {
    if (isOver) closeDetails();
  }, [isOver]);
  // The piles stay low for as long as the battle is shown, so that what is below them keeps its room.
  const hasTray = !isPhone && !isOver && (view.battle !== null || fought !== null);
  const latest = groups.findLast((g) => g.kind !== 'turn');
  const pawns = useMemo(() => pawnNames(view), [view]);
  const lastOnMap = useMemo(() => lastDeed(log), [log]);
  const deed = lastOnMap && isAbout(lastOnMap, latest) ? lastOnMap : null;
  const justNow = !settingUp && !hasTray && latest?.lines.some((l) => !l.undone) ? latest : null;
  // The battle and the question come first. The tray says most of what the log would.
  const isFighting = hasTray && view.battle !== null && decision !== undefined;
  // The bar on top says who decides, and the log needs the room more than a line about waiting.
  const isLookingOn = hasTray && view.battle !== null && !goesOn && !decision && view.you !== null && !past;
  const canDecline = canBeSurprised && view.turn.seat !== view.you && !settingUp;
  const you = view.seats.find((s) => s.seat === view.you);
  const own = you;
  const read = isPhone ? undefined : view.seats.find((s) => s.seat === openSeat && s !== own);
  // Whoever watches has the board of the player whose turn it is in front of them, or the one they click on.
  const watched =
    isPhone || view.you !== null ? undefined : (read ?? view.seats.find((s) => s.seat === view.turn.seat));
  // As at a real table: from the player after you on, in turn order.
  const others = own ? [...view.seats.slice(own.seat + 1), ...view.seats.slice(0, own.seat)] : view.seats;
  const isReadingBot = view.seats.some(
    (s) => (s.seat === expanded || s === read) && factionUi(s.faction).isBot,
  );
  const seatProps = (s: SeatView) => ({
    seat: s,
    ...{ view, names, settingUp },
    connected: isConnected(s.seat),
    onOpen: () => toggleDetail({ type: 'seat', seat: s.seat }),
    onCard: (card: CardId) => toggleDetail({ type: 'card', card }),
  });

  const undo = view.you !== null && (
    <UndoButton
      undo={room.undo}
      version={room.version}
      action={wouldUndo(everything, view.you, names, view.you)?.did}
      isAlone={room.players.every((p) => p.computer || p.seat === view.you)}
      disabled={disabled}
    />
  );

  // The list is there for keyboards, for screen readers and for anyone stuck. A phone has no board to use instead.
  const canClose = !isPhone && own !== undefined && factionUi(own.faction).Board !== undefined;
  const wantsList = useAllChoices((s) => s.open);
  const isListed = wantsList || !canClose;
  // On a phone, the map has no room to spare for buttons that only repeat it.
  const isBrief = isPhone && view.you !== null && !wantsList;
  const shownHands = view.winners.length === 0 && !past && (
    <ShownHands
      code={room.code}
      log={everything}
      you={view.you}
      names={names}
      isBrief={isLow || (!!decision && (isChoosing || isListed))}
    />
  );
  // Then what is asked is about what came of it, such as saving warriors.
  const isSettled = !view.battle || ['afterAmbush', 'end'].includes(view.battle.stage);
  const tray = !isOver && (
    <BattleTray view={view} names={names} latest={battle} isBrief={isSettled && !!decision} />
  );
  const actions = (
    <section
      ref={dock}
      aria-label="Your actions"
      className={`note relative grid min-h-0 min-w-0 content-start gap-2 overflow-y-auto p-2.5 max-lg:border-ink ${
        isOver
          ? ''
          : past
            ? 'lg:min-h-16 lg:shrink lg:fades lg:[&~*]:shrink-[99]'
            : isListed && decision
              ? `scroll-pb-14 lg:min-h-36 lg:shrink lg:[&~*]:shrink-[99] ${isBegun ? '' : 'lg:fades'}` // the log makes way for it, and its last row covers nothing
              : `lg:shrink-0 ${decision ? '' : isLookingOn && !canDecline ? 'lg:sr-only' : 'lg:max-h-1/2'}`
      }`}
      data-part="actions"
      data-over={isOver || undefined}
      data-past={past !== null || undefined}
      data-list={(isListed && !!decision) || undefined}
      // What happened on a long turn needs scrolling, and has nothing else in it to focus.
      tabIndex={past ? 0 : undefined}
    >
      {isPhone && tray}
      {past ? (
        <WhatHappened group={groups.at(-1)} view={view} hasTray={hasTray} />
      ) : view.winners.length > 0 ? (
        <GameOver {...{ room, view, names, log }} />
      ) : decision ? (
        <>
          {isListed ? (
            <Actions
              {...{ decision, draft, names, warning, meaning, disabled }}
              undo={isPhone && undo}
              news={
                isPhone &&
                news &&
                !isChoosing && (
                  <button
                    type="button"
                    className="min-h-9 cursor-pointer text-xs font-semibold underline underline-offset-3"
                    onClick={() => setTab('log')}
                  >
                    Since your last turn
                  </button>
                )
              }
              isBrief={isBrief}
              onGesture={gesture}
            />
          ) : (
            <Question {...{ decision, draft, view, names, warning, meaning, disabled }} onGesture={gesture} />
          )}
          <div className="flex flex-wrap items-center gap-x-5 max-lg:-my-1.5">
            {(canClose || isPhone) && (
              <button
                type="button"
                aria-expanded={isListed && !isBrief}
                className="w-fit cursor-pointer text-xs text-muted underline underline-offset-3 hover:text-ink max-lg:min-h-9"
                onClick={(e) => {
                  // It is at the bottom, and the question starts at the top.
                  e.currentTarget.closest('[data-part]')?.scrollTo(0, 0);
                  showAllChoices(isBrief || !isListed);
                }}
              >
                {isListed && !isBrief ? 'Hide the list of choices' : 'All choices'}
              </button>
            )}
          </div>
          {decision.kind === 'battle.ambush' && (
            <NoAmbush short isOpen={hasOpenHand} on={room.declinesAmbushes} disabled={disabled} />
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-2">
          {justNow && <JustNow group={justNow} view={view} />}
          <p tabIndex={-1} className={`text-sm text-muted outline-none ${isLookingOn ? 'lg:sr-only' : ''}`}>
            {view.you === null
              ? 'You are watching this game.'
              : [
                  // The news needs the room, and the bar on top says who plays.
                  <span key="now" className={justNow ? 'lg:sr-only' : ''}>
                    {goesOn ? whyItGoesOn(goesOn) : 'Nothing for you to do right now.'}
                  </span>,
                  settingUp ? (
                    ''
                  ) : (
                    <span key="until" data-until-your-turn="">
                      {untilYourTurn(view, names)}
                    </span>
                  ),
                ]}
          </p>
          {isPhone && undo}
          {canDecline && (
            // The one thing to do here stays in sight, whatever happened just now.
            <div className="sticky -bottom-2.5 -mx-2.5 -mb-2.5 basis-[calc(100%+1.25rem)] bg-parchment px-2.5 pt-1 pb-2.5">
              <NoAmbush short isOpen={hasOpenHand} on={room.declinesAmbushes} disabled={disabled} />
            </div>
          )}
        </div>
      )}
    </section>
  );

  return (
    <PawnNames value={pawns}>
      <main
        data-version={room.version}
        style={
          you && ({ '--your-color': `var(--color-player-${factionUi(you.faction).color})` } as CSSProperties)
        }
        data-tab={folded ? undefined : tab}
        data-seated={own !== undefined || undefined}
        data-watching={watched !== undefined || undefined}
        className="table-grid mx-auto max-w-[120rem] gap-2 p-2 max-lg:gap-1.5 max-lg:p-1.5 lg:p-2.5"
      >
        <ScoreStrip view={view} names={names} onOpen={(seat) => toggleDetail({ type: 'seat', seat })} />
        <PhoneTabs
          {...{ tab, folded }}
          hand={view.you === null ? null : view.hand.length}
          hasBoard={own !== undefined}
          asked={decision !== undefined}
          onTab={(next) => {
            setFolded(next === tab && !folded);
            setTab(next);
          }}
        />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 [grid-area:banner] max-lg:max-h-[40dvh] max-lg:overflow-y-auto">
          {past ? (
            <ReplayBar {...{ past, played, names, settingUp, now }} />
          ) : (
            <Banner
              headline={asking ? { ...now, detail: asking, lawRef: law ?? now.lawRef } : now}
              turn={settingUp ? null : view.turn}
              hireling={isOver ? undefined : actingHireling(view)?.id}
              who={(!settingUp && !isOver && view.seats.find((s) => s.seat === view.turn.seat)) || null}
            />
          )}
          {room.rejoin.mine && <RejoinWaiting room={room} request={room.rejoin.mine} />}
          <RejoinPrompt room={room} disabled={disabled} />
          {room.undo.request && (
            <UndoRequest
              request={room.undo.request}
              you={view.you}
              seats={view.seats.map((s) => s.seat)}
              names={names}
              action={wouldUndo(everything, room.undo.request.by, names, view.you)}
              disabled={disabled}
            />
          )}
          {status === 'waiting' && (
            <p className="rounded-lg border-2 border-ink bg-panel px-4 py-2 text-sm font-medium">
              Connection lost, so this may be out of date. You can choose again once it is back.
            </p>
          )}
          <Notice />
        </div>
        {isPhone && shownHands}
        <ol
          ref={seatList}
          aria-label={own ? 'The other players, in turn order after you' : 'Players in turn order'}
          data-part="players"
          className="relative grid min-h-0 content-start gap-1.5 overflow-y-auto [grid-area:seats] lg:-m-0.5 lg:-mr-2 lg:gap-0.5 lg:p-0.5 lg:pr-2"
        >
          {others.map((s) => (
            <SeatCard
              key={s.seat}
              {...seatProps(s)}
              isExpanded={expanded === s.seat}
              onExpand={isAnswer ? undefined : () => setExpanded(expanded === s.seat ? null : s.seat)}
              picks={whom.get(s.seat)}
            />
          ))}
        </ol>
        <MapPanel
          {...{ view, names, marks, onThing, log }}
          // While you choose, only what you can choose is marked.
          deed={decision || (!past && deed?.seat === view.you) ? null : deed}
          changes={changes}
          battleAt={view.battle?.at ?? null}
          fight={isOver ? null : battle}
          active={!!decision && !room.readOnly}
          showsPriority={isReadingBot}
        />
        {read && !watched && <TheirBoard {...seatProps(read)} />}
        {isPhone && actions}
        {watched && (
          <div className="flex min-h-0 gap-2.5 [grid-area:dock]">
            <TheirBoard {...seatProps(watched)} isInFront canClose={watched === read} />
            <Watching room={room} />
          </div>
        )}
        {view.you !== null && (
          <div data-asks="" className="own-place max-lg:contents lg:[grid-area:dock]">
            {own && (
              // On a phone it is wider than the screen, and scrolls.
              <div data-part="board" className="lg:contents">
                <OwnBoard {...seatProps(own)} />
              </div>
            )}
            <div data-part="cards" className="min-h-0 min-w-0 lg:grid">
              <OwnCards
                {...{ view, marks, disabled, onThing }}
                onRead={(card) => toggleDetail({ type: 'card', card })}
                isUseful={isUseful}
                hint={HAND_HINTS[decision?.kind ?? '']}
              />
            </div>
          </div>
        )}
        <div
          ref={column}
          data-part="log"
          // Once you have done something, a hand you were shown matters more than what came before.
          data-acted={news === null || log.at(-1)?.type === 'rejoin' || undefined}
          data-fighting={isFighting || undefined}
          data-tray={hasTray || undefined}
          className="flex min-h-0 flex-col gap-2 overflow-y-auto [grid-area:log]"
        >
          {/* Everyone's result has to fit below them. */}
          <Supplies view={view} low={hasTray || isOver} />
          <DraftLeft view={view} names={names} />
          {!isOver && (
            <Hirelings {...{ view, names }} onCard={(card) => toggleDetail({ type: 'card', card })} />
          )}
          {!isPhone && tray}
          {!isPhone && actions}
          {view.you === null && !watched && <Watching room={room} />}
          <Inspector
            {...{ view, names }}
            boardOf={(s) =>
              isPhone && s !== own && <TheirBoard {...seatProps(s)} isInFront canClose={false} />
            }
          />
          {/* A battle takes its place for as long as it is there, and so does a choice that is being made. */}
          {!isReading &&
            !isChoosing &&
            !settingUp &&
            !past &&
            !view.battle &&
            !fought &&
            // Once you are under way, the log has what you have done.
            (news !== null || view.turn.phase === 'birdsong') &&
            view.winners.length === 0 && (
              <Recap
                isCramped={isListed && !isPhone}
                {...{ log, seats, names }}
                nearWins={view.seats.flatMap((s) => {
                  const text = nearWin(s, view, names);
                  return text ? [{ text, places: goalOf(s, view, names)?.ruled ?? [] }] : [];
                })}
                you={view.you}
                onWatch={since ? () => lookBack(since.version, true) : null}
              />
            )}
          {!isReading &&
            !isChoosing &&
            !past &&
            !view.battle &&
            !fought &&
            own &&
            !knowsFaction &&
            isNewToTheTable(log, view.turn.number, own.seat) && (
              <YourFaction
                id={own.faction}
                onClose={() => setKnowsFaction(true)}
                isCramped={isListed && !!decision}
              />
            )}
          {!isPhone && shownHands}
          <Log
            {...{ groups }}
            seats={view.seats}
            hirelings={view.hirelings}
            you={view.you}
            shown={tab === 'log' && !folded}
            onLookBack={lookBack}
            onLatest={previous === undefined || past ? null : () => lookBack(previous)}
          />
        </div>
        <TopBar room={room} undo={!isPhone && undo} />
        <Flights key={past ? 'past' : 'now'} log={log} you={view.you} />
        {/* A phone has the actions on screen already, and this would cover the map. */}
        {!isPhone && (
          <OnTheSpot {...{ decision, draft, view, names, warning, disabled }} onGesture={gesture} />
        )}
        <WhyNotHere {...{ decision, draft }} />
        <HowToPlay
          // In a draft, also what can still be chosen.
          factions={[...(own ? [own, ...others] : others), ...(view.draft ?? [])]
            .map((x) => x.faction)
            .filter((id) => id !== UNDRAFTED)}
          map={mapFor(view.mapId, view.terrain)}
          hirelings={(view.hirelings ?? []).map((h) => h.id)}
        />
        <HeldThing view={view} names={names} />
        <CardZoom view={view} />
        <AboutPiece view={view} names={names} />
      </main>
    </PawnNames>
  );
}

function TopBar({ room, undo }: { room: RoomState; undo: ReactNode }) {
  return (
    <header
      data-part="room"
      className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 [grid-area:top] lg:note lg:p-1 lg:pl-2.5"
    >
      <h1 className="text-sm lg:sr-only">
        Room <strong className="tracking-wider">{room.code}</strong>
      </h1>
      <div className="flex items-center gap-2 lg:flex-1 lg:flex-wrap lg:gap-1.5">
        <ConnectionStatus isBrief />
        <span data-asks="" className="contents">
          {undo}
        </span>
        <SoundButton />
        <button type="button" className="btn" popoverTarget="links">
          Options
        </button>
        <div
          id="links"
          popover="auto"
          className="note fixed inset-auto top-14 right-3 w-80 max-h-[80dvh] max-w-[90vw] overflow-y-auto p-4 lg:top-auto lg:bottom-80 lg:w-xl lg:max-h-[calc(100dvh-21rem)] lg:p-5 text-ink shadow-lg"
        >
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-6 lg:*:content-start">
            <HowToPlayButton className="btn w-fit lg:hidden" />
            <RoomLink code={room.code} />
            {room.you !== null && <PersonalLink code={room.code} />}
            {room.you !== null && <NotifySetting />}
            <SoundSetting />
            <MapSetting />
          </div>
        </div>
      </div>
    </header>
  );
}

function Watching({ room }: { room: RoomState }) {
  return (
    <section className="note self-start p-3 text-sm text-muted">
      <p>
        You see the board of whoever has the turn. Click a player beside the map to read more, or to open
        their whole board. Hands are hidden from you, and players can't tell what you are looking at.
      </p>
      {canRejoin(room) && (
        <button type="button" className="btn mt-2" onClick={stopWatching}>
          Rejoin as a player
        </button>
      )}
    </section>
  );
}
