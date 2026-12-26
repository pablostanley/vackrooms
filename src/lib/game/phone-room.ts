import { PhoneInput, type Controls } from "./phone";

// The SDK is a separately staged browser module. Keep the default build
// independent of its package, Node adapters and controller assets.
type Players = ReadonlyMap<string, { connected: boolean }> & { online: boolean; close(): void };
interface Room {
  joinCode: string | null;
  qrSVG: string;
  view(id: string, view: object): void;
  on(type: "input", fn: (frame: { playerId: string; input: Controls; recovered?: boolean }) => void): () => void;
  on(type: "event", fn: (frame: { playerId: string; event: string }) => void): () => void;
  on(type: "error", fn: (error: { code?: string }) => void): () => void;
  close(): void;
}
interface SDK {
  createRoom(options: object): Promise<Room>;
  trackPlayers(room: Room, options: { changed(players: Players): void }): Players;
}

export type PhoneStatus = "idle" | "opening" | "paired" | "lost" | "error" |
  { qr: string; code: string | null };

export async function openPhoneRoom(
  relay: string,
  signal: AbortSignal,
  attach: (input: PhoneInput | null) => void,
  status: (value: PhoneStatus) => void,
) {
  const path = "/controller-plus/src/relay-host.mjs";
  const sdk: SDK = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ path);
  if (signal.aborted) return;
  const room = await sdk.createRoom({
    game: { id: "vackrooms", name: "Vackrooms" }, relay,
    maxPlayers: 1, localControllers: false, peer: false,
    fetchImpl: (url: string, options: RequestInit) => fetch(url, {
      ...options, redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
      signal: AbortSignal.any([signal, options.signal!]),
    }),
  });
  if (signal.aborted) return room.close();

  let seat: string | undefined;
  let phone: PhoneInput | null = null;
  let players: Players | undefined;
  const off: (() => void)[] = [];
  function close() {
    signal.removeEventListener("abort", close);
    players?.close();
    for (const unsubscribe of off) unsubscribe();
    if (phone) attach(null);
    phone = null;
    try { room.close(); } catch { /* The SDK has already finished cleanup. */ }
  }
  function end(value: PhoneStatus) {
    status(value);
    close();
  }
  signal.addEventListener("abort", close);
  try {
    off.push(room.on("input", ({ playerId, input, recovered }) => {
      if (playerId === seat) phone?.update(input, recovered);
    }));
    off.push(room.on("event", ({ playerId, event }) => {
      if (playerId !== seat || !phone) return;
      if (event === "controller-leave") end("idle");
      else phone.event(event);
    }));
    off.push(room.on("error", ({ code }) => {
      if (code) end("error");
    }));
    players = sdk.trackPlayers(room, {
      changed(all) {
        seat ??= all.keys().next().value;
        if (all.online && !seat) {
          if (!room.qrSVG && !room.joinCode) throw new Error("Missing invitation");
          const qr = room.qrSVG ? "data:image/svg+xml," + encodeURIComponent(room.qrSVG) : "";
          status({ qr, code: room.joinCode });
        } else if (all.online && seat && !all.has(seat)) {
          end("error");
        } else if (!all.online || !seat || !all.get(seat)?.connected) {
          if (phone) attach(null);
          phone = null;
          status("lost");
        } else if (!phone) {
          const id = seat;
          phone = new PhoneInput((view) => {
            try { room.view(id, view); } catch { end("error"); }
          });
          attach(phone);
          status("paired");
        }
      },
    });
  } catch (error) {
    close();
    throw error;
  }
}
