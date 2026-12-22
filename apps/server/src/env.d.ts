declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import('./index.ts');
  }
  interface Env {
    ASSETS: Fetcher;
    ROOMS: DurableObjectNamespace<import('./gameRoom.ts').GameRoom>;
    CREATE_LIMIT: RateLimit;
    ROOM_LIMIT: RateLimit;
  }
}
interface Env extends Cloudflare.Env {}
