import {
  type FactionId,
  getHireling,
  getLandmark,
  type HirelingId,
  type LandmarkId,
  MAPS,
  type MapInfo,
  playsLike,
  STANDARD,
} from '@root/engine';
import { type ReactNode, type ToggleEvent, useRef } from 'react';
import { factionUi } from '../factions/index.ts';
import { briefOf } from '../hirelings/brief.ts';
import { AT_THIS_TABLE, BASICS, type Rule, type RulePictureId } from '../lib/basics.ts';
import { LANDMARK_BRIEFS } from '../lib/landmarks.ts';
import { MAP_INTROS } from '../lib/maps.ts';
import { BoardTitle } from './BoardHeads.tsx';
import { boardColor } from './boardColor.ts';
import { LawRef } from './LawRef.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { RulePicture } from './RulePicture.tsx';
import { ScoreRows } from './ScoreRows.tsx';
import { WoodenIcon } from './Wooden.tsx';

const ID = 'how-to-play';

export const HowToPlayButton = ({ className = 'btn' }: { className?: string }) => (
  <button type="button" className={className} popoverTarget={ID}>
    How to play
  </button>
);

/** A rules sheet laid over everything: what you need for a first game. Once per page, for any number of buttons. */
export function HowToPlay({
  factions,
  map,
  hirelings = [],
}: {
  factions: FactionId[];
  map?: MapInfo;
  /** Those in play. */
  hirelings?: HirelingId[];
}) {
  // The text of a map already tells of the Ferry or Tower printed on it.
  const printed = MAPS.find((m) => m.id === map?.id);
  const told = { ferry: printed?.ferry, tower: printed?.tower } as Partial<Record<LandmarkId, string>>;
  const landmarks = (map?.landmarks ?? []).filter(({ id }) => !told[id]);
  const top = useRef<HTMLHeadingElement>(null);
  const special = map && map.id !== STANDARD.map ? MAP_INTROS[map.id] : undefined;
  return (
    <div
      id={ID}
      popover="auto"
      role="dialog"
      aria-labelledby="how-to-play-title"
      className="note m-auto max-h-[90dvh] w-[70rem] max-w-[95vw] overflow-y-auto border-2 border-ink p-5 text-left text-ink shadow-2xl backdrop:bg-black/45 max-lg:p-4"
      onToggle={(e: ToggleEvent) => e.newState === 'open' && top.current?.focus()}
      // Only closes this, and not what is chosen on the table below.
      onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
    >
      <header className="flex items-center justify-between gap-4">
        <h2
          id="how-to-play-title"
          ref={top}
          tabIndex={-1}
          className="font-heading text-3xl leading-none outline-none"
        >
          How to play
        </h2>
        <button type="button" className="btn" popoverTarget={ID} popoverTargetAction="hide">
          Close
        </button>
      </header>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {BASICS.map((rule) => (
          <Entry key={rule.title} {...rule} />
        ))}
      </dl>
      {map && special && (
        <>
          <h3 className="mt-5 mb-1 flex items-center gap-3 font-heading text-xl">
            The {map.name} map{' '}
            <span className="font-sans">
              <LawRef rule={special.law} />
            </span>
          </h3>
          <p className="text-sm">{special.text}</p>
        </>
      )}
      {landmarks.length > 0 && (
        <Extras title="Landmarks" law="24.1" text="They belong to nobody, and can’t be battled or removed.">
          {landmarks.map(({ id }) => (
            <Extra key={id} name={getLandmark(id).name}>
              {LANDMARK_BRIEFS[id]}
            </Extra>
          ))}
        </Extras>
      )}
      {hirelings.length > 0 && (
        <Extras
          title="Hirelings"
          law="22.1"
          text="The first to reach 4, 8 and 12 points each hire one at the end of their turn. A die says for how many turns. After that, they give it to another player."
        >
          {hirelings.map((id) => (
            <Extra key={id} name={getHireling(id).name} icon={<WoodenIcon faction={id} className="size-6" />}>
              {briefOf(id)}
            </Extra>
          ))}
        </Extras>
      )}
      <h3 className="mt-5 mb-2 font-heading text-xl">
        {factions.length > 1 ? 'The factions' : 'Your faction'}
      </h3>
      <ul className="grid gap-3 lg:grid-cols-2">
        {[...new Set(factions.map(playsLike))].map((id) => (
          <Faction key={id} id={id} />
        ))}
      </ul>
      <h3 className="mt-5 mb-1 font-heading text-xl">At this table</h3>
      <ul className="list-disc gap-x-8 pl-5 text-sm leading-relaxed lg:columns-2">
        {AT_THIS_TABLE.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  );
}

/** What only some tables have. */
const Extras = ({
  title,
  law,
  text,
  children,
}: {
  title: string;
  law: string;
  text: string;
  children: ReactNode;
}) => (
  <section aria-label={title}>
    <h3 className="mt-5 mb-1 flex items-center gap-3 font-heading text-xl">
      {title}{' '}
      <span className="font-sans">
        <LawRef rule={law} />
      </span>
    </h3>
    <p className="text-sm">{text}</p>
    <ul className="mt-2 grid gap-x-6 gap-y-2 text-sm lg:grid-cols-3">{children}</ul>
  </section>
);
const Extra = ({ name, icon, children }: { name: string; icon?: ReactNode; children: ReactNode }) => (
  <li className="flex items-start gap-2">
    {icon}
    <span>
      <strong>{name}:</strong> {children}
    </span>
  </li>
);

const Entry = ({ title, text, law, picture }: Rule & { picture?: RulePictureId }) => (
  <div>
    <dt className="flex items-center justify-between font-semibold">
      {title} <LawRef rule={law} />
    </dt>
    <dd className="text-sm">
      {picture && <RulePicture id={picture} />}
      {text}
    </dd>
  </div>
);

function Faction({ id }: { id: FactionId }) {
  const { name, basics, scores } = factionUi(id);
  return (
    <li
      className="faction-board grid grid-rows-[auto_1fr] gap-2 rounded-lg p-2"
      style={boardColor({ faction: id })}
    >
      <BoardTitle faction={id} name={name} as="h4" />
      <div className="parchment grid grid-cols-[auto_minmax(0,1fr)] grid-rows-[1fr_auto] gap-3 rounded-sm p-3">
        <PlayerMark faction={id} className="size-12" />
        <dl className="grid content-start gap-1.5">
          {basics?.map((rule) => (
            <Entry key={rule.title} {...rule} />
          ))}
        </dl>
        {scores && <ScoreRows faction={id} rows={scores} />}
      </div>
    </li>
  );
}
