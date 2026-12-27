import assert from "node:assert/strict";
import test from "node:test";
import { PhoneInput, phoneView } from "../src/lib/game/phone";

function frame(...down: number[]) {
  return {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, i) => Number(down.includes(i))),
  };
}

test("only the current phone menu can start the tape, once", () => {
  const views: unknown[] = [];
  const phone = new PhoneInput((view) => views.push(view));
  phone.setMode("record");
  phone.setMode("record");
  phone.event("resume");
  assert.equal(phone.start, false);
  phone.event("record");
  assert.equal(phone.start, true);
  phone.consume();
  phone.setMode("play");
  phone.event("record");
  assert.equal(phone.start, false);
  phone.setMode("resume");
  phone.event("resume");
  assert.equal(phone.start, true);
  assert.deepEqual(views, [phoneView("record"), phoneView("play"), phoneView("resume")]);
});

test("two short taps survive one slow frame while movement, Run and E stay held", () => {
  const phone = new PhoneInput(() => {});
  phone.setMode("play");
  for (const input of [frame(0), frame(), frame(0, 3), frame(0, 3)]) phone.update(input);
  phone.update({ ...frame(1, 2), axes: [0, -1, 1, 0] });
  assert.equal(phone.jumps, 2);
  assert.equal(phone.light, true);
  phone.consume();
  assert.deepEqual(phone.move, { x: 0, y: -1 });
  assert.deepEqual(phone.look, { x: 1, y: 0 });
  assert.ok(phone.run && phone.interact);
  phone.update(frame(0, 3, 9), true);
  assert.equal(phone.jumps, 0);
  assert.ok(!phone.run && !phone.interact && !phone.light && !phone.pause);
  phone.update(frame());
  phone.update(frame(9));
  assert.equal(phone.pause, true);
});

test("local dialogs and tape changes clear holds and ignore stale or unrelated input", () => {
  const phone = new PhoneInput(() => {});
  phone.setMode("play");
  phone.update({ ...frame(0, 1, 2, 3), axes: [0, -1, 1, 0] });
  phone.setMode("local");
  phone.update(frame(9));
  phone.event("resume");
  assert.ok(!phone.start && !phone.pause && !phone.jumps && !phone.light);
  assert.ok(!phone.run && !phone.interact);
  assert.equal(phone.move.y, 0);
  assert.equal(phone.look.x, 0);
  phone.setMode("play");
  phone.update({ ...frame(4, 5, 6, 7, 10, 11, 12, 13, 14, 15), axes: [NaN, 1, 0.1, 0] });
  assert.ok(!phone.run && !phone.interact && !phone.start && !phone.pause);
  assert.equal(phone.move.y, 0);
  assert.equal(phone.look.x, 0);
  phone.update(frame(1, 2));
  phone.reset();
  assert.ok(!phone.run && !phone.interact);
});
