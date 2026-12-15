import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Knitting2D } from '../src/knitting2d.ts';
import { KNITTING_TARGET_SECONDS, DEFAULT_KNITTING_PERSISTED } from '../src/knittingState.ts';

test('knits only after idle, input and privacy/exclusive interactions interrupt without losing progress', () => {
  const k = new Knitting2D();
  assert.equal(k.step(.05, 17000, true), null);
  assert.equal(k.step(.05, 18000, true), 'start');
  k.step(.1, 19000, true);
  assert.equal(k.step(.1, 20000, false), 'stop');
  assert.equal(k.state.totalSeconds, .1);
  assert.equal(k.step(.1, 0, true), null);
  assert.equal(k.step(.1, 18000, true), 'start');
  assert.equal(k.state.sessionsCount, 2);
});
test('90 minutes of accumulated active time unlocks and wears a hat exactly once, then permits sleep', () => {
  const k = new Knitting2D();
  k.step(0,18000,true);
  let unlocks = 0;
  for(let i=0;i<54002;i++) if(k.step(.1,19000+i*100,true)==='unlocked') unlocks++;
  assert.equal(unlocks,1);
  assert.ok(k.state.totalSeconds >= KNITTING_TARGET_SECONDS);
  assert.equal(k.state.santaHatUnlocked,true);
  assert.equal(k.state.wearSantaHat,true);
  assert.equal(k.active,false);
  assert.equal(k.step(.1,6000000,true),null);
});
test('paused frames cannot grant offline hours and disabled mode earns no progress', () => {
  const k = new Knitting2D(); k.step(0,18000,true); k.step(3600,20000,true);
  assert.equal(k.state.totalSeconds,.1);
  k.setState({...DEFAULT_KNITTING_PERSISTED, enabled:false});
  assert.equal(k.step(.1,20000,true),'stop');
  const before=k.state.totalSeconds; k.step(.1,30000,true); assert.equal(k.state.totalSeconds,before);
});
test('restoring canonical progress keeps unlock sticky and explicit Sleep bypasses knitting for this idle', () => {
  const k = new Knitting2D();
  k.setState({...DEFAULT_KNITTING_PERSISTED,totalSeconds:5400,santaHatUnlocked:true,wearSantaHat:true});
  k.setState(DEFAULT_KNITTING_PERSISTED);
  assert.equal(k.state.wearSantaHat,true);
  k.step(0,18000,true); assert.equal(k.skipIdle(),true);
  assert.equal(k.step(.1,90000,true),null);
  k.step(.1,0,true); assert.equal(k.step(.1,18000,true),'start');
});

test('dismissed completion stays closed across stale snapshots and later idle sessions', async () => {
  const { mergeKnittingPersisted } = await import('../src/knittingState.ts');
  const k = new Knitting2D();
  k.setState({ ...DEFAULT_KNITTING_PERSISTED, totalSeconds: KNITTING_TARGET_SECONDS - .05 });
  k.step(0, 18000, true);
  assert.equal(k.step(.1, 18100, true), 'unlocked');
  const stale = k.snapshot();
  assert.equal(stale.santaHatBubbleDismissed, false);
  const closed = mergeKnittingPersisted(stale, { santaHatBubbleDismissed: true });
  k.setState(closed);
  assert.equal(mergeKnittingPersisted(closed, stale).santaHatBubbleDismissed, true);
  k.step(0, 0, true);
  assert.equal(k.step(0, 18000, true), 'start');
  for (let i = 0; i < 20; i++) k.step(.1, 19000, true);
  assert.equal(k.snapshot().santaHatBubbleDismissed, true);
  assert.equal(k.snapshot().wearSantaHat, true);
  assert.ok(k.snapshot().totalSeconds > stale.totalSeconds);
});
