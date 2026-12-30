import { escapeHTML } from './inventory-discovery.js';
import { entries } from './layout-tools.js';

const order = {added:0,changed:1,removed:2};
const natural = new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const box = item => { const swap=item.rotation===90||item.rotation===270,w=swap?item.depth:item.width,d=swap?item.width:item.depth; return {x:item.x-w/2,z:item.z-d/2,rotation:item.rotation||0}; };
export function buildWorkOrder(diff,ctx={}) {
  const rows=diff.filter(d=>['added','removed','changed'].includes(d.type)).map(d=>{
    const kind=d.key.startsWith('rack:')?'rack':'block', current=d.current, old=d.old, item=current||old;
    return {id:d.key.slice(d.key.indexOf(':')+1),kind,name:item?.name||d.name||d.key,type:d.type,old:old?box(old):null,current:current?box(current):null,rack:kind==='rack'?(item?.name||''):''};
  }).sort((a,b)=>({rack:0,block:1}[a.kind]-{rack:0,block:1}[b.kind])||order[a.type]-order[b.type]||natural.compare(a.name,b.name)||natural.compare(a.id,b.id));
  return {meta:{location:ctx.location||'',baseline:ctx.baseline||'저장본',baselineRevision:ctx.baselineRevision??'',revision:ctx.revision??'',createdAt:ctx.createdAt||new Date().toISOString(),scope:ctx.scope||'조회 가능한 항목'},items:rows};
}
const safeCSV=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;return `"${s.replace(/"/g,'""')}"`;};
export function toCSV(report) { const rows=[['Location','기준','기준 revision','편집본 revision','생성 시각','대상 범위','종류','변경','이름','ID','이전 x','이전 z','이전 회전','계획 x','계획 z','계획 회전'],...report.items.map(i=>[report.meta.location,report.meta.baseline,report.meta.baselineRevision,report.meta.revision,report.meta.createdAt,report.meta.scope,i.kind,i.type,i.name,i.id,i.old?.x,i.old?.z,i.old?.rotation,i.current?.x,i.current?.z,i.current?.rotation])];return '\ufeff'+rows.map(r=>r.map(safeCSV).join(',')).join('\r\n'); }
export function toHTML(report,notes={}) { const e=escapeHTML;return `<!doctype html><html lang="ko"><meta charset="utf-8"><title>작업 지시서</title><style>body{font:14px sans-serif;margin:2rem;color:#172b3a}table{border-collapse:collapse;width:100%}th,td{border:1px solid #9aa;padding:.5rem;text-align:left}@media print{button{display:none}}</style><h1>작업 지시서 · 계획/예정 변경</h1><p>Location: ${e(report.meta.location)} · 기준: ${e(report.meta.baseline)} (${e(report.meta.baselineRevision)}) · 편집본 revision: ${e(report.meta.revision)} · ${e(report.meta.createdAt)}</p><p>대상 범위: 조회 권한이 있는 항목만 포함. 이 문서는 NetBox 물리 위치 변경이나 작업 완료를 의미하지 않습니다.</p><table><thead><tr><th>종류</th><th>변경</th><th>대상</th><th>이전 (좌상단 x,z,회전)</th><th>계획 (좌상단 x,z,회전)</th><th>확인용 메모</th></tr></thead><tbody>${report.items.map((i,n)=>`<tr><td>${e(i.kind==='rack'?'랙':'룸 오브젝트')}</td><td>${e(i.type)}</td><td>${e(i.name)} (${e(i.id)})</td><td>${i.old?`${i.old.x}, ${i.old.z}, ${i.old.rotation}°`:''}</td><td>${i.current?`${i.current.x}, ${i.current.z}, ${i.current.rotation}°`:''}</td><td><label>확인용 메모 <input type="checkbox" ${notes[n]?.checked?'checked':''}></label> <input value="${e(notes[n]?.text||'')}" aria-label="확인용 메모"></td></tr>`).join('')}</tbody></table></html>`; }
