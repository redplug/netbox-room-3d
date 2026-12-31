import test from 'node:test';
import assert from 'node:assert/strict';
import { identifierMatches, qualityRows, qualityCSV, csvCell, targetFromURL, targetURL, deviceDetailsHTML } from '../inventory-discovery.js';
const FIELDS=[{key:'cf:code',label:'관리 코드',identifier:true},{key:'serial',label:'시리얼 번호',identifier:true},{key:'status',label:'상태',identifier:false}];
import { findFreeUnits } from '../capacity.js';

test('identifier search is literal, trimmed, case insensitive and preserves zero',()=>{
  const d={labels:{'cf:code':'0',serial:' AbC[.*] ',status:'DO-NOT-SEARCH',asset_tag:'DO-NOT-SEARCH'},name:'DO-NOT-SEARCH'};
  assert(identifierMatches(d,' 0 ',FIELDS));assert(identifierMatches(d,'abc[.*]',FIELDS));
  assert(!identifierMatches(d,'DO-NOT-SEARCH',FIELDS));assert(!identifierMatches(d,'^AbC',FIELDS));
  assert(!identifierMatches(d,' ',FIELDS));assert(!identifierMatches({asset_tag:'fallback'},'fallback',FIELDS));
});
test('quality report detects normalized duplicates, missing fields and unassigned context',()=>{
  const rows=qualityRows([{id:1,labels:{'cf:code':' A ',serial:'0',status:'활성'}},{id:2,labels:{'cf:code':'a',serial:'',status:'활성'},rack_unassigned:true,location_unassigned:true}],FIELDS);
  assert.equal(rows.length,2);assert(rows[0].issues.includes('관리 코드 중복 (조회 범위)'));
  assert(!rows[0].issues.some(i=>i.includes('시리얼')));assert(rows[1].issues.includes('시리얼 번호 없음'));assert(rows[1].issues.includes('랙 미할당'));
  assert(!rows.some(r=>r.issues.some(i=>i.includes('상태'))));
  assert.equal(qualityRows([{labels:{'cf:code':'0',serial:'S',status:''}}],FIELDS).length,0);
});
test('CSV neutralizes formulas and quotes embedded newlines and quotes',()=>{
  for(const value of ['=SUM(A1)',' +1','\t@SUM(A1)','-1','\ntext'])assert(csvCell(value).startsWith('"\''));
  assert.equal(csvCell('a,"b"\nc'),'"a,""b""\nc"');
  const csv=qualityCSV([{device:{id:1,name:'=HYPERLINK("x")',labels:{'cf:code':'0',serial:'=1+1',status:'활성'}},issues:['missing']}],FIELDS);
  assert(csv.includes("'=HYPERLINK"));assert(csv.includes('"Device","관리 코드","시리얼 번호","상태","Location"'));assert(csv.includes(`"0","'=1+1","활성"`));
});
test('stable links contain IDs only and reject invalid identifiers',()=>{
  const link=targetURL('https://netbox.example/plugins/room-3d/?camera=old#old',{location:1,rack:2,device:3});
  assert.deepEqual(targetFromURL(link),{location:1,rack:2,device:3});assert(!link.includes('camera'));
  for(const query of ['device=0','rack=-1','location=abc','device=9007199254740992'])assert.throws(()=>targetFromURL(`https://example.com/?${query}`));
});
test('details escape content and copy attributes, reject script URLs, and show numeric zero',()=>{
  const html=deviceDetailsHTML({id:1,name:'<img onerror="x">',labels:{'cf:code':'0',serial:'" onclick="x',status:'활성'},status_label:'중복 금지',url:'javascript:alert(1)'},'',[{...FIELDS[0],label:'<b>코드</b>'},...FIELDS.slice(1)]);
  assert(!html.includes('<img'));assert(!html.includes('href="javascript:'));assert(html.includes('data-inventory-copy="0"'));
  assert(html.includes('&quot; onclick=&quot;x'));assert(html.includes('조회 가능한 값 없음'));
  assert(html.includes('&lt;b&gt;코드&lt;/b&gt;'));assert(!html.includes('<b>'));assert.equal(html.split('<dt>상태</dt>').length,2);assert(!html.includes('중복 금지'));
});
const rack={id:1,name:'R',u_height:6,starting_unit:1,desc_units:false,complete:true,reservations:[{units:[4]}],devices:[{position:1,u_height:1,face:'front',full_depth:false}]};
test('free U finder honors faces, reservations, full depth and half-U footprints',()=>{
  const front=findFreeUnits([rack],[],[],1,'front'),rear=findFreeUnits([rack],[],[],1,'rear'),full=findFreeUnits([rack],[],[],1,'rear',true);
  assert(!front.candidates[0].positions.includes(1));assert(rear.candidates[0].positions.includes(1));assert(!full.candidates[0].positions.includes(1));
  assert(!rear.candidates[0].positions.includes(3.5));assert(!rear.candidates[0].positions.includes(4));
  assert(front.candidates[0].positions.includes(2.5));
});
test('free U finder excludes unknown inventory and occupied virtual plans',()=>{
  const types=[{id:1,model:'1U',u_height:1,full_depth:true}],planned=[{id:'p',name:'Plan',rack_id:1,device_type_id:1,position:5,face:'rear'}];
  const result=findFreeUnits([rack,{...rack,id:2,complete:false}],types,planned,1,'front');
  assert.equal(result.unknown_racks,1);assert.equal(result.excluded[0].rack_id,2);
  assert(!result.candidates[0].positions.includes(5));
  for(const height of [0,-1,.5,NaN,Infinity,'1',true])assert.throws(()=>findFreeUnits([rack],[],[],height,'front'));
});
