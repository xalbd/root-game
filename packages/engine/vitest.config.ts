import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

/** Files that play whole games, which take minutes each. */
const isSlow = (file: string) => /\/(advanced|bots|computer)\w*\.test\.ts$/.test(file);

/** Deals the slow files out in turn. Vitest's own way goes by chance, and once gave most of them to one job. */
class Dealt extends BaseSequencer {
  override async shard(files: TestSpecification[]) {
    const { shard } = this.ctx.config;
    if (!shard) return files;
    const key = ({ moduleId }: TestSpecification) => `${isSlow(moduleId) ? 0 : 1} ${moduleId}`;
    return files
      .toSorted((a, b) => (key(a) < key(b) ? -1 : 1))
      .filter((_, i) => i % shard.count === shard.index - 1);
  }
}

export default defineConfig({ test: { sequence: { sequencer: Dealt } } });
