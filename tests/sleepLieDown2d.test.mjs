import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleSleepLieDown2D as pose, sleepSpineOffset2D as offset, SleepPoseChoice, transformSleepPoint2D } from '../src/sleepLieDown2d.ts';

test('awake pose has no extra translation or folded paws', () => {
  assert.ok(Object.values(pose(0)).every(v => Math.abs(v) === 0));
  assert.equal(offset(pose(0), .24, 226), 0);
});
test('paws fold before the chest lowers and head rests last', () => {
  assert.ok(pose(.17).pawTuck > 0);
  assert.equal(pose(.17).chestLower, 0);
  assert.equal(pose(.5).headRest, 0);
  assert.ok(pose(.8).chestLower > .9);
  assert.ok(pose(.8).headRest > 0);
});
test('head proportions and grounded base survive the lying pose', () => {
  for (const p of [.2,.5,.8,1]) {
    assert.equal(offset(pose(p), 0, 226), offset(pose(p), .24, 226));
    assert.equal(offset(pose(p), 1, 226), 0);
  }
});
test('torso stays ordered rather than folding through itself', () => {
  for (const p of [.2,.5,.8,1]) {
    let prev = -Infinity;
    for (let t=0;t<=1;t+=.01) {
      const y=226*t+offset(pose(p), t, 226);
      assert.ok(y>prev); prev=y;
    }
  }
});
test('sleep and wake blend continuously and need no separate timer', () => {
  let previous=0;
  for (let p=0;p<=1;p+=.001) {
    const y=offset(pose(p), .24, 226);
    assert.ok(y>=previous && y-previous<1); previous=y;
  }
  assert.deepEqual(pose(-1), pose(0));
  assert.deepEqual(pose(2), pose(1));
});

test('choose randomly once per sleep and keep the posture through sleep/wake frames', () => {
  let calls = 0;
  const choice = new SleepPoseChoice(() => ++calls === 1 ? .2 : .8);
  assert.equal(choice.update(false), 'prone');
  assert.equal(calls, 0);
  for (let i=0;i<100;i++) assert.equal(choice.update(true), 'prone');
  assert.equal(calls, 1);
  choice.update(false);
  assert.equal(choice.update(true), 'side');
  assert.equal(calls, 2);
});
test('side sleeping rolls only after the paws bend, then extends the forelegs', () => {
  assert.ok(Math.abs(pose(.3, 'side').roll) < 1e-6);
  assert.ok(pose(.7, 'side').roll < 0);
  const final = pose(1, 'side');
  assert.equal(final.roll, -Math.PI/2);
  assert.equal(final.forelegStretch, 1);
  const head=transformSleepPoint2D(final,196,150,196,308,226);
  const hips=transformSleepPoint2D(final,196,308,196,308,226);
  assert.ok(Math.abs(head.y-hips.y)<.01);
  assert.ok(head.x>40 && hips.x<380);
});
