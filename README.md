# vackrooms

An endless first-person backrooms game, presented as a damaged VHS recording from June 18, 1994. Everything you see is generated in your browser from a tape seed: the office maze, the furniture, the poolrooms, the thing that follows you.

**[Play it at vackrooms.vercel.app](https://vackrooms.vercel.app)**

[![A few seconds of vackrooms: a poolroom, a Level Fun party room, a sealed courtyard, and the creature](docs/media/preview.gif)](https://vackrooms.vercel.app)

Want sound? [Watch the one-minute tape](docs/media/vackrooms-tape.mp4).

Built with Next.js, Three.js, Rapier, and [vgpu](https://github.com/vercel-labs/vgpu). Runs on WebGPU, with a WebGL2 fallback. No accounts, no backend, no downloaded level data.

## What's in there

| | |
| --- | --- |
| ![A full-sized indoor pool under fluorescent ceiling panels](docs/media/poolrooms.jpg) | ![A tall, thin creature with a cone-shaped head walking beside a pool](docs/media/creature.jpg) |
| **Poolrooms.** Recessed 25×16m basins with WGSL water, caustics, and wet footsteps. | **Something else is in here.** It stalks, freezes when watched, and runs when you do. |
| ![A beige CRT monitor showing a live website inside a Netscape-style browser](docs/media/computer.jpg) | ![A party room with red star-patterned carpet and cartoon mascots on the walls](docs/media/level-fun.jpg) |
| **Working computers.** Chunky 90s CRTs that load real websites, with a dial-up handshake. | **Level Fun.** Rare seeded party rooms. |
| ![A sealed courtyard surrounded by windowed walls, seen from the office maze](docs/media/courtyard.jpg) | ![A shuttered food court with a long empty floor](docs/media/food-court.jpg) |
| **Covered courtyards.** Sealed upper-floor overlooks you can never quite reach. | **Landmarks.** Lobbies, food courts, and 170m corridors between the offices. |

- **Endless and seeded.** New visits draw a generation-2 tape; existing unversioned links such as `?tape=199307` use generation 1. Cassette settings → COPY TAPE LINK shares both the tape seed and generation so others replay the same starting maze. [How generation versions work](docs/GENERATION-VERSIONS.md).
- **Rooms change when you are not looking.** Unseen sections mutate; landmarks stay put.
- **Noclip.** Hold E on an unstable wall to fall to a deeper level.
- **Spatial sound.** HRTF panning, traced wall occlusion, per-room reverb, and footsteps that are sometimes not yours.
- **VHS pipeline.** Tape warp, tracking errors, chroma offset, bloom, and grain, all on the GPU.

## Run it locally

You need Node 20 or newer (CI uses 24).

```sh
git clone https://github.com/pablostanley/vackrooms.git
cd vackrooms
npm ci
npm run dev
```

Open http://localhost:3000 and click Record. A WebGPU browser with hardware acceleration gets the vgpu pipeline; WebGL2 browsers get a GLSL compatibility pass. There are no environment variables or service keys to set up.

## Controls

| Input                        | Action                                |
| ---------------------------- | ------------------------------------- |
| WASD / arrow keys            | Walk                                  |
| Mouse / click and drag       | Look                                  |
| Shift                        | Run                                   |
| Space                        | Jump onto low objects                 |
| Space again while airborne   | Bigger double jump (once per landing) |
| F                            | Toggle flashlight (off by default)    |
| Hold E near an unstable wall | Noclip to a deeper level              |
| E near a computer            | Focus its live browser                |
| Escape                       | Leave computer / pause                |

Touch devices get a movement stick, swipe-to-look, and contextual buttons. Standard Xbox and PlayStation-style gamepads work too; the full mapping is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#jumping-settings-and-gamepads).

Sound, look sensitivity, tape damage, and a steady-camera comfort option live in the cassette settings and are saved in your browser only. System reduced-motion preferences are respected.

### Optional phone controls

The default build needs no SDK. To enable one phone for the same player, stage the [Controller+ SDK](https://github.com/controller-plus/sdk) v0.40.2 from a separate checkout alongside this one. Keep its copyright notices and SDK Integration License v0.1 with the files. Run these commands from the game directory after `npm ci`.

```sh
mkdir -p public/controller-plus
git -C ../sdk archive ae799eefe9eb24729b8b618383e7f55287abbe8f src LICENSE.md | tar -x -C public/controller-plus
NEXT_PUBLIC_PHONE_RELAY=https://controller.plus npm run build
npm run start
```

Use only a trusted relay origin. To disable, omit the variable and staged directory and rebuild. Only **Connect phone** or **Retry** imports the local `/controller-plus/src/relay-host.mjs` and opens a room. The build above posts the game ID, name and one seat to `https://controller.plus/relay/api/rooms`. The SDK uses the returned WebSocket for pairing, input, connection status and private control layouts, including reconnects. No peer links or automatic relay selection. The phone loads the live Controller+ browser client, which can count usage. The relay sees connection metadata and any name you choose. Keep the invitation private. The game sends no tape, scene, account or browser content.

1. Beside Record or Resume, choose **Phone controls** and **Connect phone**. Scan the code on the computer and choose **Join in your browser**, or use **Enter Code** at controller.plus. Choose Play or Skip. No account or app is required.
2. On **P1 Phone**, tap Record or Resume. Move with the left stick and look with the right. Hold Run, tap Jump again in the air, toggle Light or hold E at an unstable wall. Start pauses.
3. A dropped phone pauses play. Return in the same phone tab and tap Resume, or use the local controls. Select **P1 Phone** on the paused screen to disconnect.

Settings and in-game computers stay local. After pairing, newly visible CRTs wait for local interaction before loading a site for the rest of that page visit.

## How it works

The short version: a seeded maze generator streams a 3×3 window of 57.6m sections around the player, each with one guaranteed landmark. Geometry, materials, and furniture are batched procedural meshes. Rapier drives a kinematic character capsule. A Three.js render pipeline runs the scene through WGSL tape shaders authored with vgpu. Audio is Web Audio with traced acoustics. The game loop is entirely client-side and deterministic per tape.

| Path | What lives there |
| --- | --- |
| `src/lib/game/maze.ts`, `landmarks.ts`, `world.ts` | Generation and section streaming |
| `src/lib/game/engine.ts`, `physics.ts` | Game loop, controls, Rapier movement |
| `src/lib/game/stalker.ts`, `entity-*.ts` | Creature behavior, navigation, model, gait |
| `src/lib/game/computer-*.ts` | CRT workstations and the in-world browser |
| `src/lib/game/audio.ts`, `acoustics.ts` | Spatial audio and room acoustics |
| `src/lib/game/renderer.ts`, `src/shaders/*.wgsl` | VHS, water, CRT, and noise shaders |
| `tests/` | Node test suites for generation, physics, audio, and behavior |

The module-by-module tour, including the computer browsing model and its iframe limits, is in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run check:shaders
npm run build
```

`check:shaders` validates the WGSL with vgpu; a passing Next.js build alone does not. In development, add `?renderer=webgl` to exercise the fallback on a WebGPU-capable browser. The same checks run in GitHub Actions on every push and pull request.

## Deploy

It is a static Next.js shell with a client-side game, so any Next.js host works. On Vercel:

```sh
npx vercel@latest deploy
```

Vercel Web Analytics and Speed Insights are wired in and do nothing unless you enable them on your own project.

## Contributing

Issues and pull requests are welcome. A few things keep the game feeling like itself:

- Keep gameplay client-side, deterministic by tape seed, and bounded to resident sections.
- When you touch generation, verify connectivity and matching boundary gates (the maze and landmark tests do this).
- Main rooms stay oppressively bright and fluorescent: sickly yellow, damp brown carpet, no natural blue. The only interface is the camcorder HUD.
- Check visual and interaction changes in a real browser, not only in tests.

`AGENTS.md` has the same guidance for coding agents.

Not built yet: swimming, ledge-grab animations, and more advanced platforming.

## Credits and license

Made by [Pablo Stanley](https://pablostanley.com), in the tradition of the Backrooms creepypasta and the many games and videos it inspired.

The source code is released under the [MIT License](LICENSE).

Audio has its own terms, documented in [`public/audio/README.md`](public/audio/README.md): footsteps, creaks, cloth, and the flashlight click come from [Kenney's RPG Audio](https://kenney.nl/assets/rpg-audio) pack (CC0). The dial-up and shallow-water recordings are third-party sound effects that are not covered by the MIT license; replace them if you redistribute the game.
