import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

/** Two servers run at once: this port and the next. Set it to run the tests in two checkouts side by side. */
export const PORT = Number(process.env.E2E_PORT ?? 8797);

const cwd = join(import.meta.dirname, '../apps/server');
const env = {
  CLOUDFLARE_CF_FETCH_ENABLED: 'false',
  WRANGLER_SEND_METRICS: 'false',
  WRANGLER_HIDE_BANNER: 'true',
};

export const urlOf = (port: number) => `http://localhost:${port}`;
export const stateDir = (name: string) => join(import.meta.dirname, '.wrangler', name);

/** Builds the client, then serves it with an empty database. */
export function wranglerDev(port: number, dir: string) {
  return { command: `bun run --cwd ../web build && rm -rf '${dir}' && ${serve(port, dir)}`, cwd, env };
}

const serve = (port: number, dir: string) =>
  `exec node_modules/.bin/wrangler dev --port ${port} --inspector-port 0 --persist-to '${dir}'`;

/** A server that a test can crash and start again. It uses the client that is already built. */
export class OwnServer {
  readonly url: string;
  readonly #port: number;
  readonly #dir: string;
  #kill: (() => Promise<void>) | null = null;

  constructor(port: number, name: string) {
    this.#port = port;
    this.#dir = stateDir(name);
    this.url = urlOf(port);
  }

  async start() {
    // Its own process group, because Wrangler runs the server as a child process.
    const child = spawn(serve(this.#port, this.#dir), {
      shell: true,
      cwd,
      env: { ...process.env, ...env },
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (data) => {
        output += data;
      });
    }
    const exited = once(child, 'close');
    this.#kill = async () => {
      if (child.pid && child.exitCode === null) process.kill(-child.pid, 'SIGKILL');
      await exited;
    };
    while (!(await fetch(this.url).catch(() => null))?.ok) {
      if (child.exitCode !== null) throw new Error(`Wrangler stopped:\n${output}`);
      await new Promise((done) => setTimeout(done, 100));
    }
  }

  /** Without warning, like a power cut. */
  async crash() {
    await this.#kill?.();
    this.#kill = null;
  }

  async remove() {
    await this.crash();
    await rm(this.#dir, { recursive: true, force: true });
  }
}
