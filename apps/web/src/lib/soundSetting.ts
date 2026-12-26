import { create } from 'zustand';

const KEY = 'root:sound';

interface SoundSetting {
  on: boolean;
  /** From 0 to 1. */
  volume: number;
}
const START: SoundSetting = { on: true, volume: 0.6 };

function stored(): SoundSetting {
  try {
    const { on, volume } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      on: typeof on === 'boolean' ? on : START.on,
      volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : START.volume,
    };
  } catch {
    return START;
  }
}

export const useSound = create<SoundSetting>(stored);

export function setSound(change: Partial<SoundSetting>) {
  useSound.setState(change);
  try {
    localStorage.setItem(KEY, JSON.stringify(useSound.getState()));
  } catch {
    // Then it is forgotten with the page.
  }
}
