import test from 'node:test';
import assert from 'node:assert/strict';
import { API } from '../api.js';
import { operation } from '../operations-api.js';

const clients = {
  api: () => new API({ dataset: { api: '/data/locations/' } }).request('/data/x/'),
  operation: () => operation({ url: '/data/locations/1/' }, 'plans', { action: 'create' }),
};
function stub(t, fetch) {
  const before = { fetch: globalThis.fetch, document: globalThis.document, window: globalThis.window };
  Object.assign(globalThis, { fetch, document: { querySelector: () => null }, window: {} });
  t.after(() => Object.assign(globalThis, before));
}

for (const [name, send] of Object.entries(clients)) {
  test(`${name}: a lost connection is explained in Korean only`, async t => {
    for (const original of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.', '']) {
      stub(t, async () => { throw new TypeError(original); });
      await assert.rejects(send(), error => /^네트워크에 연결할 수 없습니다\. [^A-Za-z]+$/.test(error.message));
    }
  });
  test(`${name}: an aborted request keeps its AbortError`, async t => {
    const abort = new DOMException('Aborted', 'AbortError');
    stub(t, async () => { throw abort; });
    await assert.rejects(send(), error => error === abort);
  });
  test(`${name}: server messages are kept and a missing message shows the status`, async t => {
    for (const status of [400, 403]) {
      stub(t, async () => ({ ok: false, status, json: async () => ({ error: `서버 문구 ${status}` }) }));
      await assert.rejects(send(), { message: `서버 문구 ${status}` });
    }
    stub(t, async () => ({ ok: false, status: 500, json: async () => ({}) }));
    await assert.rejects(send(), { message: '요청 실패 (500)' });
  });
}
