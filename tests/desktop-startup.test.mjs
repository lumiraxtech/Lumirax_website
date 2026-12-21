import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleDesktopStartup} from '../desktop/startup.mjs';

test('ESM startup returns before Electron ready, then initializes exactly once', async () => {
  let ready, created = 0;
  const pending = new Promise(resolve => { ready = resolve; });
  const app = {
    requestSingleInstanceLock: () => true,
    whenReady: () => pending,
    quit() { assert.fail('primary instance must remain open'); },
    exit() { assert.fail('startup should succeed'); },
  };
  assert.equal(scheduleDesktopStartup(app, async () => { created++; }), true);
  assert.equal(created, 0);
  ready();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(created, 1);
});

test('second instance quits without waiting or creating a second workbench', () => {
  let quit = 0;
  const app = {
    requestSingleInstanceLock: () => false,
    quit() { quit++; },
    whenReady() { assert.fail('second instance must not initialize'); },
  };
  assert.equal(scheduleDesktopStartup(app, () => assert.fail('duplicate window')), false);
  assert.equal(quit, 1);
});

test('initialization errors are reported and terminate the failed instance', async () => {
  const failure = new Error('test initialization failure'), reported = [], exits = [];
  const app = {
    requestSingleInstanceLock: () => true,
    whenReady: () => Promise.resolve(),
    exit(code) { exits.push(code); },
  };
  scheduleDesktopStartup(app, async () => { throw failure; }, error => reported.push(error));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(reported, [failure]);
  assert.deepEqual(exits, [1]);
});
