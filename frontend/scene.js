import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { dimensions, footprint } from './geometry.js';

import { buildRack, buildRoom } from './scene-builders.js';
import { ResourcePool } from './resource-pool.js';
import { objectTypes } from './objects.js';

const m = n => n / 1000;
export function hoverIPs(meta) {
  const ips = meta?.deviceInfo?.primary_ips || [];
  return ips.length === 1 ? ips : ips.length > 1 && meta.interfaceId ? (meta.interfaceIPs || []).filter(ip => ips.includes(ip)) : [];
}
export class RoomScene {
  constructor(host, handlers) {
    this.listeners = [];
    this.host = host; this.handlers = handlers; this.textures = new Map(); this.mode = '3d';
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#e8edf0');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor('#e8edf0');
    this.renderer.domElement.setAttribute('aria-label', '서버실 3D 배치 화면');
    this.renderer.domElement.tabIndex = 0;
    host.appendChild(this.renderer.domElement);
    this.tooltip = document.createElement('div'); this.tooltip.className = 'r3-device-tooltip'; this.tooltip.hidden = true; this.tooltip.setAttribute('role', 'tooltip'); host.appendChild(this.tooltip);
    this.on(this.renderer.domElement, 'pointerleave', () => { this.tooltip.hidden = true; });
    this.labels = new CSS2DRenderer(); Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' }); host.appendChild(this.labels.domElement);
    this.camera = new THREE.PerspectiveCamera(42, 1, .01, 300);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.maxPolarAngle = Math.PI / 2 - .02; this.controls.minDistance = .6; this.controls.maxDistance = 100;
    this.on(this.controls, 'change', () => this.draw());
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x657582, 2.5));
    const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(5, 12, 7); this.scene.add(sun);
    this.content = new THREE.Group(); this.scene.add(this.content);
    this.ray = new THREE.Raycaster(); this.floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.on(this.renderer.domElement, 'pointerdown', e => this.down(e), { capture: true });
    this.on(this.renderer.domElement, 'pointermove', e => this.move(e));
    this.on(this.renderer.domElement, 'pointerup', e => this.up(e));
    this.on(this.renderer.domElement, 'pointercancel', () => this.cancelDrag());
    this.on(this.renderer.domElement, 'dragover', e => e.preventDefault());
    this.on(this.renderer.domElement, 'drop', e => { e.preventDefault(); if (this.mode === 'walk') return; const p = this.floorPoint(e); if (p) handlers.drop(Number(e.dataTransfer.getData('text/plain')), p.x * 1000, p.z * 1000); });
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host);
    this.keys = new Set();
    const canvas = this.renderer.domElement;
    this.on(canvas, 'keydown', e => {
      if (e.code === 'Escape' && this.drag) { this.cancelDrag(); return; }
      if (this.mode !== 'walk') return;
      if (e.code === 'Escape') { this.handlers.exitWalk(); return; }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { e.preventDefault(); this.keys.add(e.code); }
    });
    this.on(canvas, 'keyup', e => this.keys.delete(e.code));
    const stop = () => { this.cancelDrag(); this.keys.clear(); this.walkPointer = null; this.pointerStart = null; };
    this.on(canvas, 'blur', stop); this.on(window, 'blur', stop);
    this.on(document, 'visibilitychange', stop);
    this.on(canvas, 'lostpointercapture', () => this.cancelDrag());
    this.resize();
  }
  on(target, event, fn, options) {
    target.addEventListener(event, fn, options); this.listeners.push(() => target.removeEventListener(event, fn, options));
  }
  dispose() {
    if (this.disposed) return;
    this.cancelDrag(); this.disposed = true;
    for (const key of ['drawRAF', 'dragRAF', 'walkRAF', 'focusRAF']) if (this[key]) cancelAnimationFrame(this[key]);
    for (const remove of this.listeners || []) remove();
    this.observer?.disconnect(); this.controls?.dispose();
    this.clear(); this.pool.clear(); this.renderer?.dispose();
    this.renderer?.domElement.remove(); this.labels?.domElement.remove(); this.tooltip?.remove();
  }
  cancelDrag() {
    if (this.dragRAF) cancelAnimationFrame(this.dragRAF);
    this.dragRAF = null; this.pendingDrag = null;
    const dragging = this.drag; this.drag = null;
    this.walkPointer = null; this.pointerStart = null;
    this.controls.enabled = this.mode !== 'walk';
    if (dragging) this.handlers.dragCancel?.();
  }
  flushDrag() {
    if (this.dragRAF) cancelAnimationFrame(this.dragRAF);
    this.dragRAF = null;
    const e = this.pendingDrag; this.pendingDrag = null;
    if (!e || !this.drag) return;
    const p = this.floorPoint(e);
    if (p) {
      const fn = this.drag.blockId ? this.handlers.dragBlock : this.handlers.drag;
      fn(this.drag.blockId || this.drag.id, p.x * 1000 + this.drag.dx, p.z * 1000 + this.drag.dz);
    }
  }
  walkFree(x, z) {
    const radius = .2, l = this.layout;
    if (x < radius || z < radius || x > m(l.width) - radius || z > m(l.depth) - radius) return false;
    return !this.walkObstacles.some(b => x > m(b[0]) - radius && x < m(b[2]) + radius && z > m(b[1]) - radius && z < m(b[3]) + radius);
  }
  walkStart() {
    const w = m(this.layout.width), d = m(this.layout.depth);
    // Prefer the near aisle, then search all floor space with a bounded grid.
    for (let z = d - .25; z >= .2; z -= Math.max(.2, d / 150)) {
      for (let x = .25; x <= w - .2; x += Math.max(.2, w / 150)) {
        if (this.walkFree(x, z)) return new THREE.Vector3(x, Math.min(1.65, m(this.layout.height) - .1), z);
      }
    }
    return null;
  }
  walkHeightLimits() {
    const max = Math.max(.1, m(this.layout.height) - .1);
    return { min: Math.min(.2, max), max };
  }
  setWalkHeight(height) {
    if (!this.layout || !Number.isFinite(height)) return;
    const { min, max } = this.walkHeightLimits();
    this.camera.position.y = THREE.MathUtils.clamp(height, min, max);
    this.handlers?.walkHeight?.(this.camera.position.y);
  }
  changeWalkHeight(delta) {
    if (this.mode !== 'walk' || !Number.isFinite(delta)) return;
    const before = this.camera.position.y;
    this.setWalkHeight(before + delta);
    if (before !== this.camera.position.y) this.draw();
  }
  walkFrame(time) {
    if (this.mode !== 'walk') return;
    const dt = Math.min((time - (this.walkTime ?? time)) / 1000, .05); this.walkTime = time;
    const held = (...codes) => codes.some(c => this.keys.has(c));
    const forward = Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown'));
    const right = Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft'));
    const vertical = Number(held('KeyE', 'PageUp')) - Number(held('KeyQ', 'PageDown'));
    if (vertical) this.changeWalkHeight(vertical * (held('ShiftLeft', 'ShiftRight') ? 2.8 : 1.4) * dt);
    if (forward || right) {
      const length = Math.hypot(forward, right), speed = held('ShiftLeft', 'ShiftRight') ? 2.8 : 1.4;
      const dx = (right * Math.cos(this.yaw) - forward * Math.sin(this.yaw)) / length * speed * dt;
      const dz = (-forward * Math.cos(this.yaw) - right * Math.sin(this.yaw)) / length * speed * dt;
      const p = this.camera.position;
      if (this.walkFree(p.x + dx, p.z)) p.x += dx;
      if (this.walkFree(p.x, p.z + dz)) p.z += dz;
      this.draw();
    }
    this.walkRAF = requestAnimationFrame(t => this.walkFrame(t));
  }
  resize() {
    const { width, height } = this.host.getBoundingClientRect(); if (!width || !height) return;
    this.renderer.setSize(width, height); this.labels.setSize(width, height);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); this.draw();
  }
  draw() {
    if (this.disposed || this.drawRAF) return;
    this.drawRAF = requestAnimationFrame(() => { this.drawRAF = null; this.flushDraw(); });
  }
  flushDraw() {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera); this.sizeLabels(); this.labels.render(this.scene, this.camera);
  }
  sizeLabels() {
    const pixels = this.host.clientWidth;
    for (const node of this.rackNodes?.values() || []) {
      if (!node.nameLabel) continue;
      const center = node.nameLabel.getWorldPosition(new THREE.Vector3());
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(node.labelWidth / 2);
      const a = center.clone().sub(right).project(this.camera), b = center.add(right).project(this.camera);
      node.nameLabel.element.style.maxWidth = `${Math.max(18, Math.min(180, Math.abs(b.x - a.x) * pixels / 2 - 6))}px`;
      node.nameLabel.element.classList.toggle('top-summary', this.mode === 'top');
    }
  }
  point(e) {
    // Input may arrive before the scheduled render after a camera/view change.
    this.camera.updateMatrixWorld();
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), this.camera);
  }
  floorPoint(e) { this.point(e); return this.ray.ray.intersectPlane(this.floor, new THREE.Vector3()); }
  isVisible(object) { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; }
  hit(e) {
    this.point(e);
    this.content.updateMatrixWorld(true);
    for (const hit of this.ray.intersectObjects(this.content.children, true)) {
      if (!hit.object.isMesh || !this.isVisible(hit.object)) continue;
      if (hit.object.userData.rackId || hit.object.userData.blockId) return hit.object.userData;
    }
    return null;
  }
  down(e) {
    if (e.button !== 0) return;
    if (e.shiftKey && this.mode === 'top') {
      const hit = this.hit(e);
      if (hit) { this.pointerStart = null; this.handlers.multiSelect?.(hit); e.stopImmediatePropagation(); return; }
    }
    if (this.mode === 'walk') { this.renderer.domElement.focus(); this.walkPointer = { x: e.clientX, y: e.clientY }; this.renderer.domElement.setPointerCapture(e.pointerId); }
    const hit = this.hit(e); this.pointerStart = { x: e.clientX, y: e.clientY, hit };
    if (hit && this.mode === 'top' && this.editable) {
      const placement = hit.blockId ? this.layout.blocks.find(b => b.id === hit.blockId) : this.layout.placements.find(p => p.rack_id === hit.rackId);
      if (!placement || placement.locked) return;
      const p = this.floorPoint(e);
      if (!p) return;
      this.drag = { id: hit.rackId, blockId: hit.blockId, dx: placement.x - p.x * 1000, dz: placement.z - p.z * 1000 };
      this.handlers.dragStart?.(hit); this.controls.enabled = false; e.stopImmediatePropagation(); this.renderer.domElement.setPointerCapture(e.pointerId);
    }
  }
  move(e) {
    this.tooltip.hidden = true;
    if (!this.drag && !this.walkPointer && this.mode !== 'top') {
      this.point(e);
      this.content.updateMatrixWorld(true);
      const hit = this.ray.intersectObjects(this.content.children, true).find(hit => this.isVisible(hit.object) && hit.object.isMesh && !(hit.object.material.transparent && hit.object.material.opacity < .5));
      if (hit?.object.userData.deviceInfo) {
        const info = hit.object.userData.deviceInfo;
        const ips = hoverIPs(hit.object.userData);
        if (ips.length) {
          this.tooltip.textContent = `${info.name}${hit.object.userData.interfaceName ? ' · ' + hit.object.userData.interfaceName : ''} · ${ips.join(' / ')}`;
          this.tooltip.hidden = false;
          const rect = this.host.getBoundingClientRect();
          this.tooltip.style.left = `${Math.max(0, Math.min(e.clientX - rect.left + 12, rect.width - this.tooltip.offsetWidth))}px`;
          this.tooltip.style.top = `${Math.max(0, e.clientY - rect.top - this.tooltip.offsetHeight - 10)}px`;
        }
      }
    }
    if (this.mode === 'walk' && this.walkPointer) {
      this.yaw -= (e.clientX - this.walkPointer.x) * .004;
      this.pitch = THREE.MathUtils.clamp(this.pitch - (e.clientY - this.walkPointer.y) * .004, -1.3, 1.3);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      this.walkPointer = { x: e.clientX, y: e.clientY }; this.draw(); return;
    }
    if (!this.drag) return;
    this.drag.moved = true;
    this.pendingDrag = { clientX: e.clientX, clientY: e.clientY };
    if (!this.dragRAF) this.dragRAF = requestAnimationFrame(() => this.flushDrag());
  }
  up(e) {
    this.walkPointer = null;
    const start = this.pointerStart;
    if (this.drag) { if (this.drag.moved) this.pendingDrag = { clientX: e.clientX, clientY: e.clientY }; this.flushDrag(); this.drag = null; this.controls.enabled = true; this.handlers.dragEnd(); }
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5 && start.hit) { if (start.hit.blockId) this.handlers.selectBlock(start.hit.blockId); else this.handlers.select(start.hit.rackId, this.mode === 'top' ? null : start.hit.deviceId); }
    this.pointerStart = null;
  }
  cube(w, h, d, x, y, z, color, parent = this.content, options = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .78, ...options }));
    mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  }
  label(text, x, y, z, parent, className = '') {
    const div = document.createElement('div'); div.className = `r3-label ${className}`; div.textContent = text;
    const obj = new CSS2DObject(div); div.style.pointerEvents = 'none'; obj.position.set(x, y, z); parent.add(obj); return obj;
  }
  texture(url, color, aspect) {
    this.state();
    const key = JSON.stringify(['image', url, color, aspect.toFixed(2)]);
    return this.pool.acquire(key, () => {
      const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.max(32, Math.min(4096, Math.round(1024 / aspect)));
      const ctx = canvas.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.userData.poolKey = key;
      const img = new Image(); img.crossOrigin = 'anonymous'; let disposed = false;
      img.onload = () => {
        if (disposed) return;
        const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
        ctx.drawImage(img, (canvas.width - img.width * scale) / 2, (canvas.height - img.height * scale) / 2, img.width * scale, img.height * scale);
        texture.needsUpdate = true; this.draw();
      };
      img.onerror = () => { if (!disposed) this.handlers.imageError?.(); }; img.src = url;
      return { texture, dispose() { disposed = true; img.onload = img.onerror = null; texture.dispose(); } };
    }).texture;
  }
  clear() {
    this.state(); this.clearFocus();
    this.tooltip.hidden = true;
    for (const node of this.rackNodes.values()) node.group.add(node.details, node.top);
    this.disposeGroup(this.content); this.content.clear();
    this.rackNodes.clear(); this.blockNodes.clear(); this.environment = null; this.envKey = null;
    this.selectionKey = undefined; this.selectionObjects = [];
    this.pool.prune();
  }
  clearFocus() {
    if (this.focusRAF) cancelAnimationFrame(this.focusRAF);
    this.focusRAF = null; this.disposeGroup(this.focusGroup); this.focusGroup = null;
  }
  highlight(target) {
    this.clearFocus();
    this.content.updateMatrixWorld(true);
    const box = new THREE.Box3();
    this.content.traverse(o => {
      if (o.isMesh && o.userData.rackId === target.rackId && (!target.deviceId || o.userData.deviceId === target.deviceId)) box.expandByObject(o);
    });
    if (box.isEmpty()) { if (target.deviceId) this.highlight({ rackId: target.rackId }); return; }
    const size = box.getSize(new THREE.Vector3()).addScalar(.025), center = box.getCenter(new THREE.Vector3());
    const shape = new THREE.BoxGeometry(size.x, size.y, size.z);
    const material = new THREE.LineBasicMaterial({ color: '#ffb000', transparent: true, depthTest: false });
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(shape), material);
    outline.position.copy(center); outline.renderOrder = 1000; this.focusGroup = new THREE.Group(); this.content.add(this.focusGroup); this.focusGroup.add(outline);
    const glowMaterial = new THREE.MeshBasicMaterial({ color: '#ffc400', transparent: true, opacity: .2, depthTest: false, depthWrite: false });
    const glow = new THREE.Mesh(shape, glowMaterial); glow.raycast = () => {}; glow.position.copy(center); glow.renderOrder = 999; this.focusGroup.add(glow);
    const rack = this.racks.find(r => r.id === target.rackId);
    const device = rack?.devices.find(d => d.id === target.deviceId);
    const tag = document.createElement('div'); tag.className = 'r3-focus-tag'; tag.setAttribute('role', 'status');
    tag.textContent = `▼ ${device?.name || rack?.name} · 위치 강조`;
    const label = new CSS2DObject(tag); label.position.set(center.x, box.max.y + .06, center.z); this.focusGroup.add(label);
    const start = performance.now(), reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = time => {
      const ongoing = time - start < 5000;
      const intensity = ongoing && !reduced ? .55 + .45 * Math.cos((time - start) / 1200 * Math.PI * 2) : .8;
      material.opacity = intensity; glowMaterial.opacity = .08 + intensity * .22; tag.style.opacity = String(.65 + intensity * .35);
      this.draw();
      if (ongoing && !reduced) this.focusRAF = requestAnimationFrame(frame);
      else this.focusRAF = null;
    };
    frame(start);
  }
  textPanel(text, width, height, x, y, z, parent, rear = false, meta = {}) {
    this.state();
    const textAlign = meta.identifierKind ? 'left' : 'center';
    const key = JSON.stringify(['text', text, !!meta.unitLabel, !!meta.interfaceId, meta.statusColor, !!meta.isPrimary, textAlign]);
    const resource = this.pool.acquire(key, () => {
      const canvas = document.createElement('canvas'); canvas.width = meta.unitLabel || meta.interfaceId ? 128 : 512; canvas.height = meta.interfaceId || meta.unitLabel ? 128 : 64;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = meta.statusColor || '#172d3b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#f1f5f9'; ctx.font = 'bold ' + (meta.unitLabel ? 75 : meta.interfaceId ? 23 : 45) + 'px sans-serif'; ctx.textAlign = textAlign; ctx.textBaseline = 'middle'; ctx.fillText(text, textAlign === 'left' ? 6 : canvas.width / 2, canvas.height / 2, canvas.width - 12);
      if (meta.interfaceId) {
        ctx.strokeStyle = meta.isPrimary ? '#fbbf24' : '#82929f'; ctx.lineWidth = meta.isPrimary ? 4.5 : 2; ctx.strokeRect(2.5, 2.5, 123, 123);
      }
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshBasicMaterial({ map: texture });
      return { material, dispose() { texture.dispose(); material.dispose(); } };
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), resource.material);
    panel.position.set(x, y, z); panel.rotation.y = rear ? Math.PI : 0; panel.userData = { ...meta, textPanel: true, textKey: key }; parent.add(panel);
  }
  roomObject(b, active, opts) {
    const type = b.type || 'pillar', preset = objectTypes[type] || objectTypes.pillar;
    const w = m(b.width), d = m(b.depth), h = m(b.height);
    const group = new THREE.Group(); group.position.set(m(b.x), 0, m(b.z));
    group.rotation.y = -(b.rotation || 0) * Math.PI / 180; this.content.add(group);
    const color = active ? '#0d9488' : preset.color;
    const box = (bw, bh, bd, x, y, z, c = color, material = {}) => {
      const mesh = this.cube(bw, bh, bd, x, y, z, c, group, material);
      mesh.userData = { blockId: b.id }; return mesh;
    };
    if (type === 'desk') {
      box(w, h * .09, d, 0, h * .955, 0);
      for (const x of [-w * .43, w * .43]) for (const z of [-d * .4, d * .4]) box(w * .045, h * .91, d * .06, x, h * .455, z, '#485560');
    } else if (type === 'glass') {
      box(w, h, d * .35, 0, h / 2, 0, '#91d5e2', { transparent: true, opacity: .3, depthWrite: false });
      for (const x of [-w * .48, w * .48]) box(w * .04, h, d, x, h / 2, 0, '#566977');
      for (const y of [h * .015, h * .985]) box(w, h * .03, d, 0, y, 0, '#566977');
    } else if (type === 'door') {
      box(w, h, d, 0, h / 2, 0, '#455966');
      box(w * .88, h * .94, d * .9, 0, h * .47, d * .07);
      box(w * .04, h * .025, d * .15, w * .32, h * .46, d * .53, '#e5c16b');
    } else {
      box(w, h, d, 0, h / 2, 0);
      if (['ups', 'cooling', 'battery'].includes(type)) {
        box(w * .3, h * .1, d * .012, -w * .15, h * .8, d * .506, '#142c36');
        box(w * .12, h * .045, d * .014, -w * .15, h * .8, d * .52, '#65dec0');
        for (let i = 0; i < 7; i++) box(w * .74, h * .014, d * .012, 0, h * (.15 + i * .065), d * .506, '#364b57');
        if (type === 'battery') box(w * .12, h * .09, d * .014, w * .25, h * .8, d * .52, '#f3c751');
      }
    }
    if (active) box(w + .06, .008, d + .06, 0, .006, 0, '#2dd4bf', { transparent: true, opacity: .5 });
    if (opts.labels) this.label(b.name, 0, h + .12, 0, group, active ? 'active' : 'muted');
    return group;
  }
  state() {
    this.rackNodes ||= new Map(); this.blockNodes ||= new Map();
    this.pool ||= new ResourcePool();
  }
  disposeGroup(group) {
    if (!group) return;
    if (group !== this.content) group.removeFromParent();
    group.traverse(o => {
      o.geometry?.dispose();
      if (o.userData.textKey) this.pool.release(o.userData.textKey);
      else if (o.material) for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (mat.userData.imageKey) this.pool.release(mat.userData.imageKey);
        mat.dispose();
      }
      if (o.isCSS2DObject) o.element.remove();
    });
  }
  removeRack(node) {
    node.group.add(node.details, node.top); this.disposeGroup(node.group);
  }
  syncMode() {
    for (const node of this.rackNodes?.values() || []) {
      const shown = this.mode === 'top' ? node.top : node.details;
      const hidden = this.mode === 'top' ? node.details : node.top;
      if (hidden.parent) {
        hidden.traverse(o => { if (o.isCSS2DObject) o.element.remove(); });
        hidden.removeFromParent();
      }
      if (!shown.parent) node.group.add(shown);
    }
  }
  movePlacement(kind, id, placement) {
    const node = (kind === 'block' ? this.blockNodes : this.rackNodes)?.get(id);
    if (!node) return;
    node.group.position.set(m(placement.x), 0, m(placement.z));
    node.group.rotation.y = -(placement.rotation || 0) * Math.PI / 180;
    this.draw();
  }
  setSelection(selected) {
    const key = JSON.stringify(selected || null);
    if (this.selectionKey === key) return;
    for (const node of this.rackNodes.values()) {
      for (const mesh of node.frameMeshes) mesh.material.color.set('#273847');
      node.nameLabel?.element.classList.remove('active');
    }
    for (const group of this.selectionObjects || []) this.disposeGroup(group);
    this.selectionObjects = []; this.selectionKey = key;
    const node = this.rackNodes.get(selected?.rackId);
    if (!node) return;
    for (const mesh of node.frameMeshes) mesh.material.color.set('#0d9488');
    node.nameLabel?.element.classList.add('active');
    const p = this.layout.placements.find(p => p.rack_id === selected.rackId);
    const dims = dimensions(this.racks.find(r => r.id === selected.rackId), p);
    const marker = this.cube(m(dims.width) + .12, .012, m(dims.depth) + .12, 0, .008, 0, '#2dd4bf', node.group, { transparent: true, opacity: .45 });
    this.selectionObjects.push(marker);
    const device = node.devices.get(selected.deviceId);
    if (device) {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(device.geometry), new THREE.LineBasicMaterial({ color: '#fbbf24' }));
      device.parent.add(edges); this.selectionObjects.push(edges);
    }
  }
  markMany(keys) {
    for (const marker of this.multiMarkers || []) this.disposeGroup(marker);
    this.multiMarkers = [];
    for (const key of keys) {
      const [kind, id] = key.split(':');
      const node = kind === 'rack' ? this.rackNodes?.get(Number(id)) : this.blockNodes?.get(id);
      if (!node) continue;
      const item = kind === 'rack' ? dimensions(this.racks.find(r => r.id === Number(id)), this.layout.placements.find(p => p.rack_id === Number(id))) : this.layout.blocks.find(b => b.id === id);
      const shape = new THREE.BoxGeometry(m(item.width) + .03, .02, m(item.depth) + .03);
      const edges = new THREE.EdgesGeometry(shape); shape.dispose();
      const marker = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#e5a321', depthTest: false }));
      marker.position.y = m(item.height) + .02; marker.renderOrder = 20; node.group.add(marker); this.multiMarkers.push(marker);
    }
    this.draw();
  }
  update(layout, racks, selected, opts = {}) {
    this.state(); this.clearFocus(); this.layout = layout; this.racks = racks; this.editable = opts.editable;
    const byId = new Map(racks.map(r => [r.id, r]));
    this.walkObstacles = [...layout.blocks, ...layout.placements.flatMap(p => {
      const r = byId.get(p.rack_id); return r ? [{ ...p, ...dimensions(r, p) }] : [];
    })].map(footprint);
    if (this.mode === 'walk') {
      const p = this.camera.position;
      if (!this.walkFree(p.x, p.z)) { const start = this.walkStart(); if (start) p.copy(start); else { this.handlers.exitWalk(); this.handlers.walkError(); return; } }
      this.setWalkHeight(p.y);
    }
    const envKey = JSON.stringify([layout.width, layout.depth, layout.height, layout.grid, layout.grid_origin, opts.grid, opts.walls]);
    if (this.envKey !== envKey) {
      this.disposeGroup(this.environment); this.environment = buildRoom.call(this, layout, opts); this.envKey = envKey;
    }
    const liveRacks = new Set(), liveBlocks = new Set();
    const visual = [opts.labels, opts.units, opts.usage, opts.sides, opts.transparent, opts.deviceColors, opts.statuses, opts.deviceLabels, opts.labelFields];
    for (const p of layout.placements) {
      const rack = byId.get(p.rack_id); if (!rack) continue;
      liveRacks.add(rack.id);
      const key = JSON.stringify([rack, dimensions(rack, p), p.locked, visual, rack.devices.map(d => layout.appearances[String(d.id)])]);
      let node = this.rackNodes.get(rack.id);
      if (node?.key !== key) {
        if (node) this.removeRack(node);
        node = buildRack.call(this, p, rack, layout, opts); node.key = key;
        this.rackNodes.set(rack.id, node); this.selectionKey = undefined;
      }
      this.movePlacement('rack', rack.id, p);
      for (const mesh of node.devices.values()) {
      mesh.parent.visible = !opts.statusFilter || mesh.userData.deviceInfo.status === opts.statusFilter || selected?.deviceId === mesh.userData.deviceId;
      }
    }
    for (const [id, node] of this.rackNodes) if (!liveRacks.has(id)) { this.removeRack(node); this.rackNodes.delete(id); this.selectionKey = undefined; }
    for (const block of layout.blocks) {
      liveBlocks.add(block.id);
      const { x, z, rotation, ...shape } = block;
      const key = JSON.stringify([shape, opts.labels, selected?.blockId === block.id]);
      let node = this.blockNodes.get(block.id);
      if (node?.key !== key) {
        this.disposeGroup(node?.group);
        node = { group: this.roomObject(block, selected?.blockId === block.id, opts), key };
        this.blockNodes.set(block.id, node);
      }
      this.movePlacement('block', block.id, block);
    }
    for (const [id, node] of this.blockNodes) if (!liveBlocks.has(id)) { this.disposeGroup(node.group); this.blockNodes.delete(id); }
    this.setSelection(selected); this.syncMode(); this.pool.prune(); this.draw();
  }
  view(mode, selected) {
    this.clearFocus();
    cancelAnimationFrame(this.walkRAF); this.walkTime = null; this.keys.clear(); this.walkPointer = null;
    if (mode === 'walk') {
      const start = this.walkStart();
      if (!start) { this.handlers.walkError(); return; }
      this.mode = 'walk'; this.syncMode(); this.controls.enabled = false;
      this.camera.position.copy(start); this.setWalkHeight(start.y); this.yaw = 0; this.pitch = 0;
      this.camera.rotation.set(0, 0, 0, 'YXZ');
      this.renderer.domElement.focus(); this.draw();
      this.walkRAF = requestAnimationFrame(t => this.walkFrame(t)); return;
    }
    this.controls.enabled = true;
    this.mode = mode === 'top' ? 'top' : '3d'; this.syncMode(); this.controls.enableRotate = mode !== 'top';
    const l = this.layout; if (!l) return;
    const center = new THREE.Vector3(m(l.width) / 2, 0, m(l.depth) / 2), span = Math.max(m(l.width), m(l.depth));
    if ((mode === 'front' || mode === 'rear') && selected) {
      const p = l.placements.find(p => p.rack_id === selected.rackId), rack = this.racks.find(r => r.id === selected.rackId);
      if (p && rack) {
        const dims = dimensions(rack, p), rotation = -p.rotation * Math.PI / 180;
        center.set(m(p.x), m(dims.height) / 2, m(p.z));
        const offset = new THREE.Vector3(0, .12, (mode === 'rear' ? -1 : 1) * (m(dims.depth) / 2 + 3.4)).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
        this.camera.position.copy(center).add(offset);
      }
    } else if (mode === 'top') this.camera.position.set(center.x, span * 1.5, center.z + .001);
    else this.camera.position.set(center.x + span * .8, span * .8, center.z + span * .85);
    this.controls.target.copy(center); this.controls.update();
    this.camera.updateMatrixWorld(); this.scene.updateMatrixWorld(true);
    this.sizeLabels(); this.labels.render(this.scene, this.camera); this.draw();
  }
}
