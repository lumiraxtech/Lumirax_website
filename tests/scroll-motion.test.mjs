import test from 'node:test';
import assert from 'node:assert/strict';
import { visibleScrollProgress } from '../src/shared/scroll-motion.mjs';

test('首屏視差尚未結束，向下與反向滾動仍有連續進度', () => {
  const initial = visibleScrollProgress(124, 570, 694);
  const scrolled = visibleScrollProgress(-276, 570, 694);
  assert.ok(initial > 0 && initial < 1);
  assert.ok(scrolled > initial && scrolled < 1);
  assert.equal(visibleScrollProgress(124, 570, 694), initial);
  assert.equal(visibleScrollProgress(694, 570, 694), 0);
  assert.equal(visibleScrollProgress(-570, 570, 694), 1);
  assert.ok(Number.isFinite(visibleScrollProgress(0, 0, 0)));
});
