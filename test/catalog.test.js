import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTORS, FAMILIES } from '../src/catalog.js';

test('every motor is complete', () => {
  const families = new Set(FAMILIES.map((f) => f[0]));
  const ids = new Set();
  for (const m of MOTORS) {
    assert.ok(!ids.has(m.id), `duplicate ${m.id}`);
    ids.add(m.id);
    assert.ok(families.has(m.family), m.id);
    for (const key of ['en', 'bn', 'uses', 'good', 'bad']) assert.ok(m[key]?.length > 2, `${m.id}.${key}`);
    assert.ok(m.how.length >= 2, `${m.id}.how`);
    assert.ok(['radial', 'special'].includes(m.build.kind), m.id);
    if (m.build.kind === 'radial') assert.ok(m.build.body, `${m.id}.body`);
  }
});
