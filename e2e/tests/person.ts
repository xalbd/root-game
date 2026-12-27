import { type BrowserContext, expect, type Locator, type Page, type WebSocket } from '@playwright/test';
import type { ClientMessage, Past, RoomState, ServerMessage } from '@root/protocol';

/** Someone with a browser of their own. Tests act and look through the page; what the network saw is kept too. */
export class Person {
  readonly name: string;
  readonly context: BrowserContext;
  /** Every message any of their tabs received, exactly as it came. */
  readonly received: string[] = [];
  /** Every token this browser was given or used. */
  readonly tokens = new Set<string>();
  readonly urls: string[] = [];
  /** How many choices they have sent. */
  choices = 0;
  /** Console errors, failed requests and exceptions. */
  problems: string[] = [];
  /** When sockets opened and closed and what the server refused, to explain a problem. */
  readonly connections: string[] = [];
  #page: Page | null = null;

  constructor(name: string, context: BrowserContext) {
    this.name = name;
    this.context = context;
    context.on('page', (page) => this.#listen(page));
  }

  #listen(page: Page) {
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') this.problems.push(`console: ${m.text()}`);
    });
    page.on('pageerror', (e) => this.problems.push(`exception: ${e.message}`));
    page.on('request', (r) => this.urls.push(r.url()));
    page.on('requestfailed', (r) => {
      const why = r.failure()?.errorText ?? '';
      // Leaving a page stops the pictures, fonts and sounds that are still on their way.
      const isExtra =
        /^(image|font)$/.test(r.resourceType()) || new URL(r.url()).pathname.startsWith('/sounds/');
      if (/abort/i.test(why) && isExtra) return;
      this.problems.push(`failed: ${r.url()} ${why}`);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) this.problems.push(`status ${r.status()}: ${r.url()}`);
    });
    page.on('websocket', (ws) => this.#record(ws));
  }

  #record(ws: WebSocket) {
    this.urls.push(ws.url());
    const note = (what: string) =>
      this.connections.push(`${new Date().toISOString().slice(11, 23)} version ${this.version}: ${what}`);
    note('opening');
    ws.on('close', () => note('closed'));
    ws.on('socketerror', (error) => this.problems.push(`socket: ${error}`));
    ws.on('framereceived', ({ payload }) => {
      const text = String(payload);
      this.received.push(text);
      if (text === 'pong') return;
      const message = JSON.parse(text) as ServerMessage;
      if (message.type === 'error') note(`refused, ${message.error}`);
      if (message.type === 'rejoinAsked') this.tokens.add(message.token);
    });
    ws.on('framesent', ({ payload }) => {
      if (payload === 'ping') return;
      const message = JSON.parse(String(payload)) as ClientMessage;
      if (message.type === 'hello' && message.token) this.tokens.add(message.token);
      if (message.type === 'intent') this.choices++;
    });
  }

  get states(): RoomState[] {
    return this.received
      .filter((text) => text !== 'pong')
      .map((text) => JSON.parse(text) as ServerMessage)
      .filter((m) => m.type === 'state');
  }

  /** Earlier positions they asked for. */
  get pasts(): Past[] {
    return this.received
      .filter((text) => text !== 'pong')
      .map((text) => JSON.parse(text) as ServerMessage)
      .filter((m) => m.type === 'past');
  }

  /** Of the game that their screen shows. That comes a moment after the message that brings it. */
  shownVersion = async () => Number(await this.page.locator('[data-version]').getAttribute('data-version'));
  /** Of the game as they were last told. */
  get version(): number {
    return this.states.at(-1)?.version ?? -1;
  }

  /** What they see and how their connection fared, to explain why the game doesn't go on for them. */
  async story(): Promise<string> {
    const asked = await this.actions.innerText().catch(() => 'nothing');
    return [
      `${this.name}: told of version ${this.version}, shows ${await this.shownVersion()}, sent ${this.choices} choices`,
      `  asked: ${asked.replace(/\s+/g, ' ')}`,
      ...[...this.connections.slice(-10), ...this.problems].map((line) => `  ${line}`),
    ].join('\n');
  }

  get page(): Page {
    if (!this.#page) throw new Error(`${this.name} has no tab open`);
    return this.#page;
  }

  async open(url: string) {
    this.#page = await this.context.newPage();
    await this.page.goto(url);
  }

  async closeTab() {
    await this.page.close();
    this.#page = null;
  }

  async join() {
    // Firefox sometimes loses the click on "Join" on GitHub. What reaches the page tells where.
    await this.page.evaluate(() => {
      const events: string[] = [];
      Object.assign(globalThis, { joinEvents: events });
      const types = ['blur', 'focus', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'submit'];
      for (const type of types)
        addEventListener(
          type,
          ({ target }) => {
            const { nodeName = 'window', textContent = '' } = target instanceof Element ? target : {};
            events.push(`${Math.round(performance.now())} ${type} ${nodeName} ${textContent.slice(0, 20)}`);
          },
          { capture: true },
        );
    });
    await this.page.getByLabel('Your name').fill(this.name);
    await this.button('Join').click();
    await expect(this.page.getByText(`${this.name} (you)`))
      .toBeVisible()
      .catch(async (cause) => {
        // Not the room's link, which stays out of logs.
        const seen = await this.page.locator('form, [role="alert"], [role="status"]').allInnerTexts();
        const events = await this.page.evaluate(
          () => (globalThis as { joinEvents?: string[] }).joinEvents ?? ['the page was loaded again'],
        );
        throw new Error(
          [`${this.name} couldn't join.`, ...seen, ...events, ...this.connections, ...this.problems].join(
            '\n',
          ),
          {
            cause,
          },
        );
      });
  }

  button(name: string | RegExp): Locator {
    // The player's own board and the question at the pointer have some of the same.
    const elsewhere = this.page.locator(':not([data-board] *, [data-on-the-spot] *)');
    return this.page.getByRole('button', { name, exact: true }).and(elsewhere);
  }
  get banner() {
    return this.page.getByRole('region', { name: 'Whose turn it is' });
  }
  get alert() {
    return this.page.getByRole('alert');
  }
  /** What someone who wants to rejoin sees while nobody has answered. */
  get waiting() {
    return this.page.getByRole('region', { name: 'Your request to rejoin' });
  }
  /** What the other players see meanwhile. */
  get rejoinPrompt() {
    return this.page.getByRole('region', { name: 'Request to rejoin' });
  }
  get actions() {
    return this.page.getByRole('region', { name: 'Your actions' });
  }
  get hand() {
    return this.page.getByRole('region', { name: 'Your hand' });
  }
  /** What a faction keeps for itself, and hands that were shown to this player alone. */
  secrets(name: 'Your supporters' | 'Shown to you') {
    return this.page.getByRole('region', { name });
  }
  get log() {
    return this.page.getByRole('region', { name: 'Log', includeHidden: true });
  }
  /** Also while a battle takes its place on the screen. */
  get logInBattle() {
    return this.page.getByRole('region', { name: 'Log', includeHidden: true });
  }
  get map() {
    return this.page.getByRole('group', { name: 'Map' });
  }
  clearing(place: string) {
    return this.page
      .getByRole('group', { name: 'Map' })
      .getByRole('button', { name: new RegExp(`^${place} `) });
  }
  /** What everyone can see about one player: their summary, or their own board. */
  seat(name: string) {
    return this.page.locator('[data-seat]').filter({
      has: this.page.getByRole('button', {
        name: new RegExp(`^${name}( \\(you\\))? ?, (open everything|read more)$`),
      }),
    });
  }

  /** Your own, or another player's: that one says more beside the map first, and from there it is laid out whole. */
  async openBoard(name: string) {
    await this.seat(name)
      .getByRole('button', { name: /(open everything|read more)$/ })
      .click();
    const whole = this.seat(name).getByRole('button', { name: 'Show the whole board' });
    if (await whole.isVisible()) await whole.click();
  }

  /** Of everyone, whichever of them is first on the screen of this player. */
  turnOrder = async () => {
    const { view, players } = this.states.at(-1) ?? {};
    return (view?.seats ?? []).map(({ seat }) => players?.find((p) => p.seat === seat)?.name ?? '');
  };
  /** By name and suit, as in "Ambush! (Mouse)". */
  cards = () =>
    this.hand
      .getByRole('listitem')
      .locator('strong')
      .evaluateAll((names) => names.map((n) => (n.textContent ?? '').replace(/^(\w+): (.*)$/, '$2 ($1)')));
  mustDecide = () =>
    this.banner.getByRole('heading', { name: /^(Your (turn|decision)|Set up your side)$/ }).isVisible();
  async score(name: string): Promise<number> {
    const text = await this.seat(name)
      .getByText(/^\d+ points of/)
      .innerText();
    return Number.parseInt(text, 10);
  }
}
