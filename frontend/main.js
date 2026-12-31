import { rackUsage, deviceMatches, searchIPs, searchIdentifiers } from './inventory.js';
import './style.css';
import { objectTypes } from './objects.js';
import { API } from './api.js';
import { createStudio } from './studio.js';
import { createOperations } from './operations-ui.js';
import { createInventoryTools } from './inventory-tools.js';
import { deviceDetailsHTML } from './inventory-discovery.js';
import { createLabelSettings } from './label-settings.js';
import { hasLabels, identifierFields, mergeLabels } from './labels.js';
import { editMany } from './layout-tools.js';
import { resolveMotion, repairOverlaps } from './collision.js';
import packageInfo from '../package.json';
import { RoomScene } from './scene.js';
import { dimensions, deviceBottom, errors, footprint, safeURL, snap } from './geometry.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = value => structuredClone(value);
const root = document.querySelector('#room3d');
const api = new API(root);
let data, layout, baseline, baselineRacks, locationId, locations = [], selected = null, scene, dirty = false, busy = false, undo = [], dragBefore;
let onlyRackLocations = false, studio, operations, inventoryTools, navigationGeneration = 0;
let mode = '3d', filter = '', showPlaced = false, loadGeneration = 0;
const opts = { units: true, usage: true, statuses: true, statusFilter: '', grid: true, walls: true, labels: true, transparent: true, sides: false, deviceColors: false, deviceLabels: true, snap: true };

root.innerHTML = `
  <div class="r3-app">
    <div class="r3-location-bar"><label>LOCATION <select class="no-ts" id="r3-location" aria-label="Location 선택"></select></label><label class="r3-check"><input type="checkbox" id="r3-only-rack-locations"> 랙이 배치된 Location만</label><span id="r3-room-summary"></span><div class="r3-location-actions"><button class="r3-btn small" data-action="room">서버실 설정</button><button class="r3-btn small" data-action="reload">다시 불러오기</button><span id="r3-save-state" role="status">불러오는 중</span><button data-action="cancel" class="r3-btn small">취소</button><button data-action="save" class="r3-btn small primary">배치 저장</button></div></div>
    <div id="r3-notice" role="status" aria-live="polite" hidden></div>
    <div class="r3-workspace">
      <aside class="r3-library"><div class="r3-section-title"><h2>랙 라이브러리</h2><span id="r3-rack-count"></span></div><p class="r3-help">기존 랙을 화면으로 끌어다 배치하세요.</p><input id="r3-search" type="search"><label>장비 상태<select class="no-ts" id="r3-status-filter"><option value="">전체 상태</option></select></label><div id="r3-search-results"></div><label class="r3-check"><input type="checkbox" id="r3-show-placed"> 배치된 랙 포함</label><div id="r3-rack-list"></div><div class="r3-library-bottom"><span class="r3-eyebrow">ROOM OBJECTS</span><label>오브젝트 종류<select class="no-ts" id="r3-object-type" aria-label="오브젝트 종류">${Object.entries(objectTypes).map(([type, o]) => `<option value="${type}">${o.name}</option>`).join('')}</select></label><button data-action="add-block" class="r3-btn wide">＋ 룸 오브젝트 추가</button><div id="r3-block-list"></div></div></aside>
      <main class="r3-stage"><div class="r3-toolbar"><div class="r3-segment"><button data-action="view" data-view="3d" class="active">3D 보기</button><button data-action="view" data-view="top">평면 배치</button><button data-action="view" data-view="walk">워킹 모드</button></div><div class="r3-tools"><button data-action="fit" title="전체 보기">전체 보기</button><button data-action="undo" title="되돌리기">↶ 되돌리기</button><label><input id="r3-snap" type="checkbox" checked> 격자 맞춤</label></div></div><div id="r3-canvas"></div><div class="r3-stage-footer"><span id="r3-scene-stats"></span><span id="r3-controls-help">드래그 회전 · 우클릭 이동 · 휠 확대</span></div><div id="r3-invalid" role="alert" hidden></div></main>
      <aside id="r3-inspector" class="r3-inspector"></aside>
    </div>
    <footer class="r3-footer"><span><i></i> ${api.demo ? '샘플 데이터 · 이 브라우저에 저장됩니다' : 'NetBox 인벤토리 · 레이아웃만 저장됩니다'}</span><div><label><input id="r3-units" type="checkbox" checked> U 번호·빈 슬롯</label><label><input id="r3-usage" type="checkbox" checked> 사용 현황</label><label><input id="r3-statuses" type="checkbox" checked> 상태 표시</label><label><input id="r3-grid" type="checkbox" checked> 격자 표시</label><label>한 칸 (mm)<input id="r3-grid-size" type="number" min="100" max="5000" step="1" required aria-label="격자 한 칸 (mm)"></label><label>격자 시작<select class="no-ts" id="r3-grid-origin" aria-label="격자 배치 시작 위치"><option value="top-left">좌상</option><option value="bottom-left">좌하</option><option value="top-right">우상</option><option value="bottom-right">우하</option></select></label><label><input id="r3-walls" type="checkbox" checked> 벽</label><label><input id="r3-labels" type="checkbox" checked> 이름</label><label><input id="r3-deviceLabels" type="checkbox" checked> 장비 라벨 표시</label><label><input id="r3-transparent" type="checkbox" checked> 투명 프레임</label><label><input id="r3-sides" type="checkbox"> 랙 측면 덮개</label><label><input id="r3-deviceColors" type="checkbox"> 서버 상·하단 할당 색상</label></div></footer>
  </div>
  <dialog id="r3-room-dialog"><form id="r3-room-form"><div class="r3-dialog-title"><h2>서버실 기본 설정</h2><button type="button" class="r3-icon-button" data-action="close-room" aria-label="닫기">×</button></div><p>선택한 Location에 공간을 연결합니다. 모든 치수는 mm입니다.</p><label>서버실 이름<input name="name" required maxlength="100"></label><div class="r3-form-grid"><label>가로 (mm)<input type="number" name="width" min="500" max="100000" required></label><label>세로 (mm)<input type="number" name="depth" min="500" max="100000" required></label><label>높이 (mm)<input type="number" name="height" min="500" max="100000" required></label><label>격자 크기 (mm)<input type="number" name="grid" min="100" max="5000" required></label></div><label class="r3-check"><input name="include_descendants" type="checkbox"> 하위 Location의 랙 포함</label><p class="r3-help">공간을 줄이면 기존 배치가 경계를 벗어날 수 있습니다.</p><div class="r3-dialog-actions"><button type="button" data-action="close-room" class="r3-btn">닫기</button><button type="submit" class="r3-btn primary">설정 적용</button></div></form></dialog>`;
const $ = selector => root.querySelector(selector);
const labelSettings = createLabelSettings(root, api, { changed: () => render(), notice, isBusy: () => busy, setBusy: value => setBusy(value) });
let labelRequest = null;
// Preview fields, undo and restored inventories can all lack a label value; request each case once.
function syncLabels() {
  const { keys } = labelSettings, { racks } = data, signature = JSON.stringify(keys);
  if (hasLabels(racks, keys) || labelRequest?.racks === racks && labelRequest.signature === signature) return;
  const request = labelRequest = { racks, signature };
  api.load(locationId, layout.include_descendants, keys).then(next => { mergeLabels(racks, next.racks); if (racks === data.racks) render(); })
    .catch(error => { if (labelRequest === request) { labelRequest = null; labelSettings.failed(error); } });
}
const walkHeightControls = document.createElement('div');
walkHeightControls.id = 'r3-walk-height-controls'; walkHeightControls.setAttribute('role', 'group');
walkHeightControls.setAttribute('aria-label', '워킹 시점 높이');
Object.assign(walkHeightControls.style, { display: 'none', position: 'absolute', right: '12px', bottom: '32px', zIndex: '3', alignItems: 'center', gap: '4px', padding: '6px', maxWidth: 'calc(100% - 24px)', background: '#ffffffed', borderRadius: '6px', boxShadow: '0 2px 10px #17384612' });
walkHeightControls.innerHTML = '<button type="button" class="r3-btn small" data-walk-height="-0.25" aria-label="시점 높이 내리기" title="Q / Page Down">높이 -</button><span id="r3-walk-height-value" aria-label="현재 시점 높이">1.65 m</span><button type="button" class="r3-btn small" data-walk-height="0.25" aria-label="시점 높이 올리기" title="E / Page Up">높이 +</button>';
$('.r3-stage').append(walkHeightControls);
function showWalkHeight(height) {
  $('#r3-walk-height-value').textContent = `${height.toFixed(2)} m`;
  const limits = scene?.layout ? scene.walkHeightLimits() : null;
  walkHeightControls.querySelector('[data-walk-height="-0.25"]').disabled = !limits || height <= limits.min + 1e-9;
  walkHeightControls.querySelector('[data-walk-height="0.25"]').disabled = !limits || height >= limits.max - 1e-9;
}
walkHeightControls.addEventListener('click', event => {
  const button = event.target.closest('[data-walk-height]');
  if (!button || mode !== 'walk') return;
  scene.changeWalkHeight(Number(button.dataset.walkHeight)); scene.renderer.domElement.focus();
});
const versionLabel = document.createElement('span'); versionLabel.className = 'r3-version';
versionLabel.textContent = `Room 3D v${root.dataset.version || packageInfo.version}`;
versionLabel.setAttribute('aria-label', 'Room 3D plugin version');
const statusBar = document.createElement('div'); statusBar.className = 'r3-statusbar';
statusBar.append($('#r3-scene-stats'), versionLabel); $('.r3-app').append(statusBar);
const collisionControls = document.createElement('div'); collisionControls.className = 'r3-collision-controls';
collisionControls.innerHTML = '<label class="r3-check"><input id="r3-repel" type="checkbox" checked> 겹침 자동 밀림</label><button class="r3-btn small" data-action="fix-overlap">겹침 자동 수정</button>';
$('.r3-location-actions').prepend(collisionControls);
const autoRepel = () => $('#r3-repel').checked;
function fitViewport() {
  const top = Math.max(0, root.getBoundingClientRect().top);
  const height = Math.max(240, (window.visualViewport?.height || window.innerHeight) - top - 12);
  const value = `${Math.floor(height)}px`;
  if (root.style.getPropertyValue('--r3-available-height') !== value) root.style.setProperty('--r3-available-height', value);
}
fitViewport();
window.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('resize', fitViewport);
document.addEventListener('fullscreenchange', fitViewport);
const viewportObserver = new ResizeObserver(fitViewport);
viewportObserver.observe(root.parentElement);
document.fonts?.ready.then(fitViewport);
function notice(message = '', error = false) { const el = $('#r3-notice'); el.textContent = message; el.hidden = !message; el.className = error ? 'error' : ''; }
function remember() { undo.push({ layout: clone(layout), racks: data.racks }); if (undo.length > 30) undo.shift(); }
function changed(keepInspector = false) { dirty = JSON.stringify(layout) !== JSON.stringify(baseline); render(keepInspector); }
function canEdit() { return !!data?.can_edit && !busy; }
function setBusy(value) { busy = value; render(); }
function numberField(label, key, value, kind = 'placement', disabled = false, min = 0) {
  return `<label>${label}<input type="number" min="${min}" step="any" data-edit="${kind}" data-key="${key}" value="${esc(value)}" ${disabled || !canEdit() ? 'disabled' : ''}></label>`;
}
function uniqueBlockName(name) {
  const base = `${name} 복사본`, names = new Set(layout.blocks.map(b => b.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}
function snapCoordinate(value, axis) {
  const origin = layout.grid_origin || 'top-left';
  const farEdge = axis === 'x' ? origin.endsWith('right') : origin.startsWith('bottom');
  return snap(value, layout.grid, opts.snap, farEdge ? layout[axis === 'x' ? 'width' : 'depth'] : 0);
}
function topLeft(item) {
  const bounds = footprint(item);
  return { x: bounds[0], z: bounds[1] };
}
function snapItem(item, x, z) {
  const bounds = footprint({ ...item, x, z });
  return { x: x + snapCoordinate(bounds[0], 'x') - bounds[0], z: z + snapCoordinate(bounds[1], 'z') - bounds[1] };
}
function findBlockSpace(block, origin = null) {
  const valid = (x, z) => {
    ({ x: block.x, z: block.z } = snapItem(block, x, z));
    return !errors({ ...layout, blocks: [...layout.blocks, block] }, data.racks).length;
  };
  const step = Math.max(100, layout.grid);
  if (origin) {
    for (let radius = 1; radius <= 12; radius++) {
      for (let dz = -radius; dz <= radius; dz++) for (const dx of [-radius, radius]) if (valid(origin.x + dx * step, origin.z + dz * step)) return true;
      for (let dx = -radius + 1; dx < radius; dx++) for (const dz of [-radius, radius]) if (valid(origin.x + dx * step, origin.z + dz * step)) return true;
    }
  }
  const scan = Math.max(100, layout.grid, layout.width / 80, layout.depth / 80);
  const values = (size, half, reverse) => { const result = []; for (let value = half; value <= size - half; value += scan) result.push(value); return reverse ? result.reverse() : result; };
  const gridOrigin = layout.grid_origin || 'top-left';
  for (const z of values(layout.depth, block.depth / 2, gridOrigin.startsWith('bottom'))) {
    for (const x of values(layout.width, block.width / 2, gridOrigin.endsWith('right'))) if (valid(x, z)) return true;
  }
  return false;
}
function link(url, text) { const safe = safeURL(url); return safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${text} ↗</a>` : `<span class="r3-help">샘플 장비</span>`; }
function renderLocations() {
  const visible = locations.filter(l => !onlyRackLocations || l.has_racks);
  const currentVisible = visible.some(l => l.id === locationId);
  const placeholder = !currentVisible ? `<option value="" disabled selected>${visible.length ? 'Location 선택 (현재 화면 유지)' : '조건에 맞는 Location이 없습니다'}</option>` : '';
  $('#r3-location').innerHTML = placeholder + visible.map(l => `<option value="${l.id}">${esc(l.site)} / ${esc(l.name)}</option>`).join('');
  if (currentVisible) $('#r3-location').value = String(locationId);
  $('#r3-location').disabled = busy || !visible.length;
  $('#r3-only-rack-locations').disabled = busy;
}
function render(keepInspector = false, syncScene = true) {
  if (!data || !layout) return;
  const problems = errors(layout, data.racks);
  walkHeightControls.style.display = mode === 'walk' ? 'flex' : 'none';
  if (mode === 'walk' && scene?.camera) showWalkHeight(scene.camera.position.y);
  $('#r3-grid-size').value = layout.grid; $('#r3-grid-size').disabled = !canEdit();
  $('#r3-grid-origin').value = layout.grid_origin || 'top-left'; $('#r3-grid-origin').disabled = !canEdit();
  $('#r3-save-state').textContent = !data.can_edit ? '읽기 전용' : busy ? '처리 중…' : dirty ? '저장하지 않은 변경' : `저장됨 · v${layout.revision}`;
  $('#r3-save-state').className = dirty ? 'unsaved' : '';
  $('[data-action=save]').disabled = !canEdit() || !dirty || problems.length > 0;
  $('[data-action=cancel]').disabled = busy || !dirty;
  $('[data-action=undo]').disabled = !canEdit() || !undo.length;
  $('[data-action=add-block]').disabled = !canEdit();
  $('[data-action=fix-overlap]').disabled = !canEdit(); $('#r3-repel').disabled = !canEdit();
  renderLocations();
  $('[data-action=room]').disabled = !canEdit();
  $('#r3-room-summary').textContent = `${layout.name} · ${layout.width / 1000} × ${layout.depth / 1000} m · ${layout.height / 1000} m 높이`;
  $('#r3-rack-count').textContent = `${data.racks.length}`;
  const placed = new Set(layout.placements.map(p => p.rack_id));
  const query = filter.trim().toLowerCase(), labelFields = labelSettings.fields;
  const searchText = `${['랙', '서버명', 'IP', ...identifierFields(labelFields).map(f => f.label)].join(' · ')} 검색`;
  $('#r3-search').placeholder = searchText; $('#r3-search').setAttribute('aria-label', searchText);
  const statuses = new Map(data.racks.flatMap(r => r.devices.map(d => [d.status, d.status_label || d.status])));
  if (opts.statusFilter && !statuses.has(opts.statusFilter)) opts.statusFilter = '';
  $('#r3-status-filter').innerHTML = '<option value="">전체 상태</option>' + [...statuses].map(([s, label]) => `<option value="${esc(s)}" ${opts.statusFilter === s ? 'selected' : ''}>${esc(label)}</option>`).join('');
  const matches = data.racks.flatMap(r => r.devices.filter(d => deviceMatches(d, query, opts.statusFilter, labelFields)).map(d => ({ r, d })));
  $('#r3-search-results').innerHTML = query || opts.statusFilter ? `<p class="r3-help">장비 검색 ${matches.length}개 · 현재 Location</p>` + matches.map(({r,d}) => `<button class="r3-btn wide" data-action="find-device" data-rack-id="${r.id}" data-id="${d.id}">${esc(d.name)} · ${esc(r.name)} · ${esc(d.status_label || d.status)}${placed.has(r.id) ? '' : ' · 미배치'}${searchIdentifiers(d, query, labelFields).map(({kind, label, value, matched}) => `<small class="r3-result-identifier" data-identifier="${esc(kind)}">${matched ? '일치 ' : ''}${esc(label)}: ${matched ? `<mark>${esc(value)}</mark>` : esc(value)}</small>`).join('')}<small class="r3-result-ips">${searchIPs(d, query).matched ? '일치 IP' : 'IP'}: ${searchIPs(d, query).ips.map(ip => esc(ip)).join(' · ') || '조회 가능한 IP 없음'}</small></button>`).join('') : '';
  const filtered = data.racks.filter(r => (showPlaced || query || opts.statusFilter || !placed.has(r.id)) && (!opts.statusFilter || r.devices.some(d => d.status === opts.statusFilter)) && (!query || r.name.toLowerCase().includes(query) || r.devices.some(d => deviceMatches(d, query, opts.statusFilter, labelFields))));
  $('#r3-rack-list').innerHTML = filtered.length ? filtered.map(r => `<div class="r3-rack-card ${selected?.rackId === r.id ? 'selected' : ''}" draggable="${canEdit() && !placed.has(r.id)}" data-rack="${r.id}"><button class="r3-rack-select" data-action="select" data-id="${r.id}"><span class="r3-rack-icon">▥</span><span><strong>${esc(r.name)}</strong><small>${r.u_height}U · ${r.width} × ${r.depth} mm</small></span></button><div class="r3-rack-meta"><span>${r.devices.length} 장비 · ${rackUsage(r).used}/${r.u_height}U · 잔여 ${rackUsage(r).free}U</span><button data-action="${placed.has(r.id) ? 'select' : 'place'}" data-id="${r.id}" ${!placed.has(r.id) && !canEdit() ? 'disabled' : ''}>${placed.has(r.id) ? '배치됨 ↗' : '＋ 배치'}</button></div></div>`).join('') : '<div class="r3-empty">미배치 랙이 없습니다.<br>배치된 랙 포함을 켜서 확인하세요.</div>';
  $('#r3-block-list').innerHTML = layout.blocks.map(b => `<button class="r3-block-item" data-action="select-block" data-id="${esc(b.id)}">▧ ${esc(b.name)}</button>`).join('');
  $('#r3-scene-stats').textContent = `${layout.placements.length} / ${data.racks.length} 랙 배치 · ${data.racks.filter(r => placed.has(r.id)).reduce((n, r) => n + r.devices.length, 0)} 장비`;
  $('#r3-invalid').hidden = !problems.length; $('#r3-invalid').textContent = problems.length ? `저장 전 확인 · ${problems.slice(0, 3).join(' / ')}` : '';
  $('#r3-controls-help').textContent = mode === 'walk' ? 'WASD 이동 · Q/E 높이 · 드래그 시선 · Shift 빠르게 · Esc 종료' : mode === 'top' ? '랙 드래그 배치 · 우클릭 이동 · 휠 확대' : '드래그 회전 · 우클릭 이동 · 휠 확대';
  $('[data-action=fit]').textContent = mode === 'walk' ? '시작 위치' : '전체 보기';
  $('[data-action=fit]').title = mode === 'walk' ? '워킹 시작 위치로 이동' : '전체 보기';
  root.querySelectorAll('[data-action=view]').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
  if (!keepInspector) inspector();
  root.querySelectorAll('select').forEach(el => el.classList.add('no-ts'));
  if (syncScene) scene?.update(layout, data.racks, selected, { ...opts, labelFields, editable: canEdit() });
  studio?.refresh();
  operations?.refresh();
  inventoryTools?.refresh();
  syncLabels();
}
function inspector() {
  const panel = $('#r3-inspector');
  if (selected?.blockId) {
    const b = layout.blocks.find(b => b.id === selected.blockId);
    if (!b) { selected = null; return inspector(); }
    const position = topLeft(b);
    panel.innerHTML = `<div class="r3-section-title"><h2>${esc(objectTypes[b.type || 'pillar']?.name || '룸 오브젝트')}</h2><span class="r3-tag">BLOCK</span></div><label>이름<input data-edit="block" data-key="name" value="${esc(b.name)}" maxlength="100" ${!canEdit() ? 'disabled' : ''}></label><div class="r3-form-grid">${numberField('좌측 X (mm)', 'x', position.x, 'block')}${numberField('상단 Z (mm)', 'z', position.z, 'block')}${numberField('폭 (mm)', 'width', b.width, 'block', false, 100)}${numberField('깊이 (mm)', 'depth', b.depth, 'block', false, 100)}${numberField('높이 (mm)', 'height', b.height, 'block', false, 100)}</div><label>방향<select data-edit="block" data-key="rotation" ${!canEdit() ? 'disabled' : ''}>${[0, 90, 180, 270].map(n => `<option value="${n}" ${n === (b.rotation || 0) ? 'selected' : ''}>${n}°</option>`).join('')}</select></label><p class="r3-help">좌표는 오브젝트의 좌측 상단 기준입니다. 평면 모드에서 드래그하거나 좌표를 입력하세요.</p><button data-action="duplicate-block" class="r3-btn wide" ${!canEdit() ? 'disabled' : ''}>오브젝트 복사</button><button data-action="remove-block" class="r3-btn danger wide" ${!canEdit() ? 'disabled' : ''}>블록 제거</button>`; return;
  }
  const rack = data.racks.find(r => r.id === selected?.rackId);
  if (!rack) { panel.innerHTML = '<div class="r3-section-title"><h2>선택 정보</h2></div><div class="r3-inspector-empty"><span>◇</span><h3>공간을 구성해 보세요</h3><p>랙을 선택하면 위치와 치수를<br>조정하고 내부 장비를 확인할 수 있습니다.</p></div><div class="r3-tip"><strong>시작하기</strong><p>① 서버실 크기를 설정하세요.<br>② 평면 모드에서 랙을 배치하세요.<br>③ 3D로 앞뒤를 확인하고 저장하세요.</p></div>'; return; }
  const placement = layout.placements.find(p => p.rack_id === rack.id), dims = dimensions(rack, placement);
  const device = rack.devices.find(d => d.id === selected.deviceId);
  const unmanaged = rack.devices.filter(d => deviceBottom(rack, d) == null);
  const rackPosition = placement ? topLeft({ ...placement, ...dims }) : null;
  panel.innerHTML = `<div class="r3-section-title"><h2>${esc(rack.name)}</h2><span class="r3-tag">${rack.u_height}U</span></div>${link(rack.url, 'NetBox 랙 상세')}<div class="r3-view-buttons"><button data-action="front" ${!placement ? 'disabled' : ''}>전면 보기</button><button data-action="rear" ${!placement ? 'disabled' : ''}>후면 보기</button></div>
    ${placement ? `<div class="r3-subtitle">배치 좌표 · 좌측 상단 기준 <label class="r3-check"><input type="checkbox" data-edit="placement" data-key="locked" ${placement.locked ? 'checked' : ''} ${!canEdit() ? 'disabled' : ''}> 잠금</label></div><div class="r3-form-grid">${numberField('좌측 X (mm)', 'x', rackPosition.x, 'placement', placement.locked)}${numberField('상단 Z (mm)', 'z', rackPosition.z, 'placement', placement.locked)}</div><label>방향<select data-edit="placement" data-key="rotation" ${placement.locked || !canEdit() ? 'disabled' : ''}>${[0, 90, 180, 270].map(n => `<option value="${n}" ${n === placement.rotation ? 'selected' : ''}>${n}°</option>`).join('')}</select></label><details><summary>랙 표시 치수 보정</summary><p class="r3-help">원본 랙 치수는 변경되지 않습니다.${rack.estimated.length ? ' 일부 치수는 추정값입니다.' : ''}</p><div class="r3-form-grid">${numberField('폭 (mm)', 'width', dims.width, 'dimensions', placement.locked, 100)}${numberField('깊이 (mm)', 'depth', dims.depth, 'dimensions', placement.locked, 100)}${numberField('높이 (mm)', 'height', dims.height, 'dimensions', placement.locked, 100)}</div></details><button data-action="unplace" class="r3-btn danger wide" ${placement.locked || !canEdit() ? 'disabled' : ''}>배치 해제</button>` : `<p class="r3-help">아직 배치되지 않은 랙입니다.</p><button data-action="place" data-id="${rack.id}" class="r3-btn primary wide" ${!canEdit() ? 'disabled' : ''}>서버실에 배치</button>`}
    <div class="r3-subtitle">장비 <span>${rack.devices.length}</span></div>${rack.desc_units ? '<p class="r3-help">U 번호: 위에서 아래로 증가</p>' : ''}${unmanaged.length ? `<p class="r3-warning">위치 없음·0U·범위 초과 ${unmanaged.length}개: 목록에서만 표시</p>` : ''}<div class="r3-devices">${rack.devices.filter(d => !opts.statusFilter || d.status === opts.statusFilter).map(d => `<button data-action="device" data-id="${d.id}" class="r3-device ${device?.id === d.id ? 'active' : ''}"><i style="background:${esc(layout.appearances[String(d.id)]?.color || d.color)}"></i><span>${esc(d.name)}<small>${esc(d.model)}</small></span><b>${d.position == null ? '—' : 'U' + d.position}</b></button>`).join('') || '<p class="r3-help">장비가 없습니다.</p>'}</div>${device ? deviceInspector(device) : '<p class="r3-help">장비를 선택하면 이미지와 색상을 설정할 수 있습니다.</p>'}`;
}
function deviceInspector(d) {
  const style = layout.appearances[String(d.id)] || {};
  const containingRack = data.racks.find(r=>r.id===selected?.rackId);
  const previews = ['front', 'rear'].map(face => {
    const image = d.images.find(i => i.id === style[`${face}_image_id`])?.url || d[`${face}_image`];
    // Demo images are authored local SVG data, NetBox images must be HTTP(S).
    const url = api.demo ? image : safeURL(image);
    return `<div class="r3-face-preview"><span>${face === 'front' ? '전면' : '후면'}</span>${url ? `<img src="${esc(url)}" alt="${esc(d.name)} ${face === 'front' ? '전면' : '후면'} 이미지">` : `<div style="background:${esc(style.color || d.color)}">설정 색상</div>`}</div>`;
  }).join('');
  return `${deviceDetailsHTML({...d,location:containingRack?.location || locations.find(l=>l.id===locationId)?.name},containingRack?.name,labelSettings.fields)}<div class="r3-device-detail"><div class="r3-subtitle">${esc(d.name)}</div><p class="r3-help">${d.u_height}U · ${d.face === 'rear' ? '후면 장착' : '전면 장착'} · ${esc(d.status)}</p>${link(d.url, 'NetBox 장비 상세')}<div class="r3-previews">${previews}</div><label>이미지가 없는 면의 색상<input type="color" data-edit="appearance" data-key="color" value="${esc(style.color || d.color)}" ${!canEdit() ? 'disabled' : ''}></label>${numberField('표시 깊이 (mm, 빈 값은 추정)', 'depth', style.depth ?? '', 'appearance', false, 20)}${['front', 'rear'].map(face => `<label>${face === 'front' ? '전면' : '후면'} 이미지<select data-edit="appearance" data-key="${face}_image_id" ${!canEdit() ? 'disabled' : ''}><option value="">Device Type 이미지 사용</option>${d.images.map(i => `<option value="${i.id}" ${style[`${face}_image_id`] === i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>`).join('')}<button data-action="reset-appearance" class="r3-btn small" ${!canEdit() ? 'disabled' : ''}>장비 표시 설정 초기화</button></div>`;
}
async function navigateInventory(target) {
  if(busy)throw Error('현재 요청이 끝난 뒤 다시 이동하세요.');
  if(!locations.some(l=>l.id===target.location))throw Error('대상 Location을 사용할 수 없습니다.');
  const ticket=++navigationGeneration;
  if(target.location!==locationId) {
    if(dirty&&!window.confirm('저장하지 않은 변경을 버리고 Location을 전환할까요?'))return false;
    if(!await load(target.location))return false;
  }
  if(ticket!==navigationGeneration||locationId!==target.location)return false;
  const rack=data.racks.find(r=>r.id===target.rack),device=rack?.devices.find(d=>d.id===target.device);
  if(target.rack&&!rack||target.device&&!device)throw Error('대상을 사용할 수 없습니다. 삭제·이동 또는 조회 권한을 확인하세요.');
  selected=target.rack?{rackId:target.rack,deviceId:target.device}:null;
  render();
  if(!rack)return true;
  if(!layout.placements.some(p=>p.rack_id===rack.id)){notice('미배치 랙입니다. 장비 상세를 표시합니다. 3D 배치는 변경하지 않았습니다.');return true;}
  mode='3d';scene.view(device?.face==='rear'?'rear':'front',selected);render();
  if(device&&deviceBottom(rack,device)==null){notice('위치 없음·0U·범위 초과 장비입니다. 장비 상세에서 확인하세요.');return true;}
  scene.highlight(selected);notice(opts.statusFilter&&device&&device.status!==opts.statusFilter?'선택 장비를 상태 필터와 관계없이 강조합니다.':'선택한 대상의 위치를 강조합니다.');return true;
}
async function load(id) {
  const generation = ++loadGeneration;
  busy = true; $('#r3-location').disabled = true; notice('서버실 정보를 불러오고 있습니다.');
  try {
    const [next, labelConfig] = await Promise.all([api.load(id), api.labelSettings()]);
    if (generation !== loadGeneration) return;
    labelSettings.reset(labelConfig);
    data = next; layout = clone(next.layout); baseline = clone(layout); baselineRacks = data.racks; locationId = id;
    selected = layout.placements[0] ? { rackId: layout.placements[0].rack_id } : null; undo = []; dirty = false;
    $('#r3-location').value = String(id); notice(data.warning);
    busy = false; render(); scene?.view(mode, selected); return true;
  } catch (error) { if (generation !== loadGeneration) return false; busy = false; $('#r3-location').disabled = false; notice(error.message, true); if (locationId) $('#r3-location').value = String(locationId); render(); return false; }
}
function place(id, x = layout.width / 2, z = layout.depth / 2, renderAfter = true) {
  if (!canEdit() || !data.racks.some(r => r.id === id) || layout.placements.some(p => p.rack_id === id)) return;
  const next = clone(layout); next.placements.push({ rack_id: id, x: snapCoordinate(x, 'x'), z: snapCoordinate(z, 'z'), rotation: 0, locked: false, dimensions: {} });
  try { const resolved = autoRepel() ? resolveMotion(layout, next, data.racks, [`rack:${id}`]) : next; remember(); layout = resolved; }
  catch (error) { notice(error.message, true); return; }
  selected = { rackId: id }; if (renderAfter) changed(); notice('랙을 배치했습니다. 평면 모드에서 위치를 조정한 뒤 저장하세요.');
}
root.addEventListener('dragstart', e => { const card = e.target.closest('[data-rack]'); if (card) { e.dataTransfer.setData('text/plain', card.dataset.rack); e.dataTransfer.effectAllowed = 'copy'; } });
root.addEventListener('click', async e => {
  const button = e.target.closest('[data-action]'); if (!button || button.disabled || !layout) return;
  const action = button.dataset.action, id = Number(button.dataset.id);
  if (action === 'find-device' || scene.drag) return;
  try {
    if (action === 'fix-overlap' && canEdit()) {
      const next = repairOverlaps(layout, data.racks);
      if (JSON.stringify(next) === JSON.stringify(layout)) notice('수정할 겹침이 없습니다.');
      else { remember(); layout = next; notice('겹침을 자동 수정했습니다. 확인 후 배치 저장을 누르세요.'); }
    }
    else if (action === 'select') { selected = { rackId: id }; }
    else if (action === 'select-block') { selected = { blockId: button.dataset.id }; }
    else if (action === 'device') { selected.deviceId = id; }
    else if (action === 'place') place(id, undefined, undefined, false);
    else if (action === 'view') { mode = button.dataset.view; scene.view(mode, selected); mode = scene.mode; }
    else if (action === 'fit') scene.view(mode, selected);
    else if (action === 'front' || action === 'rear') { mode = '3d'; scene.view(action, selected); }
    else if (action === 'save' && canEdit() && !errors(layout, data.racks).length) {
      setBusy(true); const result = await api.save(locationId, layout); data = result; layout = clone(result.layout); baseline = clone(layout); baselineRacks = data.racks; dirty = false; undo = []; notice('배치를 저장했습니다.');
    } else if (action === 'cancel') { layout = clone(baseline); data.racks = baselineRacks; dirty = false; undo = []; notice('저장 전 변경을 취소했습니다.'); }
    else if (action === 'reload') { if (!dirty || window.confirm('저장하지 않은 변경을 버리고 다시 불러올까요?')) await load(locationId); }
    else if (action === 'undo' && canEdit() && undo.length) { const previous = undo.pop(); layout = previous.layout; data.racks = previous.racks; dirty = JSON.stringify(layout) !== JSON.stringify(baseline); }
    else if (action === 'room') { const form = $('#r3-room-form'); for (const key of ['name', 'width', 'depth', 'height', 'grid']) form.elements[key].value = layout[key]; form.elements.include_descendants.checked = layout.include_descendants; $('#r3-room-dialog').showModal(); }
    else if (action === 'close-room') $('#r3-room-dialog').close();
    else if (action === 'unplace' && canEdit()) { const placement = layout.placements.find(p => p.rack_id === selected.rackId); if (!placement.locked) { remember(); layout.placements = layout.placements.filter(p => p.rack_id !== selected.rackId); } }
    else if (action === 'add-block' && canEdit()) { const type = $('#r3-object-type').value, preset = objectTypes[type];
      if (!preset) return;
      const id = crypto.randomUUID(), block = { id, type, name: preset.name, rotation: 0, width: Math.min(preset.width, layout.width), depth: Math.min(preset.depth, layout.depth), height: Math.min(preset.height, layout.height), x: layout.width / 2, z: layout.depth / 2 };
      const found = findBlockSpace(block);
      if (!found && autoRepel()) { notice('빈 공간이 부족하여 오브젝트를 추가하지 않았습니다.', true); return; }
      if (!found) { block.x = layout.width / 2; block.z = layout.depth / 2; notice('빈 공간이 부족합니다. 좌표와 크기를 조정한 뒤 저장하세요.', true); }
      remember(); layout.blocks.push(block); selected = { blockId: id }; }
    else if (action === 'duplicate-block' && canEdit()) {
      const source = layout.blocks.find(b => b.id === selected.blockId); if (!source) return;
      const copy = { ...clone(source), id: crypto.randomUUID(), name: uniqueBlockName(source.name) };
      const found = findBlockSpace(copy, source);
      if (!found && autoRepel()) { notice('복사할 빈 공간이 부족하여 배치를 유지했습니다.', true); return; }
      if (!found) { copy.x = source.x; copy.z = source.z; notice('복사할 빈 공간이 부족합니다. 복사본의 좌표를 조정한 뒤 저장하세요.', true); }
      remember(); layout.blocks.push(copy); selected = { blockId: copy.id };
    }
    else if (action === 'remove-block' && canEdit()) { remember(); layout.blocks = layout.blocks.filter(b => b.id !== selected.blockId); selected = null; }
    else if (action === 'reset-appearance' && canEdit()) { remember(); delete layout.appearances[String(selected.deviceId)]; }
  } catch (error) { notice(error.message, true); }
  finally { busy = false; if (layout) { dirty = JSON.stringify(layout) !== JSON.stringify(baseline); render(false, !['view', 'fit', 'front', 'rear', 'room', 'close-room'].includes(action)); if (['select', 'device'].includes(action) && selected && layout.placements.some(p => p.rack_id === selected.rackId)) { if (filter.trim()) { mode = '3d'; scene.view('front', selected); render(false, false); } scene.highlight(selected); } } }
});
root.addEventListener('click', e => {
  const button = e.target.closest('[data-action=find-device]'); if (!button || !layout) return;
  selected = { rackId: Number(button.dataset.rackId), deviceId: Number(button.dataset.id) };
  if (layout.placements.some(p => p.rack_id === selected.rackId)) { mode = '3d'; scene.view('front', selected); render(); scene.highlight(selected); }
  else { render(); notice('미배치 랙의 장비입니다. 랙을 배치하면 3D 위치로 이동할 수 있습니다.'); }
});
root.addEventListener('input', e => { if (e.target.id === 'r3-search') { filter = e.target.value; scene.clearFocus(); render(false, false); } });
root.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'r3-grid-size') {
    const value = Number(el.value);
    if (!canEdit()) { render(); return; }
    if (!el.validity.valid || !Number.isInteger(value) || value < 100 || value > 5000) { notice('격자 한 칸은 100~5000 mm 정수로 입력하세요.', true); render(); return; }
    if (value !== layout.grid) { remember(); layout.grid = value; changed(); notice('격자 크기를 적용했습니다. 배치 저장을 누르면 유지됩니다.'); }
    return;
  }
  if (el.id === 'r3-grid-origin') {
    if (!canEdit() || !['top-left', 'bottom-left', 'top-right', 'bottom-right'].includes(el.value)) { render(); return; }
    if (el.value !== (layout.grid_origin || 'top-left')) { remember(); layout.grid_origin = el.value; changed(); notice('격자 시작 위치를 적용했습니다. 기존 배치 좌표는 유지됩니다.'); }
    return;
  }
  if (el.id === 'r3-status-filter') { opts.statusFilter = el.value; render(); return; }
  if (el.id === 'r3-only-rack-locations') { onlyRackLocations = el.checked; renderLocations(); return; }
  if (el.id === 'r3-location') { if (!dirty || window.confirm('저장하지 않은 변경을 버리고 Location을 전환할까요?')) await load(Number(el.value)); else el.value = String(locationId); return; }
  if (el.id === 'r3-show-placed') { showPlaced = el.checked; render(); return; }
  for (const key of Object.keys(opts)) if (el.id === `r3-${key}`) { opts[key] = el.checked; render(); return; }
  if (!el.dataset.edit || !canEdit()) return;
  const key = el.dataset.key, kind = el.dataset.edit;
  let value = el.type === 'checkbox' ? el.checked : el.type === 'number' || el.tagName === 'SELECT' ? el.value === '' ? null : Number(el.value) : el.value;
  if (el.type === 'number' && ((el.value === '' && kind !== 'appearance') || (el.value !== '' && (!el.validity.valid || !Number.isFinite(value))))) { notice('치수와 좌표 범위를 확인하세요.', true); render(); return; }
  remember();
  if (kind === 'block') {
    const b = layout.blocks.find(b => b.id === selected.blockId), before = topLeft(b);
    if (key === 'x' || key === 'z') b[key] += value - before[key];
    else { b[key] = value; if (['width', 'depth', 'rotation'].includes(key)) { const after = topLeft(b); b.x += before.x - after.x; b.z += before.z - after.z; } }
  }
  else if (kind === 'appearance') { const a = layout.appearances[String(selected.deviceId)] ||= {}; if (value == null) delete a[key]; else a[key] = value; }
  else {
    const p = layout.placements.find(p => p.rack_id === selected.rackId); if (p.locked && key !== 'locked') return;
    const rack = data.racks.find(r => r.id === selected.rackId), before = topLeft({ ...p, ...dimensions(rack, p) });
    if (kind === 'dimensions') p.dimensions[key] = value;
    else if (key === 'x' || key === 'z') p[key] += value - before[key];
    else p[key] = value;
    if (kind === 'dimensions' && ['width', 'depth'].includes(key) || kind === 'placement' && key === 'rotation') { const after = topLeft({ ...p, ...dimensions(rack, p) }); p.x += before.x - after.x; p.z += before.z - after.z; }
  }
  let corrected = false;
  if (autoRepel() && kind !== 'appearance' && ['x', 'z', 'width', 'depth', 'rotation'].includes(key)) {
    const previous = undo.at(-1).layout;
    try {
      const next = resolveMotion(previous, layout, data.racks, [kind === 'block' ? `block:${selected.blockId}` : `rack:${selected.rackId}`]);
      corrected = JSON.stringify(next) !== JSON.stringify(layout); layout = next;
      if (corrected) notice('겹침을 피하도록 반대쪽 빈 공간으로 밀었습니다.');
    } catch (error) { layout = previous; undo.pop(); notice(error.message, true); corrected = true; }
  }
  if (kind === 'appearance' && key === 'color') root.querySelectorAll('.r3-face-preview > div').forEach(preview => { preview.style.background = value; });
  // Keep the focused form nodes alive while a blur/change moves into the next field.
  changed(!corrected && (el.type === 'number' || el.type === 'color' || kind === 'block' && key === 'name'));
});
$('#r3-room-form').addEventListener('submit', async e => {
  e.preventDefault(); if (!canEdit()) return;
  const form = e.target, next = clone(layout);
  next.name = form.elements.name.value.trim(); if (!next.name) return;
  for (const key of ['width', 'depth', 'height', 'grid']) next[key] = Number(form.elements[key].value);
  next.include_descendants = form.elements.include_descendants.checked;
  try {
    let nextRacks = data.racks;
    if (next.include_descendants !== layout.include_descendants) {
      const updated = await api.load(locationId, next.include_descendants);
      const visible = new Set(updated.racks.map(r => r.id));
      if (next.placements.some(p => !visible.has(p.rack_id))) throw new Error('하위 Location의 배치된 랙을 먼저 배치 해제하세요.');
      const deviceIds = new Set(updated.racks.flatMap(r => r.devices.map(d => String(d.id))));
      if (Object.keys(next.appearances).some(id => !deviceIds.has(id))) throw new Error('하위 Location 장비의 표시 설정을 먼저 초기화하세요.');
      nextRacks = updated.racks;
    }
    remember(); data.racks = nextRacks; layout = next; $('#r3-room-dialog').close(); changed(); scene.view(mode, selected);
  } catch (error) { notice(error.message, true); $('#r3-room-dialog').close(); }
});
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
async function start() {
  try {
    scene = new RoomScene($('#r3-canvas'), {
      exitWalk: () => { mode = '3d'; scene.view(mode, selected); render(); },
      walkError: () => notice('걸어 다닐 빈 공간이 없습니다. 서버실 배치를 확인하세요.', true),
      walkHeight: height => showWalkHeight(height),
      multiSelect: hit => studio?.toggle(hit),
      selectBlock: blockId => { selected = { blockId }; render(); },
      dragStart: hit => { inventoryTools?.clearCandidate(); selected = hit.blockId ? { blockId: hit.blockId } : { rackId: hit.rackId }; render(); $('[data-action=save]').disabled = true; },
      dragBlock: (id, x, z) => {
        if (!canEdit()) return;
        if (autoRepel()) { moveRepelled(`block:${id}`, x, z); return; }
        if (moveGroup(`block:${id}`, x, z)) return;
        const b = layout.blocks.find(b => b.id === id); if (!b) return;
        dragBefore ||= { layout: clone(layout), racks: data.racks };
        ({ x: b.x, z: b.z } = snapItem(b, x, z)); selected = { blockId: id }; dirty = true; scene.movePlacement('block', id, b);
      },
      select: (rackId, deviceId) => { selected = { rackId, deviceId }; render(); }, drop: place,
      drag: (id, x, z) => {
        if (!canEdit()) return;
        if (autoRepel()) { moveRepelled(`rack:${id}`, x, z); return; }
        if (moveGroup(`rack:${id}`, x, z)) return;
        const p = layout.placements.find(p => p.rack_id === id); if (p.locked) return;
        dragBefore ||= { layout: clone(layout), racks: data.racks }; ({ x: p.x, z: p.z } = snapItem({ ...p, ...dimensions(data.racks.find(r => r.id === id), p) }, x, z)); selected = { rackId: id }; dirty = true; scene.movePlacement('rack', id, p);
      },
      dragEnd: () => { if (dragBefore) { if (JSON.stringify(layout) !== JSON.stringify(dragBefore.layout)) { undo.push(dragBefore); if (undo.length > 30) undo.shift(); } dragBefore = null; } changed(); },
      dragCancel: () => { if (dragBefore) { layout = dragBefore.layout; dragBefore = null; } changed(); },
      imageError: () => notice('일부 이미지를 불러오지 못해 해당 면을 장비 색상으로 표시합니다.', true),
    });
    studio = createStudio(root, () => ({
      layout, racks: data?.racks || [], locationId, editable: canEdit(),
      mark: keys => scene.markMany(keys),
      apply: next => { if (!canEdit()) throw new Error('읽기 전용입니다.'); if (JSON.stringify(next) !== JSON.stringify(layout)) { remember(); layout = next; changed(); } },
      move: (keys, x, z) => autoRepel() ? repelOffsets(keys, x, z) : editMany(layout, data.racks, keys, 'move', { x, z }),
      history: () => api.history(locationId),
      restore: async saved => {
        if (!canEdit()) throw new Error('읽기 전용입니다.');
        const requested = locationId, revision = layout.revision, before = JSON.stringify(layout);
        const current = await api.load(requested, saved.include_descendants);
        if (requested !== locationId || before !== JSON.stringify(layout)) throw new Error('화면이 변경됐습니다. 이력을 다시 불러오세요.');
        if (!current.can_edit) throw new Error('현재 배치를 편집할 권한이 없습니다.');
        const next = { ...clone(saved), revision }, issues = errors(next, current.racks);
        if (issues.length) throw new Error(issues.join(' / '));
        remember(); layout = next; data.racks = current.racks; selected = null; changed(); scene.view(mode, selected); return true;
      },
    }));
    operations = createOperations(root, () => ({
      layout, baseline, racks: data?.racks || [], locationId, selected, scene,
      editable: canEdit(), complete: data?.can_edit === true, busy, canCleanup: !!data?.can_cleanup, demo: api.demo,
      url: locations.find(l => l.id === locationId)?.url,
      setBusy, view: next => { mode = next; scene.view(mode, selected); render(); },
      highlight: id => { selected = {rackId:id}; mode = '3d'; render(); scene.view('front',selected); },
      apply: next => { if (!canEdit()) throw new Error('읽기 전용입니다.'); remember(); layout = next; changed(); },
      revision: revision => { layout.revision = revision; baseline.revision = revision; undo.forEach(entry => { entry.layout.revision = revision; }); changed(); },
      replace: result => { data = result; layout = clone(result.layout); baseline = clone(layout); baselineRacks = result.racks; selected = null; undo = []; dirty = false; render(); },
      restore: async saved => {
        if (!canEdit()) throw new Error('읽기 전용입니다.');
        const requested = locationId, revision = layout.revision, before = JSON.stringify(layout);
        const current = await api.load(requested, saved.include_descendants);
        if (requested !== locationId || before !== JSON.stringify(layout)) throw new Error('화면이 변경되었습니다. 다시 불러오세요.');
        if (!current.can_edit) throw new Error('현재 배치를 편집할 권한이 없습니다.');
        const next = { ...clone(saved), revision }, issues = errors(next, current.racks);
        if (issues.length) throw new Error(issues.join(' / '));
        remember(); layout = next; data.racks = current.racks; selected = null; changed(); scene.view(mode, selected);
      },
    }));
    inventoryTools = createInventoryTools(root,api,()=>({
      layout,racks:data?.racks||[],locationId,selected,scene,busy,demo:api.demo,
      labelFields:labelSettings.fields,url:locations.find(l=>l.id===locationId)?.url,notice,navigate:navigateInventory,
      focusRack:(id,face)=>{selected={rackId:id};mode='3d';render();scene.view(face==='rear'?'rear':'front',selected);scene.highlight(selected);},
    }));
    // Search, reports and shared devices need the fields even when no Location can be opened.
    const [visibleLocations, labelConfig] = await Promise.all([api.list(), api.labelSettings()]);
    locations = visibleLocations; labelSettings.reset(labelConfig); renderLocations();
    if (!locations.length) { notice('조회할 수 있는 Location이 없습니다. NetBox의 Location과 권한을 확인하세요.', true); await inventoryTools.resolveLink(); return; }
    const requested = Number(root.dataset.initialLocation || new URLSearchParams(window.location.search).get('location'));
    await load(locations.some(l => l.id === requested) ? requested : (locations.find(l => l.configured)?.id || locations[0].id));
    if(new URLSearchParams(window.location.search).has('location')&&!locations.some(l=>l.id===Number(new URLSearchParams(window.location.search).get('location'))))notice('공유 대상 Location을 사용할 수 없습니다.',true);
    await inventoryTools.resolveLink();
  } catch (error) { notice(`뷰어를 시작할 수 없습니다: ${error.message}`, true); }
}
function repelOffsets(keys, x, z) {
  if (![x, z].every(Number.isFinite)) throw new Error('이동 거리를 숫자로 입력하세요.');
  const proposed = clone(layout);
  for (const p of proposed.placements) if (keys.includes(`rack:${p.rack_id}`)) { p.x += x; p.z += z; }
  for (const b of proposed.blocks) if (keys.includes(`block:${b.id}`)) { b.x += x; b.z += z; }
  return resolveMotion(layout, proposed, data.racks, keys);
}
function moveRepelled(key, x, z) {
  const keys = studio?.keys.has(key) ? [...studio.keys] : [key];
  const [kind, id] = key.split(':'), current = kind === 'rack' ? layout.placements.find(p => String(p.rack_id) === id) : layout.blocks.find(b => b.id === id);
  if (!current) return;
  const shape = kind === 'rack' ? { ...current, ...dimensions(data.racks.find(r => r.id === current.rack_id), current) } : current;
  const target = snapItem(shape, x, z);
  try {
    const next = repelOffsets(keys, target.x - current.x, target.z - current.z);
    if (JSON.stringify(next) === JSON.stringify(layout)) return;
    dragBefore ||= { layout: clone(layout), racks: data.racks }; layout = next; dirty = true;
    for (const p of layout.placements) scene.movePlacement('rack', p.rack_id, p);
    for (const b of layout.blocks) scene.movePlacement('block', b.id, b);
  } catch (error) { notice(error.message, true); }
}
function moveGroup(key, x, z) {
  if (!studio || studio.keys.size < 2 || !studio.keys.has(key)) return false;
  const [kind, id] = key.split(':'), current = kind === 'rack' ? layout.placements.find(p => String(p.rack_id) === id) : layout.blocks.find(b => b.id === id);
  const shape = kind === 'rack' ? { ...current, ...dimensions(data.racks.find(r => r.id === current.rack_id), current) } : current;
  const target = snapItem(shape, x, z);
  try {
    const next = editMany(layout, data.racks, [...studio.keys], 'move', { x: target.x - current.x, z: target.z - current.z });
    dragBefore ||= { layout: clone(layout), racks: data.racks }; layout = next; dirty = true;
    for (const p of layout.placements) scene.movePlacement('rack', p.rack_id, p);
    for (const b of layout.blocks) scene.movePlacement('block', b.id, b);
  } catch (error) { notice(error.message, true); }
  return true;
}
start();
