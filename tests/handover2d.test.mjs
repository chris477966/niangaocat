import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Handover2D, HANDOVER_2D_DURATION_MS as duration, canHandover2D } from '../src/handover2d.ts';

const silver = { id: 'my-silver-point' };
const black = { id: 'black' };
const calico = { id: 'calico' };

test('custom silver point can exchange with built-in cats in both directions', () => {
  assert.equal(canHandover2D(silver.id, black.id, false), true);
  assert.equal(canHandover2D(black.id, silver.id, false), true);
  assert.equal(canHandover2D(silver.id, silver.id, false), false);
  assert.equal(canHandover2D(silver.id, 'dafeiyu', false), false);
  assert.equal(canHandover2D('dafeiyu', silver.id, false), false);
  assert.equal(canHandover2D(silver.id, black.id, true), false);
});

test('incoming cat starts outside the stage while the resident stays seated', () => {
  const timeline = new Handover2D();
  timeline.start(silver, black, 100);
  const [old, incoming] = timeline.sample(100, 420);
  assert.equal(old.appearance, silver);
  assert.ok(Math.abs(old.offsetX) < 1e-6);
  assert.equal(incoming.appearance, black);
  assert.ok(incoming.offsetX > 390);
  assert.equal(incoming.incoming, true);
  assert.equal(timeline.resident(100), silver);
});

test('actors approach and leave in one direction and settle without a final jump', () => {
  const timeline = new Handover2D();
  timeline.start(silver, black, 0);
  let previousOld = 0, previousIncoming = Infinity;
  for (let t = 0; t < duration; t += 10) {
    const [old, incoming] = timeline.sample(t, 420);
    assert.ok(old.offsetX <= previousOld + 1e-6);
    assert.ok(incoming.offsetX <= previousIncoming + 1e-6);
    for (const actor of [old, incoming]) {
      for (const key of ['offsetX', 'offsetY', 'tilt', 'scale']) assert.ok(Number.isFinite(actor[key]));
    }
    previousOld = old.offsetX;
    previousIncoming = incoming.offsetX;
  }
  const final = timeline.sample(duration - 0.01, 420)[1];
  assert.ok(Math.abs(final.offsetX) < 0.01);
  assert.ok(Math.abs(final.offsetY) < 0.01);
  assert.ok(Math.abs(final.scale - 1) < 0.01);
  assert.equal(timeline.sample(duration, 420), null);
  assert.equal(timeline.active, false);
  assert.equal(timeline.resident(duration), undefined);
});

test('rapid early switching keeps the seated resident and replaces the target', () => {
  const timeline = new Handover2D();
  timeline.start(silver, black, 0);
  const resident = timeline.resident(200);
  timeline.start(resident, calico, 200);
  assert.deepEqual(timeline.sample(200, 420).map(a => a.appearance), [silver, calico]);
});

test('late switching starts from the new resident, never a stale previous skin', () => {
  const timeline = new Handover2D();
  timeline.start(silver, black, 0);
  assert.equal(timeline.resident(duration * .7), black);
  timeline.start(timeline.resident(duration * .7), calico, duration * .7);
  assert.equal(timeline.sample(duration * .7, 420)[0].appearance, black);
});

test('cancellation clears actors and can be called repeatedly', () => {
  const timeline = new Handover2D();
  timeline.start(silver, black, 0);
  timeline.cancel(); timeline.cancel();
  assert.equal(timeline.active, false);
  assert.equal(timeline.sample(1000, 420), null);
  assert.equal(timeline.resident(1000), undefined);
});
