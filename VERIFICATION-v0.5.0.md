# v0.5.0 검증 기록

검증일: 2026-11-24. 명령은 사용자의 셸에서 실행했습니다.

## 최종 상태

- 단위 테스트: 71/71 통과.
- Django: 51 tests OK.
- 전체 E2E: 65/65 통과.

## 통과한 결과

- `npm test`: 71/71 통과.
- `npm run build`: 성공. viewer 번들을 재생성했습니다.
- Local Compose NetBox (`netbox-room3d-dev`, `127.0.0.1:18080`)을 `docker compose up -d --build`로 시작했습니다. 새 개발 DB에서 README의 데모 전용 `seed_room3d_demo`를 실행했습니다.
- Django `manage.py test netbox_room_3d`: 51 tests OK.
- performance 테스트 보강 전 전체 E2E 3회는 각각 64개 통과, `inventory-live-qa.spec.js`만 세션 파일 부재로 실패했습니다. 필수 `/tmp/room3d-qa-session-20261016`을 로컬 데모 사용자 신규 로그인으로 생성한 뒤 파일을 삭제하기 전에 전체 스위트가 65/65 통과했습니다. Vite 개발 서버와 live NetBox를 사용했습니다.
- `inventory-live-qa.spec.js`: 필요한 `/tmp/room3d-qa-session-20261016` 파일을 로컬 데모 사용자 신규 로그인으로 생성해 2/2 통과했습니다. 해당 임시 파일은 테스트 후 삭제했습니다.
- `e2e/import.spec.js`: 데모 모드 2/2 통과. Live NetBox에서 가져오기 흐름은 수동 QA로 확인했습니다.
- `performance.spec.js:42`는 테스트 코드만 보강했습니다. `drag()`가 `.r3-label.active`의 bounding box가 두 번 연속 안정될 때까지 기다립니다. 이후 전체 E2E가 65/65 통과했습니다. 두 번째 드래그 전에 라벨이 settle되지 않았다는 가설과 결과는 일치하지만, 원인을 독립적으로 입증하지는 않았습니다.
- ego-browser에서 실제 로컬 NetBox `127.0.0.1:18080`의 `room3d-demo`, Location `서버실 A` (ID 1)로 확인했습니다.
  - CSV로 랙 1의 좌상단 `(2400, 2300)`을 가져오면 `1개 항목 / rack:1 · 변경` 미리보기가 나타났습니다. 적용 후 `저장하지 않은 변경`이 되었고, undo 한 번으로 `저장됨 · v19`로 돌아왔습니다.
  - 다시 적용해 저장하면 v20이 되었고 서버 중심 좌표는 `x=2700, z=2800`이었습니다. 재로드 후에도 같았습니다. 좌상단에서 중심으로의 변환을 확인했습니다.
  - 존재하지 않는 랙 ID 999, 중복 헤더, 회전 45는 거부됐습니다. 적용 버튼은 없고 저장은 비활성 상태였습니다.
  - 변경 비교에서 HTML과 CSV를 내려받았습니다. diff의 Z 변경 `2300→2500`, `계획/예정 변경`, `확인용 메모`, 작업 완료를 뜻하지 않는다는 안내를 확인했습니다. CSV BOM과 셀 따옴표도 확인했습니다.
  - 가져오기 후 저장해 v21로 복원했고 placements는 원본과 같았습니다.
- ego-browser의 임시 읽기 전용 사용자 `qa-readonly`(view 전용 권한, 이후 삭제됨)로 확인했습니다. 상태는 `읽기 전용`, 가져오기 파일 입력은 비활성화되어 있었습니다. 파일을 강제로 주입하면 미리보기는 나타나지만 적용 버튼은 계속 비활성화됐고, 강제 클릭에도 변경이 없었습니다. `PUT /data/locations/1/` 직접 요청은 403이었습니다.
- ego-browser의 임시 부분 조회 사용자 `qa-partial`(랙 ID 1에 view 권한, 이후 삭제됨)로 확인했습니다. API는 랙 1개만 노출하고 `can_edit=false`와 warning을 반환했습니다. UI는 `읽기 전용` 상태였고 파일 입력과 적용 버튼이 비활성화됐습니다. 파일 강제 주입 후 강제 적용 클릭에도 저장 버튼은 비활성이고 배치는 바뀌지 않았습니다.
- ego-browser에서 실제 비데모 제한 편집 사용자 `qa-editor`로 쓰기 경로를 확인했습니다. 임시 비슈퍼유저에 `dcim`/`extras`/`ipam` view와 RoomLayout view+change만 부여했습니다. `can_edit=true`이고 가져오기 미리보기·적용이 활성화됐습니다. 저장 성공 후 랙 1 중심 Z는 2800, revision 48이었습니다. 가져오기 후 저장으로 원래 Z=3000을 복원해 revision 49를 확인했습니다. 사용자와 권한은 이후 삭제했습니다.
- 모바일 수동 점검: ego-browser에서 실제 NetBox의 `room3d-demo`로 390×844 모바일 에뮬레이션을 확인했습니다. 운영 도구 대화상자 경계는 x=12..378, 파일 입력은 x=27..363이었고 가로 넘침이 없으며 `document.scrollWidth=390`이었습니다. 12번 `배치 가져오기` 탭과 3번 변경 비교의 작업 지시서 버튼 모두 표시되고 접근 가능했습니다.
- 부모/하위 Location 가져오기 UI를 실제 로컬 NetBox에서 확인했습니다. 임시 부모 Location `qa-parent`에 하위 `서버실 A` (ID 1)를 연결하고 RoomLayout의 `include_descendants=true`를 설정했습니다. UI에서 하위 랙 6개를 확인했고 가져오기 미리보기에는 `rack:1 · 추가`가 표시됐습니다. 적용·저장 후 부모 레이아웃 revision 2에 배치 중심 `x=900, z=1100`이 저장됐습니다(좌상단 `(600,600)` + 600×1000 랙 절반 크기). 자식 Location 1의 자체 레이아웃은 바뀌지 않았습니다. 확인 뒤 임시 부모 Location과 레이아웃을 삭제하고 Location 1을 최상위로 되돌렸습니다. 기존 Django 테스트 `test_descendant_scope_is_explicit`도 통과했습니다.
- 패키징 갱신: 오프라인 `uv build`로 `dist/v0.5.0/` wheel/sdist를 생성했습니다. 둘 다 버전 `0.5.0`이며 `shasum -a 256 -c SHA256SUMS`로 검증했습니다. sdist에는 업데이트된 `e2e/performance.spec.js`와 이 검증 문서가 포함되며, 두 파일의 바이트는 작업 트리와 일치합니다. wheel에는 문서·테스트 또는 `data-files/share` 항목이 없습니다. 아카이브별 SHA-256은 `dist/v0.5.0/SHA256SUMS`에 기록했습니다.
- sdist 안 `e2e/performance.spec.js`의 SHA-256은 작업 트리와 일치합니다: `4300c230425e31d55594e52d8119670e393442b53b72016511351da0a19bde95`.
- `netbox_room_3d/static/netbox_room_3d/viewer.js`의 작업 트리/wheel/sdist SHA-256은 `6528f5f517e45e73c5de8d6538596d1c640ae0ca9921faad096e3340a315cdb3`로 일치합니다.
- 작업 지시서 범위 문구를 중립 문구 `대상 범위: 조회 권한이 있는 항목만 포함`으로 수정했습니다. 정적 `일부 항목 제외` 문구를 제거했습니다.
- live-NetBox E2E 사양(viewer/capacity 등)은 데모 DB에 배치를 저장합니다. 전체 E2E 재실행 뒤 `서버실 A` 데모 레이아웃은 원본 상태가 아니며, 현재 랙 1 중심은 `x=2100, z=3000`, revision은 47 이상입니다. 앞서 기록한 “placements는 원본과 같았습니다”는 해당 검증 시점에만 참이었습니다.

## 실패 및 미검증

- `performance.spec.js:42`는 보강 전 깨끗한 v0.4.0 HEAD에서도 재현된 pre-existing 실패였으며 v0.5 제품 회귀가 아닙니다. 테스트 전용 안정화 후 전체 스위트는 통과했지만, 제안한 원인은 독립 검증되지 않았습니다.
