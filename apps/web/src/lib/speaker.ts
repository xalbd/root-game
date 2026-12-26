import { useSound } from './soundSetting.ts';
import { RECORDINGS, type Sound } from './sounds.ts';

/*
 * Plays sounds. Browsers allow that only once the player has clicked or typed something on the page. What would have
 * been heard before is not made up for.
 */

let context: AudioContext | null = null;
let master: GainNode | null = null;
const recordings = new Map<string, AudioBuffer>();

/** Quiet settings need finer steps than loud ones. */
const gainOf = (volume: number) => volume ** 2 * 1.4;

function start() {
  if (!('AudioContext' in globalThis)) return;
  if (!context) {
    // Where Safari knows this, the player's own music goes on.
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = 'ambient';
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = gainOf(useSound.getState().volume);
    // Much at once doesn't get much louder.
    master.connect(context.createDynamicsCompressor()).connect(context.destination);
    void load(context);
  }
  // A phone call or another app may have stopped it since.
  if (context.state !== 'running') context.resume().catch(() => {});
}

async function load(into: AudioContext) {
  await Promise.all(
    Object.values(RECORDINGS)
      .flat()
      .map(async (name) => {
        try {
          const file = await fetch(`/sounds/${name}.mp3`);
          if (file.ok) recordings.set(name, await into.decodeAudioData(await file.arrayBuffer()));
        } catch {
          // The game goes on without this one.
        }
      }),
  );
}

/** Returns how to stop. */
export function listenForFirstClick(): () => void {
  const onInput = () => {
    if (useSound.getState().on) start();
  };
  const events = ['pointerup', 'click', 'keydown'];
  // Before anything on the page can keep it from getting here.
  for (const type of events) addEventListener(type, onInput, { capture: true });
  const stopFollowing = useSound.subscribe(({ volume }) => {
    if (context && master) master.gain.setTargetAtTime(gainOf(volume), context.currentTime, 0.02);
  });
  return () => {
    for (const type of events) removeEventListener(type, onInput, { capture: true });
    stopFollowing();
  };
}

export function play(sounds: readonly Sound[]) {
  if (!useSound.getState().on || !context || !master || context.state !== 'running') return;
  for (const { what, after, loud, pitch } of sounds) {
    const names = RECORDINGS[what];
    const buffer = recordings.get(names[Math.floor(Math.random() * names.length)] ?? '');
    if (!buffer) continue;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** ((pitch ?? Math.random() * 2 - 1) / 12);
    const gain = context.createGain();
    gain.gain.value = loud;
    source.connect(gain).connect(master);
    source.start(context.currentTime + after / 1000);
  }
}
