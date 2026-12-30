import { dimensions, errors } from './geometry.js';
import { entries } from './layout-tools.js';

const LIMIT = 1024 * 1024;
const rotations = [0, 90, 180, 270];
const num = (v, label) => { const n = Number(v); if (v === '' || !Number.isFinite(n)) throw Error(`${label}: 숫자가 아닙니다.`); return n; };
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (quoted) throw Error('CSV 따옴표가 닫히지 않았습니다.');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim()));
}
export function parseImport(text, format) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > LIMIT) throw Error('파일은 1 MB 이하여야 합니다.');
  let data;
  if (format === 'json') data = JSON.parse(text.replace(/^\uFEFF/, ''));
  else if (format === 'csv') {
    const rows = parseCSV(text.replace(/^\uFEFF/, ''));
    if (rows[0]?.[0] === '#schema_version=1') rows.shift();
    const header = rows.shift()?.map(v => v.trim());
    const required = ['kind','id','name','type','x','z','rotation','width','depth','height','locked'];
    if (!header || required.some(k => !header.includes(k)) || new Set(header).size !== header.length) throw Error('CSV 헤더가 올바르지 않거나 중복되었습니다.');
    if (rows.some(row => !['rack','block'].includes(row[header.indexOf('kind')]))) throw Error('CSV kind는 rack 또는 block이어야 합니다.');
    const records = rows.map(row => Object.fromEntries(header.map((key,i) => [key,row[i] ?? ''])));
    data = { schema_version:1, racks:records.filter(r => r.kind === 'rack').map(r => ({rack_id:r.id,x:r.x,z:r.z,rotation:r.rotation,locked:r.locked})), blocks:records.filter(r => r.kind === 'block').map(r => ({id:r.id || undefined,name:r.name,type:r.type,x:r.x,z:r.z,rotation:r.rotation,width:r.width,depth:r.depth,height:r.height})) };
  } else throw Error('JSON 또는 CSV 파일을 선택하세요.');
  if (data.schema_version !== 1 || !Array.isArray(data.racks) || !Array.isArray(data.blocks)) throw Error('schema_version=1 형식이어야 합니다.');
  if (data.racks.length > 1000 || data.blocks.length > 200) throw Error('랙 1000개, 오브젝트 200개 한도를 초과했습니다.');
  return data;
}
export function applyImport(layout, racks, data) {
  const next = structuredClone(layout), preview = [], seen = new Set(), rackMap = new Map(racks.map(r => [String(r.id),r]));
  for (const row of data.racks) {
    const id = String(row.rack_id), rack = rackMap.get(id), old = next.placements.find(p => String(p.rack_id) === id);
    if (!rack || seen.has(`rack:${id}`)) throw Error(`알 수 없거나 중복된 랙 ID: ${id}`);
    seen.add(`rack:${id}`);
    if (![row.x,row.z,row.rotation].every(v => v !== '' && Number.isFinite(Number(v))) || !rotations.includes(Number(row.rotation))) throw Error(`랙 ${id}: 좌표 또는 회전이 올바르지 않습니다.`);
    if (old?.locked) throw Error(`잠긴 랙은 변경할 수 없습니다: ${id}`);
    const d = dimensions(rack, old), rotation = Number(row.rotation), swap = rotation === 90 || rotation === 270;
    const value = { ...(old || {}), rack_id:rack.id, x:Number(row.x)+(swap?d.depth:d.width)/2, z:Number(row.z)+(swap?d.width:d.depth)/2, rotation };
    if (row.locked != null && row.locked !== '') value.locked = row.locked === true || row.locked === 'true';
    if (old) next.placements[next.placements.indexOf(old)] = value; else next.placements.push(value);
    preview.push({key:`rack:${id}`,status:old?'변경':'추가',old,new:value});
  }
  const blockMap = new Map(next.blocks.map(b => [String(b.id),b]));
  for (const row of data.blocks) {
    const id = String(row.id || crypto.randomUUID()), key = `block:${id}`, old = blockMap.get(id);
    if (seen.has(key)) throw Error(`중복된 오브젝트 ID: ${id}`); seen.add(key);
    if (![row.x,row.z,row.rotation].every(v => v !== '' && Number.isFinite(Number(v))) || !rotations.includes(Number(row.rotation))) throw Error(`오브젝트 ${id}: 좌표 또는 회전이 올바르지 않습니다.`);
    const width = num(row.width,'폭'), depth = num(row.depth,'깊이'), rotation = Number(row.rotation), swap = rotation === 90 || rotation === 270;
    const value = { ...(old || {}), id, name:String(row.name || '').trim(), type:String(row.type || 'obstacle'), x:Number(row.x)+(swap?depth:width)/2, z:Number(row.z)+(swap?width:depth)/2, width, depth, height:num(row.height,'높이'), rotation };
    if (!value.name) throw Error(`오브젝트 ${id}: 이름이 필요합니다.`);
    if (old) next.blocks[next.blocks.indexOf(old)] = value; else next.blocks.push(value);
    preview.push({key,status:old?'변경':'추가',old,new:value});
  }
  if (next.blocks.length > 200) throw Error('룸 오브젝트는 최대 200개입니다.');
  const issues = errors(next,racks); if (issues.length) throw Error(issues.slice(0,3).join(' / '));
  return { next, preview };
}
export function exportCSV(layout,racks) {
  const cell = v => { let s=String(v ?? ''); if (/^[\s\u0000-\u001f]*[=+@]/.test(s)) s="'"+s; return `"${s.replace(/"/g,'""')}"`; };
  const head = ['kind','id','name','type','x','z','rotation','width','depth','height','locked'];
  const rows = entries(layout,racks).map(e => { const swap=e.rotation===90||e.rotation===270; return e.kind==='rack' ? ['rack',e.rack_id,e.name,'',e.x-(swap?e.depth:e.width)/2,e.z-(swap?e.width:e.depth)/2,e.rotation,e.width,e.depth,e.height,e.locked] : ['block',e.id,e.name,e.type,e.x-(swap?e.depth:e.width)/2,e.z-(swap?e.width:e.depth)/2,e.rotation,e.width,e.depth,e.height,'']; });
  return '\ufeff#schema_version=1\r\n'+[head,...rows].map(r=>r.map(cell).join(',')).join('\r\n');
}
