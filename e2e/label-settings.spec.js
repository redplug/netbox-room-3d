import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

const panel = page => page.locator('#r3-label-settings');
const field = (page, key) => page.locator(`#r3-label-settings [data-label-key="${key}"]`);
const act = (page, action) => page.locator(`#r3-label-settings [data-label-action=${action}]`);
const status = page => page.locator('#r3-label-settings [role=status]');
const open = page => page.locator('#r3-label-settings-open').click();
const chosen = page => page.locator('#r3-label-settings [data-label-key]:checked').evaluateAll(rows => rows.map(row => row.dataset.labelKey));
// Label keys drawn on one placed device, front face only, from top to bottom.
const drawn = page => page.evaluate(() => {
  const scene = window.__labelScene, rack = scene.racks.find(r => scene.rackNodes.has(r.id)), device = rack.devices.find(d => d.position != null);
  const rows = [];
  scene.rackNodes.get(rack.id).group.traverse(o => { if (o.userData.identifierKind && o.userData.deviceId === device.id && o.rotation.y === 0) rows.push(o); });
  return rows.map(o => o.userData.identifierKind);
});

async function start(page, apiPatch = '') {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/frontend/main.js*', async route => {
    const response = await route.fetch(), body = await response.text();
    expect(body).toContain('scene = new RoomScene');
    await route.fulfill({ response, body: body.replace('scene = new RoomScene', 'scene = window.__labelScene = new RoomScene') });
  });
  if (apiPatch) await page.route('**/frontend/api.js*', async route => { const response = await route.fetch(); await route.fulfill({ response, body: `${await response.text()}\n${apiPatch}` }); });
  await page.goto('http://127.0.0.1:5173');
  await page.waitForFunction(() => window.__labelScene?.racks?.length);
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial']);
  return errors;
}

test('preview, order, cancel, save and reuse in another Location and after reload', async ({ page }) => {
  const errors = await start(page); await open(page);
  expect(await chosen(page)).toEqual(['asset_tag', 'serial']);
  await expect(act(page, 'save')).toBeDisabled(); await expect(act(page, 'cancel')).toBeDisabled();
  await field(page, 'cf:demo_code').check();
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'cf:demo_code']);
  await page.getByRole('button', { name: '관리 코드 위로' }).click();
  await expect(page.getByRole('button', { name: '관리 코드 위로' })).toBeFocused();
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'cf:demo_code', 'serial']);
  await expect(page.locator('#r3-search')).toHaveAttribute('placeholder', '랙 · 서버명 · IP · 자산 태그 · 관리 코드 · 시리얼 번호 검색');
  expect(await page.evaluate(() => localStorage.getItem('room3d-label-settings-v1'))).toBeNull();
  await act(page, 'cancel').click();
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial']);

  await field(page, 'cf:demo_code').check(); await field(page, 'asset_tag').uncheck(); await field(page, 'role').check();
  await act(page, 'save').click(); await expect(status(page)).toContainText('저장했습니다');
  await expect(act(page, 'save')).toBeDisabled(); await act(page, 'close').click();
  await expect(panel(page)).toBeHidden(); await expect(page.locator('#r3-label-settings-open')).toBeFocused();
  await expect.poll(() => drawn(page)).toEqual(['serial', 'cf:demo_code', 'role']);
  await page.locator('#r3-location').selectOption('2');
  await expect(page.locator('#r3-room-summary')).toContainText('네트워크실 B');
  await expect.poll(() => drawn(page)).toEqual(['serial', 'cf:demo_code', 'role']);
  await page.reload(); await page.waitForFunction(() => window.__labelScene?.racks?.length);
  await expect.poll(() => drawn(page)).toEqual(['serial', 'cf:demo_code', 'role']);
  await expect(page.locator('[data-action=save]')).toBeDisabled(); expect(errors).toEqual([]);
});

test('search, quality report, CSV and details follow the selected fields', async ({ page }) => {
  const errors = await start(page); await open(page);
  await field(page, 'cf:demo_code').check(); await field(page, 'status').check(); await field(page, 'asset_tag').uncheck();
  await act(page, 'save').click(); await expect(status(page)).toContainText('저장했습니다'); await act(page, 'close').click();
  await page.locator('#r3-search').fill('sn-10002');
  await expect(page.locator('[data-action=find-device]')).toHaveCount(1);
  await expect(page.locator('[data-action=find-device] mark')).toHaveText('SN-10002');
  await page.locator('#r3-search').fill('DEMO-10002'); await expect(page.locator('[data-action=find-device]')).toHaveCount(0);
  await page.locator('#r3-search').fill('');
  await page.locator('#r3-inventory-open').click(); await expect(page.locator('[data-inventory=refresh]')).toBeEnabled();
  await expect(page.locator('#r3-inventory form')).toContainText('시리얼 번호 · 관리 코드의 대소문자 구분 없는');
  await page.locator('#r3-inventory [data-inventory=quality]').click();
  await expect(page.locator('#r3-inventory .r3-inventory-results')).toContainText('관리 코드 중복 (조회 범위)');
  await expect(page.locator('#r3-inventory .r3-inventory-results')).not.toContainText('자산 태그');
  await expect(page.locator('#r3-inventory .r3-inventory-results')).not.toContainText('상태 중복');
  const download = page.waitForEvent('download'); await page.locator('[data-inventory=csv]').click();
  const csv = await fs.readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('"Device ID","Device","시리얼 번호","관리 코드","상태","Location"');
  await page.locator('#r3-inventory [data-inventory=detail]').first().click();
  await expect(page.locator('#r3-inventory .r3-inventory-details dt')).toHaveText(['시리얼 번호', '관리 코드', '상태', 'IP', '모델', 'Location', '랙', 'U']);
  expect(errors).toEqual([]);
});

test('details opened before a label change are not shown again with the wrong fields', async ({ page }) => {
  await start(page);
  await page.locator('#r3-inventory-open').click(); await expect(page.locator('[data-inventory=refresh]')).toBeEnabled();
  await page.locator('[name=identifier]').fill('SN-10002'); await page.locator('#r3-inventory [data-inventory=detail]').click();
  await expect(page.locator('#r3-inventory .r3-inventory-details')).toBeVisible(); await page.locator('[data-inventory=close]').click();
  await open(page); await field(page, 'cf:demo_code').check(); await field(page, 'serial').uncheck();
  await page.locator('#r3-inventory-open').click(); await expect(page.locator('#r3-inventory .r3-inventory-details')).toHaveCount(0);
  await expect(page.locator('.r3-inventory-results')).toContainText('0개 일치');
  await page.locator('[name=identifier]').fill('C-2'); await expect(page.locator('.r3-inventory-result').first()).toContainText('관리 코드: C-2');
});

test('limits explain a fifth field and the last remaining field', async ({ page }) => {
  await start(page); await open(page);
  await field(page, 'name').check(); await field(page, 'model').check();
  await field(page, 'role').click(); await expect(status(page)).toContainText('최대 4개');
  await expect(field(page, 'role')).not.toBeChecked(); await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'name', 'model']);
  for (const key of ['name', 'model', 'serial']) await field(page, key).uncheck();
  await field(page, 'asset_tag').click(); await expect(status(page)).toContainText('1개 이상');
  await expect(field(page, 'asset_tag')).toBeChecked(); await expect.poll(() => drawn(page)).toEqual(['asset_tag']);
});

test('closing the panel or changing Location discards the preview', async ({ page }) => {
  await start(page);
  for (const discard of [() => act(page, 'close').click(), () => page.keyboard.press('Escape'), () => page.locator('#r3-location').selectOption('2')]) {
    if (!await panel(page).isVisible()) await open(page);
    await field(page, 'role').check(); await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'role']);
    await discard(); await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial']);
  }
  await expect(page.locator('#r3-location')).toHaveValue('2'); expect(await chosen(page)).toEqual(['asset_tag', 'serial']);
});

test('a preview survives saving the layout', async ({ page }) => {
  await start(page); await page.locator('[data-edit=placement][data-key=locked]').check();
  await open(page); await field(page, 'role').check();
  await page.locator('[data-action=save]').click(); await expect(page.locator('#r3-notice')).toContainText('배치를 저장했습니다');
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'role']); await expect(act(page, 'save')).toBeEnabled();
});

test('readonly users can open but not change or save', async ({ page }) => {
  await start(page, 'const settings=API.prototype.labelSettings;API.prototype.labelSettings=async function(){return {...await settings.call(this),can_edit:false};};');
  await open(page); await expect(panel(page)).toContainText('읽기 전용');
  await expect(page.locator('#r3-label-settings [data-label-key]:enabled')).toHaveCount(0);
  await expect(page.locator('#r3-label-settings [data-label-move]:enabled')).toHaveCount(0);
  await expect(act(page, 'save')).toBeDisabled();
});

test('failed saves explain the problem and keep the preview', async ({ page }) => {
  await start(page, "API.prototype.saveLabelSettings=function(selected){return this.request('/qa-label-settings',{method:'POST',body:JSON.stringify({selected})});};");
  await open(page); await field(page, 'role').check();
  // NetBox renders 403 as an HTML page.
  const replies = { 403: { status: 403, contentType: 'text/html', body: '<h1>Access Denied</h1>' }, 400: { status: 400, json: { error: '거부 400' } } };
  let mode; await page.route('**/qa-label-settings', route => replies[mode] ? route.fulfill(replies[mode]) : route.abort());
  for (mode of [403, 400, 'network']) {
    await act(page, 'save').click();
    await expect(status(page)).toContainText({ 403: '권한이 없거나', 400: '거부 400', network: '라벨 설정을 저장하지 못했습니다. 네트워크에 연결할 수 없습니다.' }[mode]); await expect(status(page)).toHaveClass(/error/);
    await expect(status(page)).not.toContainText(/fetch/i);
    expect(await chosen(page)).toEqual(['asset_tag', 'serial', 'role']); await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'role']);
    await expect(act(page, 'save')).toBeEnabled();
  }
});

test('custom field names and values are shown literally', async ({ page }) => {
  const evil = '<img src=x onerror="window.__labelXSS=1">&';
  const errors = await start(page, `const evil=${JSON.stringify(evil)};
    const settings=API.prototype.labelSettings;API.prototype.labelSettings=async function(){const c=await settings.call(this);return {...c,fields:[...c.fields,{key:'cf:evil',label:evil,kind:'custom',identifier:true}]};};
    for(const name of ['load','devices']){const original=API.prototype[name];API.prototype[name]=async function(...args){const r=await original.apply(this,args);for(const d of r.devices||r.racks.flatMap(x=>x.devices))if('cf:evil' in d.labels)d.labels['cf:evil']=evil;return r;};}`);
  await open(page); await expect(panel(page)).toContainText(evil); await field(page, 'cf:evil').check();
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'cf:evil']);
  await page.locator('#r3-search').fill('<img'); await expect(page.locator('[data-action=find-device] mark').first()).toHaveText(evil);
  await page.locator('[data-action=find-device]').first().click(); await expect(page.locator('#r3-inspector dt').nth(2)).toHaveText(evil);
  await page.locator('#r3-inventory-open').click(); await expect(page.locator('[data-inventory=refresh]')).toBeEnabled();
  await page.locator('[name=identifier]').fill('<img'); await expect(page.locator('.r3-inventory-result').first()).toContainText(evil);
  expect(await page.locator('#room3d img[src=x]').count()).toBe(0);
  expect(await page.evaluate(() => window.__labelXSS)).toBeUndefined(); expect(errors).toEqual([]);
});

for (const [width, height] of [[1600, 1080], [390, 844]]) test(`panel stays on screen and four 1U labels are readable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await start(page);
  const stage = await page.locator('.r3-stage').boundingBox(), launcher = await page.locator('#r3-label-settings-open').boundingBox();
  expect(launcher.x).toBeGreaterThanOrEqual(stage.x); expect(launcher.x + launcher.width).toBeLessThanOrEqual(stage.x + stage.width);
  await open(page);
  await field(page, 'cf:demo_code').check(); await field(page, 'cf:demo_installed').check();
  await expect.poll(() => drawn(page)).toEqual(['asset_tag', 'serial', 'cf:demo_code', 'cf:demo_installed']);
  for (const locator of [panel(page), act(page, 'close'), act(page, 'cancel'), act(page, 'save')]) {
    const box = await locator.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(height);
  }
  await page.screenshot({ path: `artifacts/label-settings-${width}.png` });
  for (const count of [4, 1]) {
    if (count === 1) for (const key of ['serial', 'cf:demo_code', 'cf:demo_installed']) await field(page, key).uncheck();
    await page.evaluate(() => {
      const scene = window.__labelScene, rack = scene.racks.find(r => scene.rackNodes.has(r.id)), device = rack.devices.find(d => d.position != null);
      const mesh = scene.rackNodes.get(rack.id).devices.get(device.id), at = mesh.getWorldPosition(mesh.position.clone());
      scene.controls.minDistance = .1; scene.camera.position.set(at.x, at.y, at.z + 1.1); scene.controls.target.copy(at); scene.controls.update(); scene.draw();
    });
    await page.waitForTimeout(200); await page.screenshot({ path: `artifacts/label-1u-${count}-${width}.png` });
    await page.evaluate(() => { const { camera, controls } = window.__labelScene; camera.position.z = 2 * controls.target.z - camera.position.z - 1; controls.update(); window.__labelScene.draw(); });
    await page.waitForTimeout(200); await page.screenshot({ path: `artifacts/label-1u-${count}-${width}-rear.png` });
  }
});

test('compiled NetBox viewer previews, saves for everyone and restores the settings', async ({ page }) => {
  const url = 'http://127.0.0.1:18080/plugins/room-3d/';
  await page.goto(url);
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('room3d-demo');
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('room3d-local-demo');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#r3-canvas canvas')).toBeVisible(); await expect(page.locator('#r3-save-state')).not.toHaveText('불러오는 중');
  await open(page); const before = await chosen(page);
  const extra = before.includes('role') ? 'name' : 'role';
  const preview = page.waitForResponse(r => r.url().includes('label_fields='));
  await field(page, extra).check(); expect((await preview).status()).toBe(200);
  try {
    await act(page, 'save').click(); await expect(status(page)).toContainText('저장했습니다');
    await page.reload(); await expect(page.locator('#r3-save-state')).not.toHaveText('불러오는 중');
    await open(page); expect(await chosen(page)).toEqual([...before, extra]);
  } finally {
    await field(page, extra).uncheck(); await act(page, 'save').click(); await expect(status(page)).toContainText('저장했습니다');
  }
});

test('compiled viewer explains the real NetBox HTML 403 and keeps the preview', async ({ page }) => {
  await page.goto('http://127.0.0.1:18080/plugins/room-3d/');
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('room3d-demo');
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('room3d-local-demo');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#r3-save-state')).not.toHaveText('불러오는 중');
  await open(page); const before = await chosen(page), extra = before.includes('role') ? 'name' : 'role';
  await field(page, extra).check();
  // An invalid CSRF token makes the server itself reject the write.
  await page.evaluate(() => { document.querySelector('[name=csrfmiddlewaretoken]').value = 'invalid'; });
  const rejected = page.waitForResponse(r => r.url().endsWith('/label-settings/') && r.request().method() === 'POST');
  await act(page, 'save').click(); const response = await rejected;
  expect(response.status()).toBe(403); expect(response.headers()['content-type']).toContain('text/html');
  await expect(status(page)).toContainText('권한이 없거나'); await expect(status(page)).toHaveClass(/error/);
  expect(await chosen(page)).toEqual([...before, extra]); await expect(act(page, 'save')).toBeEnabled();
});

for (const blocked of ['no visible Location', 'a Location that fails to load']) test(`compiled viewer still searches, reports and opens shared devices with ${blocked}`, async ({ page }) => {
  const url = 'http://127.0.0.1:18080/plugins/room-3d/', deviceCalls = [];
  await page.goto(url);
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('room3d-demo');
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('room3d-local-demo');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#r3-save-state')).not.toHaveText('불러오는 중');
  const device = await page.evaluate(async () => (await (await fetch('/plugins/room-3d/data/devices/')).json()).devices[0]), serial = `QA-SN-${device.id}`;
  if (blocked === 'no visible Location') await page.route('**/data/locations/', route => route.fulfill({ json: { locations: [] } }));
  else await page.route('**/data/locations/*/', route => route.fulfill({ status: 400, json: { error: 'QA Location error' } }));
  // The real server validates label_fields; the fixture hides the placement and fills the blank demo serials.
  await page.route('**/data/devices/**', async route => {
    const response = await route.fetch(); deviceCalls.push(response.status());
    if (!response.ok()) return route.fulfill({ response });
    const data = await response.json(); for (const d of data.devices) { d.location_id = d.rack_id = null; if ('serial' in d.labels) d.labels.serial = `QA-SN-${d.id}`; }
    await route.fulfill({ response, json: data });
  });
  await page.goto(`${url}?device=${device.id}`);
  const details = page.locator('#r3-inventory .r3-inventory-details');
  await expect(details.getByRole('heading')).toHaveText(device.name); await expect(details).toContainText(serial);
  await page.locator('#r3-inventory [data-inventory=search]').click(); await expect(page.locator('[data-inventory=refresh]')).toBeEnabled();
  await page.locator('[name=identifier]').fill(serial);
  await expect(page.locator('.r3-inventory-result').filter({ hasText: device.name }).first()).toBeVisible();
  await page.locator('#r3-inventory [data-inventory=quality]').click();
  await expect(page.locator('#r3-inventory form')).not.toContainText('장비 0개');
  expect(deviceCalls.length).toBeGreaterThanOrEqual(2); expect(deviceCalls.every(code => code === 200)).toBe(true);
});

test('compiled viewer explains a lost connection in Korean on every screen', async ({ page }) => {
  await page.goto('http://127.0.0.1:18080/plugins/room-3d/');
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('room3d-demo');
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('room3d-local-demo');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#r3-save-state')).not.toHaveText('불러오는 중');
  await page.route('**/plugins/room-3d/data/**', route => route.abort('internetdisconnected'));
  const korean = async locator => { await expect(locator).toContainText('네트워크에 연결할 수 없습니다.'); await expect(locator).not.toContainText(/fetch/i); };
  await page.locator('[data-action=reload]').click(); await korean(page.locator('#r3-notice'));
  await open(page); const extra = (await chosen(page)).includes('role') ? 'name' : 'role';
  await field(page, extra).check(); await korean(status(page));
  await act(page, 'save').click(); await expect(status(page)).toContainText('저장하지 못했습니다'); await korean(status(page));
  await act(page, 'close').click();
  await page.locator('#r3-inventory-open').click(); await korean(page.locator('.r3-inventory-status')); await page.locator('[data-inventory=close]').click();
  await page.locator('#r3-operations-open').click(); await page.locator('#r3-operations [data-tab="4"]').click();
  await page.locator('#r3-operations [data-op=cleanup-preview]').click(); await korean(page.locator('.r3-operation-status'));
});
