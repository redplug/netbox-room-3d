import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildRack } from '../scene-builders.js';

const FIELDS = [{ key: 'asset_tag', label: '자산 태그', identifier: true }, { key: 'serial', label: '시리얼 번호', identifier: true }];
function panels(device, options = {}) {
  const rows = [], content = new THREE.Group();
  const context = {
    content,
    cube(w, h, d, x, y, z, color, parent, options = {}) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, ...options }));
      mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    },
    textPanel(text, width, height, x, y, z, parent, rear, meta) { rows.push({ text, width, height, x, y, z, rear, ...meta }); },
    label(text, x, y, z, parent) { const label = new THREE.Object3D(); label.position.set(x, y, z); parent.add(label); return label; },
  };
  const rack = { id: 1, name: 'Rack', width: 600, depth: 1000, height: 2100, rail_width: 482.6, u_height: 42, starting_unit: 1, desc_units: false,
    devices: [{ id: 10, name: 'Device', u_height: 1, position: 1, face: 'front', full_depth: true, color: '#64748b', status: 'active', images: [], interfaces: [], ...device }] };
  buildRack.call(context, { rack_id: 1, x: 600, z: 600, rotation: 0 }, rack, { appearances: {} },
    { deviceLabels: true, labelFields: FIELDS, ...options });
  content.traverse(object => { object.geometry?.dispose(); for (const material of Array.isArray(object.material) ? object.material : object.material ? [object.material] : []) material.dispose(); });
  return rows;
}

const labels = rows => rows.filter(row => row.identifierKind);

test('selected labels retain their full values and order on both device faces', () => {
  const asset = 'ASSET-' + '0123456789'.repeat(8), serial = 'SN-' + 'ABCDEFGH'.repeat(8);
  const rows = labels(panels({ labels: { asset_tag: asset, serial, name: 'NOT-SELECTED' }, asset_tag: 'OLD-CONTRACT' }));
  for (const rear of [false, true]) {
    const face = rows.filter(row => row.rear === rear);
    assert.deepEqual(face.map(row => row.text), [`자산 태그: ${asset}`, `시리얼 번호: ${serial}`]);
    assert(face[0].y > face[1].y);
  }
  const reversed = labels(panels({ labels: { asset_tag: 'A', serial: 'S' } }, { labelFields: [...FIELDS].reverse() }));
  assert.deepEqual(reversed.filter(row => !row.rear).map(row => row.identifierKind), ['serial', 'asset_tag']);
});

test('one toggle removes every label', () => {
  assert.equal(labels(panels({ labels: { asset_tag: 'A-10', serial: 'SN-10' } }, { deviceLabels: false })).length, 0);
});

test('blank values create no label while zero is displayed', () => {
  assert.equal(labels(panels({ labels: { asset_tag: '  ', serial: '' } })).length, 0);
  assert.equal(labels(panels({})).length, 0);
  assert.deepEqual(labels(panels({ labels: { asset_tag: '0', serial: '' } })).map(row => row.text), ['자산 태그: 0', '자산 태그: 0']);
});

test('one to four labels never overlap each other, the name or the status and stay on the device', () => {
  const keys = ['asset_tag', 'serial', 'cf:a', 'cf:b'];
  const box = row => [row.x - row.width / 2, row.x + row.width / 2, row.y - row.height / 2, row.y + row.height / 2];
  const overlap = (a, b) => { const [p, q] = [box(a), box(b)]; return p[0] < q[1] - 1e-9 && q[0] < p[1] - 1e-9 && p[2] < q[3] - 1e-9 && q[2] < p[3] - 1e-9; };
  for (const u_height of [.5, 1, 2]) for (let count = 1; count <= 4; count++) for (const interfaces of [[], [{ id: 1, name: 'eth0' }]]) {
    const labelFields = keys.slice(0, count).map(key => ({ key, label: key }));
    const rows = panels({ u_height, interfaces, labels: Object.fromEntries(keys.map(key => [key, 'VALUE'])) }, { labelFields, statuses: true }).filter(row => row.deviceId);
    const half = (u_height * .04445 - .003) / 2;
    assert.equal(labels(rows).length, count * 2);
    for (const label of labels(rows)) {
      const [left, right, bottom, top] = box(label);
      assert(label.height > 0 && left >= -.4826 / 2 && right <= .4826 / 2 && bottom >= -half && top <= half);
      for (const other of rows) if (other !== label && other.rear === label.rear) assert(!overlap(label, other), `${count} labels on ${u_height}U: ${label.text} / ${other.text}`);
    }
  }
});

test('labels read in the selected order on the front and on the rear', () => {
  const keys = ['first', 'second', 'third', 'fourth'];
  for (let count = 1; count <= 4; count++) for (const rear of [false, true]) {
    const labelFields = keys.slice(0, count).map(key => ({ key, label: key }));
    const face = labels(panels({ labels: Object.fromEntries(keys.map(key => [key, 'V'])) }, { labelFields })).filter(row => row.rear === rear);
    // The rear panel is turned around, so its left edge for the viewer has the larger x.
    const read = [...face].sort((a, b) => b.y - a.y || (rear ? b.x - a.x : a.x - b.x));
    assert.deepEqual(read.map(row => row.identifierKind), keys.slice(0, count), `${count} labels, ${rear ? 'rear' : 'front'}`);
  }
});
