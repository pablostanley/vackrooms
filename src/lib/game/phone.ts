import { stick } from "./gamepad";

export const phoneColor = "#ffc458";
type Mode = "record" | "resume" | "play" | "local";
export type Controls = { axes: number[]; buttons: number[] };

export function phoneView(mode: Mode) {
  const player = { playerLabel: "P1 PHONE", playerColor: phoneColor };
  if (mode === "play") return {
    ...player, kind: "gamepad", title: "Vackrooms", modes: ["gamepad"],
    parts: { left: "stick", right: "stick-buttons", shoulders: "none" },
    faceLabels: {
      "face.south": "JUMP", "face.east": "RUN", "face.west": "HOLD E", "face.north": "LIGHT",
    },
    captions: {
      "stick.left": "Move", "stick.right": "Look", "face.east": "Hold Run",
      "menu.select": "Light", "menu.start": "Pause",
    },
    instruments: { lcd: ["VACKROOMS", player.playerLabel, "TAP JUMP TWICE"] },
  };
  const local = mode === "local";
  return {
    ...player, kind: "surface",
    surface: {
      v: 1, id: mode, accent: phoneColor,
      root: { type: "column", children: [
        { type: "lcd", title: "VACKROOMS", text: player.playerLabel,
          sub: local ? "Return to the game on the computer" : "Left stick to move · Right stick to look" },
        ...(local ? [] : [{ type: "keys", columns: 1, shape: "tile", keys: [
          { id: mode, label: mode.toUpperCase(), event: mode, color: phoneColor },
        ] }]),
      ] },
    },
  };
}

// Only the game polls controls. Latch short taps between frames and discard
// them on transitions, including when the player enters a local-only dialog.
export class PhoneInput {
  private mode?: Mode;
  private previous: number[] = [];
  move = stick();
  look = stick();
  run = false;
  interact = false;
  jumps = 0;
  light = false;
  pause = false;
  start = false;

  constructor(private show: (view: ReturnType<typeof phoneView>) => void) {}

  reset() {
    this.move = stick();
    this.look = stick();
    this.previous = [];
    this.run = this.interact = false;
    this.consume();
  }

  consume() {
    this.jumps = 0;
    this.light = this.pause = this.start = false;
  }

  setMode(mode: Mode) {
    if (this.mode === mode) return;
    this.reset();
    this.mode = mode;
    this.show(phoneView(mode));
  }

  event(name: string) {
    if (name === this.mode && (name === "record" || name === "resume")) this.start = true;
  }

  update({ axes, buttons }: Controls, recovered = false) {
    if (this.mode !== "play") return;
    this.move = stick(axes[0], axes[1]);
    this.look = stick(axes[2], axes[3]);
    this.run = buttons[1] > 0.5;
    this.interact = buttons[2] > 0.5;
    const pressed = (i: number) => !recovered && buttons[i] > 0.5 && !(this.previous[i] > 0.5);
    if (pressed(0)) this.jumps = Math.min(2, this.jumps + 1);
    this.light ||= pressed(3) || pressed(8);
    this.pause ||= pressed(9);
    this.previous = buttons;
  }
}
