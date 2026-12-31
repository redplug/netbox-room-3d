import test from 'node:test';
import assert from 'node:assert/strict';
import { hasLabels, labelValue, mergeLabels, moveLabel, pickFields, toggleLabel } from '../labels.js';
import { API } from '../api.js';

test('selection keeps one to four fields and its order', () => {
  assert.deepEqual(toggleLabel(['a', 'b'], 'c'), ['a', 'b', 'c']);
  assert.deepEqual(toggleLabel(['a', 'b'], 'a'), ['b']);
  assert.throws(() => toggleLabel(['a'], 'a'), /1개 이상/);
  assert.throws(() => toggleLabel(['a', 'b', 'c', 'd'], 'e'), /최대 4개/);
  assert.deepEqual(moveLabel(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
  assert.deepEqual(moveLabel(['a', 'b'], 'a', -1), ['a', 'b']);
  assert.deepEqual(moveLabel(['a', 'b'], 'b', 1), ['a', 'b']);
  assert.deepEqual(pickFields([{ key: 'a' }, { key: 'b' }], ['b', 'deleted', 'a']), [{ key: 'b' }, { key: 'a' }]);
});

test('preview values merge by device without losing the saved fields', () => {
  const racks = [{ devices: [{ id: 1, labels: { serial: 'S' } }, { id: 2 }] }];
  assert.equal(hasLabels(racks, ['serial']), false);
  mergeLabels(racks, [{ devices: [{ id: 1, labels: { role: 'R' } }] }, { devices: [{ id: 2, labels: { serial: '', role: '0' } }] }]);
  assert.deepEqual(racks[0].devices.map(d => d.labels), [{ serial: 'S', role: 'R' }, { serial: '', role: '0' }]);
  assert.equal(hasLabels(racks, ['serial', 'role']), true);
  assert.equal(labelValue({ labels: { a: 0 } }, 'a'), '0'); assert.equal(labelValue({}, 'a'), '');
});

test('demo and NetBox clients follow the same label contract', async t => {
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  globalThis.window = { location: { href: 'https://netbox.example/plugins/room-3d/' } };
  globalThis.document = { querySelector: () => null };
  const fetched = [], originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => { fetched.push([String(url), options.method, options.body]); return { ok: true, json: async () => ({}) }; };
  t.after(() => { globalThis.fetch = originalFetch; for (const key of ['localStorage', 'window', 'document']) delete globalThis[key]; });

  const demo = new API({ dataset: { demo: 'true' } }); await demo.list();
  const labelsOf = async (...args) => Object.keys((await demo.load(1, ...args)).racks[0].devices[0].labels);
  assert.deepEqual((await demo.labelSettings()).selected, ['asset_tag', 'serial']);
  assert.deepEqual(await labelsOf(undefined, ['cf:demo_code']), ['cf:demo_code']);
  assert.deepEqual(await labelsOf(), ['asset_tag', 'serial']);
  assert.deepEqual(await labelsOf(undefined, []), ['asset_tag', 'serial']);
  assert.deepEqual((await demo.saveLabelSettings(['role', 'serial'])).selected, ['role', 'serial']);
  assert.deepEqual(await labelsOf(), ['role', 'serial']);
  assert.deepEqual(Object.keys((await demo.devices()).devices[0].labels), ['role', 'serial']);
  for (const bad of [[], ['serial', 'serial'], ['unknown'], ['asset_tag', 'serial', 'name', 'role', 'model']]) await assert.rejects(demo.saveLabelSettings(bad));

  const api = new API({ dataset: { api: '/plugins/room-3d/data/locations/' } });
  api.locations = [{ id: 1, url: '/plugins/room-3d/data/locations/1/' }];
  await api.labelSettings(); await api.saveLabelSettings(['cf:x']); await api.load(1, true, ['cf:x', 'serial']); await api.devices(3, { labelKeys: ['serial'] }); await api.load(1, undefined, []); await api.devices(3, { labelKeys: [] });
  assert.deepEqual(fetched.map(([url, method, body]) => [url.replace('https://netbox.example/plugins/room-3d/data/', ''), method, body]), [
    ['label-settings/', undefined, undefined], ['label-settings/', 'POST', '{"selected":["cf:x"]}'],
    ['locations/1/?descendants=true&label_fields=cf%3Ax%2Cserial', undefined, undefined], ['devices/?device=3&label_fields=serial', undefined, undefined],
    ['locations/1/', undefined, undefined], ['devices/?device=3', undefined, undefined]]);
});
