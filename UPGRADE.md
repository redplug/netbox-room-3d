# v0.6.1 업데이트

v0.6.1은 README에 영어 설명을 추가한 버전입니다. 기능과 DB는 v0.6.0과 같습니다.

- **v0.6.0에서 업데이트:** 새 마이그레이션이 없어 `migrate`를 추가로 실행할 필요가 없습니다. 저장한 장비 라벨 설정도 그대로 유지됩니다. [공통 절차](#기존-설치-업데이트-공통-절차)에 따라 새 wheel을 설치하고 `collectstatic`, `check` 후 서비스를 다시 시작합니다. 공통 절차와 `deploy.sh`에 들어 있는 `migrate`는 그대로 실행해도 Room 3D에서 바뀌는 것이 없습니다.
- **v0.5.0 이하에서 바로 업데이트:** `migrate`를 실행하고 `Asset_Number`를 다시 골라야 합니다. 아래 [v0.6.0 장비 라벨 설정 업데이트](#v060-장비-라벨-설정-업데이트)를 따르십시오. 명령의 버전은 v0.6.1로 적혀 있으며, v0.6.0을 먼저 설치할 필요는 없습니다.

---

# v0.6.0 장비 라벨 설정 업데이트

v0.6.0은 커스텀 필드 `Asset_Number`를 고정해서 읽는 대신, 장비 라벨 항목을 Room 3D 화면에서 고르게 합니다. v0.5.0 이하에서 v0.6.0 이상으로 업데이트할 때 이 안내를 따르십시오.

업데이트 전에 두 가지를 확인하십시오.

- **`migrate`가 필요합니다.** 라벨 설정을 저장할 테이블을 만드는 마이그레이션 `0002_labelsettings`가 추가됩니다. 기존 레이아웃 데이터는 바꾸지 않습니다.
- **`Asset_Number`는 자동으로 선택되지 않습니다.** 업데이트 후 화면에서 한 번 직접 골라 저장해야 합니다. 그 전까지는 라벨·검색·품질 리포트·CSV에 `asset_tag`와 `serial`을 사용하므로, `asset_tag`가 비어 있는 장비는 자산번호가 없는 것으로 보입니다.

## 1. 설치

1. [업데이트 전 준비](#1-업데이트-전-준비)에 따라 DB, 설정, 미디어를 백업하고 사용자 저장을 중지합니다.
2. `netbox_room_3d-0.6.1-py3-none-any.whl`을 체크섬으로 확인하고 `/opt/netbox/plugin-wheels/`에 보관합니다.
3. 새 버전을 설치하고 마이그레이션을 적용합니다. 경로와 서비스 이름은 현재 설치에 맞게 바꾸십시오.

Linux/systemd:

```sh
sudo systemctl stop netbox netbox-rq
sudo /opt/netbox/venv/bin/pip install --upgrade --no-deps \
  /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
cd /opt/netbox/netbox
sudo /opt/netbox/venv/bin/python manage.py migrate --no-input
sudo /opt/netbox/venv/bin/python manage.py showmigrations netbox_room_3d
sudo /opt/netbox/venv/bin/python manage.py collectstatic --no-input
sudo /opt/netbox/venv/bin/python manage.py check
sudo systemctl start netbox netbox-rq
```

`sh deploy.sh 0.6.1`은 `migrate`를 포함한 위 과정을 대신합니다.

기존 netbox-docker: [3B 절차](#3b-기존-netbox-docker-커스텀-이미지)대로 새 이미지를 만들고 서비스를 다시 만든 뒤 실행합니다. 3B의 명령에도 같은 단계가 들어 있습니다.

```sh
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py migrate --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py showmigrations netbox_room_3d
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py collectstatic --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py check
```

`showmigrations`에 `[X] 0001_initial`과 `[X] 0002_labelsettings`가 모두 보여야 합니다. 브라우저를 강력 새로고침하고 상태바에 `Room 3D v0.6.1`이 표시되는지 확인합니다.

## 2. `Asset_Number`를 다시 표시하기

v0.5.0까지 `Asset_Number`를 사용했다면 한 번만 하면 됩니다. 슈퍼유저이거나 `netbox_room_3d.change_labelsettings` 권한이 있어야 합니다. 권한은 관리자 → 권한의 `Room 3D > Device Label Settings`에 `change`로 부여합니다.

1. Room 3D에서 `장비 라벨 설정`을 엽니다.
2. `자산 태그`의 체크를 풀고 `Asset_Number` 커스텀 필드를 체크합니다. 커스텀 필드에 Label이 있으면 목록에는 필드 이름 대신 그 Label이 나옵니다. `시리얼 번호`는 체크한 상태로 둡니다.
3. 필요하면 `↑`로 순서를 바꾸고, 3D 화면의 미리 보기를 확인한 뒤 `저장`을 누릅니다.

저장하면 모든 사용자와 Location에 적용됩니다. 커스텀 필드의 타입이 text 또는 integer여야 식별자 검색과 품질 리포트에도 사용됩니다. 커스텀 필드 정의와 값은 변경하지 않습니다.

## 3. v0.5.0으로 되돌리기

백업을 보관한 상태에서 v0.5.0 wheel을 `--no-deps`로 다시 설치하고 `collectstatic`, `check` 후 서비스를 시작합니다. 라벨 설정 테이블은 남겨 두어도 v0.5.0 동작에 영향이 없으므로 마이그레이션을 되돌릴 필요가 없습니다. v0.5.0은 다시 `Asset_Number`를 고정해서 읽습니다.

---

# v0.5.0 배치 도구 업데이트

v0.5.0은 CSV/JSON 배치 가져오기와 변경 비교 기반 작업 지시서를 추가합니다. 기존 DB·레이아웃 JSON과 마이그레이션은 변경하지 않습니다. 로컬 패키지와 검증 근거는 `dist/v0.5.0/` 및 [검증 기록](VERIFICATION-v0.5.0.md)입니다. GitHub 릴리스·운영 배포는 아직 수행하지 않았습니다.

기존 v0.4.0 업데이트의 백업·wheel 검증·설치 절차는 아래 v0.4.0 섹션을 따르되 wheel 파일명과 앱 버전을 `0.5.0`으로, 산출물 경로를 `dist/v0.5.0/`으로 바꾸십시오. 설치/재시작 후 앱 상태바에 `Room 3D v0.5.0`이 표시되는지 확인하십시오. 이 안내는 운영 절차를 실행했다는 뜻이 아닙니다.

가져오기는 기존 편집 권한과 완전한 조회 범위가 필요합니다. 저장은 기존 `배치 저장` 버튼으로 명시적으로 수행하십시오. 작업 지시서의 체크와 메모는 현재 브라우저 메모리에만 있으며 서버에는 저장되지 않습니다.

---

# v0.4.0 인벤토리 도구 업데이트

v0.4.0은 현재 로컬 패키징 버전이며 GitHub 릴리스 게시와 운영 배포는 수행하지 않았습니다. 산출물은 `dist/v0.4.0/`, 검수 근거는 [검수 기록](VERIFICATION-inventory-tools.md)입니다. 공통 절차는 아래 [기존 설치 업데이트](#기존-설치-업데이트-공통-절차)를 참고하세요.

1. 기존 DB, media와 설정을 백업하고 쓰기 작업을 중지합니다. DB/볼륨/미디어를 교체하거나 샘플 데이터를 넣지 않습니다.
2. 전달받은 `netbox_room_3d-0.4.0-py3-none-any.whl`과 `SHA256SUMS`를 같은 디렉터리에서 `sha256sum --ignore-missing -c SHA256SUMS`로 확인합니다.
3. 기존 NetBox 가상환경에 `pip install --no-deps /경로/netbox_room_3d-0.4.0-py3-none-any.whl`로 설치합니다. Docker는 기존 NetBox 베이스 이미지와 DB/media 연결을 유지한 커스텀 이미지에 새 wheel만 반영합니다.
4. 기존 배포 절차에 따라 `collectstatic --no-input`, `check`, 웹/worker 재시작과 브라우저 강력 새로고침을 수행합니다. 앱 상태바에서 Room 3D v0.4.0을 확인합니다. 이 문서 작성 중 실제 운영 명령은 실행하지 않았습니다.
5. 기존 배치·revision·인벤토리가 보존되는지 비교하고, 새 검색·상세·품질 CSV·연속 U·공유 링크와 기존 워킹/식별자 표시를 확인합니다.

새 스키마/마이그레이션은 없습니다. Device·Rack·Location·DeviceType·Interface·IPAddress 및 예약의 기존 조회 권한과 객체 제한이 적용됩니다. 조회 범위가 불완전한 용량은 가용으로 추정하지 않습니다. 품질 리포트의 중복은 조회 가능한 범위에 한정됩니다. 식별자로 사용할 항목은 v0.6.0부터 라벨 설정에서 고릅니다.

`deploy.sh`의 동작은 변경하지 않았습니다. 향후 v0.4.0이 게시된 후에만 `sh deploy.sh 0.4.0`을 사용합니다. 현재 패키징 작업은 해당 스크립트나 운영 배포를 실행하지 않습니다. `seed_room3d_demo`, `flush`, `migrate zero`, 볼륨 삭제는 업데이트 절차가 아닙니다.

---

# 기존 설치 업데이트 공통 절차

이 절차는 **이미 Room 3D를 사용하는 NetBox**를 v0.6.1로 업데이트합니다. 다운로드 명령은 [GitHub Releases](https://github.com/redplug/netbox-room-3d/releases)의 v0.6.1을 사용합니다.
NetBox 자체 버전, 데이터베이스, 미디어 저장소, PLUGINS와 기존 권한은 유지합니다.
v0.6.0은 라벨 설정 테이블을 만드는 마이그레이션 `0002_labelsettings`를 추가하며, 기존 JSON 데이터를 그대로 읽습니다. 선택한 격자 시작 모서리는 `grid_origin`으로 저장되며, 기존 데이터에 값이 없으면 좌상으로 처리합니다. 기존 서버실 크기,
랙 중심 좌표·회전·잠금, 장애물, 장비 색상·이미지 지정 및 revision을 그대로 사용합니다.
워킹 모드에 진입하거나 이동해도 배치를 저장하지 않습니다.

아래 경로·서비스 이름은 예시입니다. 현재 설치의 경로와 서비스 이름으로 대체하세요.
운영 서버 적용은 별도 작업이며, 이 저장소의 개발용 compose.yaml을 운영에 복사하지 않습니다.

업데이트 후 앱 하단 상태바에 Room 3D v0.6.1이 표시되는지 확인하세요. 저장 이력은 업데이트 이후 저장부터 기록되며 최대 20개, 합계 약 8MB 이내로 보관합니다. 기존 저장 이력을 소급 생성하지 않습니다.

## 1. 업데이트 전 준비

Linux/systemd 서버는 아래의 수동 다운로드·설치 명령 대신 저장소 루트의 `deploy.sh`로 일괄 실행할 수 있습니다. 백업은 기존 운영 절차로 먼저 완료하세요.

```sh
sh deploy.sh
# 특정 버전 지정
sh deploy.sh 0.6.1
```

인수 없이 실행하면 GitHub 최신 릴리스 버전과 로컬 `pyproject.toml` 버전을 비교합니다. 다르면 `git pull --ff-only`로 현재 추적 브랜치의 저장소를 갱신한 뒤, 확인한 릴리스 버전을 인수로 넘겨 갱신된 `deploy.sh`를 다시 실행합니다. 같으면 Git 갱신 없이 해당 버전 설치를 진행합니다. 따라서 이후 업데이트에는 `sh deploy.sh` 한 번이면 됩니다. 설치 과정은 다운로드, 체크섬 검증, 설치, 마이그레이션, 정적 파일 갱신과 서비스 재시작을 포함합니다. 기준은 미공개 소스가 아닌 GitHub에 게시된 최신 릴리스입니다. 이 자동 갱신 기능이 없는 구버전 스크립트는 최초 한 번 새 스크립트로 갱신해야 합니다.

버전을 직접 지정한 `sh deploy.sh 0.6.1`은 자동 버전 조회와 저장소 갱신을 생략하고 지정한 버전을 설치합니다. 기본 실행의 자동 갱신에는 Git 저장소와 추적 브랜치가 필요하며, 로컬 추적 파일에 변경이 있거나 fast-forward 갱신이 불가능하면 설치 전에 중단합니다. 로컬 변경을 강제로 덮어쓰거나 삭제하지 않습니다.

다운로드, wheel 체크섬 검증, 패키지 보관, 서비스 중지, 설치, migrate, collectstatic, check, 서비스 재시작과 상태 확인을 순서대로 실행합니다. 같은 버전 재실행도 지원합니다. 설치 이후 오류가 발생하면 서비스는 중지 상태를 유지하며, 오류를 해결하고 같은 명령을 다시 실행하세요.

기본 경로는 `/opt/netbox`, 서비스는 `netbox netbox-rq`입니다. 환경이 다르면 다음처럼 지정합니다.

```sh
NETBOX_ROOT=/srv/netbox NETBOX_SERVICES="netbox netbox-worker" sh deploy.sh
```

`gh` 로그인과 sudo 권한이 필요합니다. 기존 `PLUGINS` 및 `local_requirements.txt` 설정은 아래 안내대로 유지하며, 스크립트는 해당 설정을 자동으로 바꾸지 않습니다. Docker 설치는 아래 3B 절차를 사용하세요.

1. 유지보수 시간 동안 사용자 저장과 자동화 쓰기를 중지합니다.
2. 기존 운영 절차로 **전체 PostgreSQL DB, NetBox 설정, 미디어**를 백업하고 복구 가능한지 확인합니다.
   로컬 PostgreSQL의 DB 이름이 netbox인 예: `sudo -u postgres pg_dump -Fc netbox > netbox-before-room3d-0.6.1.dump`.
   외부/관리형 DB는 해당 백업 절차를 사용합니다. 비밀번호는 명령행에 넣지 않습니다.
3. 현재 wheel/컨테이너 이미지와 설정을 롤백용으로 보관합니다. NetBox 버전은 변경하지 않습니다.
4. 기존 서버실의 랙 배치·장비 표현을 기록하고 아래 방법으로 레이아웃 스냅샷도 보관합니다.
   JSON에는 운영 배치 정보가 들어 있으므로 접근을 제한합니다. 이 파일은 전체 DB 백업을 대체하지 않습니다.

Linux에서 예시:

```sh
umask 077
cd /opt/netbox/netbox
sudo /opt/netbox/venv/bin/python manage.py dumpdata netbox_room_3d.roomlayout --indent 2 --output /secure-backup/room3d-before.json
```

Docker에서는 **기존 운영 Compose 디렉터리와 동일한 프로젝트 이름/환경 파일**을 사용합니다.
다른 프로젝트로 실행하면 새 볼륨을 연결하여 기존 데이터가 사라진 것처럼 보일 수 있습니다.

```sh
umask 077
docker compose exec -T netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py dumpdata netbox_room_3d.roomlayout --indent 2 --output /tmp/room3d-before.json
docker compose cp netbox:/tmp/room3d-before.json /secure-backup/room3d-before.json
chmod 600 /secure-backup/room3d-before.json
```

백업 명령 성공 및 파일 크기를 확인한 후 진행합니다. `/secure-backup`은 미리 준비한 보안 경로입니다.

## 2. 새 패키지 준비

아래 명령은 GitHub Releases의 v0.6.1 wheel과 SHA256SUMS를 다운로드합니다. 인수 없는 `sh deploy.sh`는 실행 시점의 최신 릴리스를 설치합니다. 버전별 다운로드 디렉터리를 사용합니다. 기존 버전 wheel은 삭제하지 않습니다.

```sh
# 운영 Linux 호스트에서 실행합니다. 같은 버전의 재다운로드도 가능합니다.
(
  set -eu
  mkdir -p ./room3d-downloads/v0.6.1
  cd ./room3d-downloads/v0.6.1
  gh release download v0.6.1 --repo redplug/netbox-room-3d \
    --pattern 'netbox_room_3d-0.6.1-py3-none-any.whl' --pattern SHA256SUMS \
    --clobber

  # wheel이 실제로 있는지 확인하고 검증합니다.
  # 함께 받지 않은 소스 압축파일의 체크섬은 건너뜁니다.
  test -s netbox_room_3d-0.6.1-py3-none-any.whl
  sha256sum --ignore-missing -c SHA256SUMS

  # 검증 성공 시에만 운영용 플러그인 패키지 보관 폴더로 복사합니다.
  sudo install -d -m 0755 /opt/netbox/plugin-wheels
  sudo install -m 0644 netbox_room_3d-0.6.1-py3-none-any.whl \
    /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
  cmp netbox_room_3d-0.6.1-py3-none-any.whl \
    /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
)
```

`SHA256SUMS already exists`는 같은 이름의 파일이 남아 있다는 뜻입니다. `--clobber`는 이번에 요청한 wheel과 체크섬 파일만 덮어씁니다. `--skip-existing`은 이전 체크섬을 재사용할 수 있으므로 사용하지 않습니다. 검증 실패 시 복사·설치를 진행하지 마세요.

`/opt/netbox/plugin-wheels/`는 wheel 보관 폴더입니다. 복사만으로 설치되지는 않으며, 아래 가상환경 pip 설치 및 정적 파일 수집 절차까지 진행해야 합니다. 실제 NetBox 경로가 다르면 명령의 경로를 변경하세요.


위 명령은 wheel을 `/opt/netbox/plugin-wheels/`까지 복사합니다. Docker는 `sudo install` 대상 경로를 기존 Dockerfile의 빌드 컨텍스트 안 `plugin-wheels/` 절대 경로로 바꾸세요. 운영 서버에 Node.js는 필요 없습니다.

## 3A. Linux 가상환경 / systemd

기존 PLUGINS 등록을 유지하며 중복 추가하거나 플러그인을 제거하지 않습니다.
다음 각 명령이 성공한 경우에만 다음 단계로 진행합니다.

```sh
sudo systemctl stop netbox netbox-rq
sudo /opt/netbox/venv/bin/pip install --upgrade --no-deps \
  /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
sudo /opt/netbox/venv/bin/pip show netbox-room-3d
cd /opt/netbox/netbox
sudo /opt/netbox/venv/bin/python manage.py migrate --no-input
sudo /opt/netbox/venv/bin/python manage.py showmigrations netbox_room_3d
sudo /opt/netbox/venv/bin/python manage.py check
sudo /opt/netbox/venv/bin/python manage.py collectstatic --no-input
sudo systemctl start netbox netbox-rq
sudo systemctl status netbox netbox-rq --no-pager
```

버전은 `0.6.1`, 마이그레이션은 `[X] 0001_initial`과 `[X] 0002_labelsettings`여야 합니다.
미적용 마이그레이션이 보이면 서비스를 시작하기 전에 `migrate` 출력을 먼저 확인하세요.
`/opt/netbox/local_requirements.txt`의 기존 Room 3D wheel 경로를 다음 두 줄로 한 번만 교체합니다.
다른 플러그인 항목은 유지하며, 같은 패키지의 구버전 항목을 중복으로 남기지 않습니다.

```text
--find-links /opt/netbox/plugin-wheels
netbox-room-3d
```

이후에는 새 wheel을 이 폴더에 보관하면 되며 버전마다 requirements를 수정할 필요가 없습니다. 가상환경 재생성 시 이 폴더와 설정된 패키지 인덱스에서 설치 가능한 최신 버전을 선택합니다. 기존 가상환경은 위의 명시적인 wheel 설치 명령으로 업데이트합니다.

## 3B. 기존 netbox-docker 커스텀 이미지

1. 현재 커스텀 Dockerfile의 Room 3D wheel 파일명/설치 대상을 `netbox_room_3d-0.6.1-py3-none-any.whl`로 바꿉니다.
   기존 NetBox 베이스 이미지 태그 또는 digest, 다른 플러그인 설치 단계는 그대로 유지합니다.
2. 기존 빌드 방식으로 새 이미지를 생성합니다. 예: `docker build -f Dockerfile.room3d --build-arg NETBOX_IMAGE=현재_베이스_이미지 -t netbox-with-room3d:0.6.1 .`.
3. 기존 Compose에서 웹·worker·사용 중인 housekeeping의 `image:`만 새 이미지로 맞춥니다.
   **DB/Redis 연결, 볼륨 이름·마운트, 설정 파일, 환경 변수, 네트워크, Compose 프로젝트명은 유지**합니다.
4. 기존 운영 디렉터리에서 아래를 실행합니다. housekeeping을 사용하면 stop/up 대상에 함께 추가합니다.

```sh
docker compose stop netbox netbox-worker
docker compose up -d --no-deps netbox netbox-worker
docker compose logs --tail 100 netbox
docker compose exec netbox /opt/netbox/venv/bin/python -c "from importlib.metadata import version; print(version('netbox-room-3d'))"
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py migrate --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py showmigrations netbox_room_3d
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py collectstatic --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py check
```

공식 이미지의 기존 entrypoint가 이미 migrate를 실행했다면 위 `migrate`는 변경 없이 끝납니다.
별도 정적 파일 서버가 있으면 동일한 갱신 파일을 제공하도록 기존 배포 절차를 따릅니다.

## 4. 데이터 유지 확인

1. 1단계의 동일한 dumpdata 명령을 다시 실행하여 출력 경로만 `room3d-after.json`으로 바꿉니다.
2. `cmp /secure-backup/room3d-before.json /secure-backup/room3d-after.json`이 출력 없이 종료 코드 0인지 확인합니다.
   사용자 저장을 중지한 상태라면 레이아웃 전체 필드와 revision이 동일해야 합니다.
3. 브라우저에서 강력 새로고침하고 기존 Location의 서버실 크기, 랙 수·좌표·회전·잠금,
   장애물, 장비 색상/이미지를 확인합니다. 워킹 모드 진입·이동·종료 후에도 배치 변경 상태가 없어야 합니다.
4. 데이터가 같고 화면/로그가 정상임을 확인한 뒤 사용자 쓰기를 재개합니다.
   차이가 있으면 원인을 확인하기 전 저장하지 말고, 백업을 덮어쓰지 않습니다.

**실행하면 안 되는 초기화 작업:** `docker compose down -v`, 볼륨 삭제, DB/테이블 삭제,
`flush`, `migrate netbox_room_3d zero`, 운영에서 `seed_room3d_demo` 실행.
새 DB를 만들거나 기존 레이아웃 JSON을 샘플 데이터로 교체하지 않습니다.

## 5. v0.1.8로 되돌리기

v0.3.3과 v0.1.8은 DB 구조가 같습니다. 기존 DB·미디어·설정을 유지하고 이전 패키지와 정적 파일을 복구합니다. v0.1.8에서 레이아웃을 다시 저장하면 `_history` 저장 이력이 제거됩니다. 롤백 전 전체 DB 및 레이아웃 JSON 백업을 보관하고, 되돌린 버전에서 저장하지 마세요.
Linux는 서비스를 중지하고 보관한 0.1.8 wheel을 `pip install --no-deps /경로/netbox_room_3d-0.1.8-py3-none-any.whl`로 설치한 뒤
롤백 버전을 유지하려면 `local_requirements.txt`의 `netbox-room-3d` 항목도 `netbox-room-3d==0.1.8`으로 임시 고정합니다. `--find-links` 설정과 이전 wheel은 유지합니다. `collectstatic --no-input`, `check` 후 서비스를 시작합니다.
Docker는 관련 서비스의 `image:`를 보관한 이전 이미지로 복원하고 3B의 재생성·정적 파일 수집·검사를 반복합니다.
동일한 DB·볼륨·설정을 연결하고 강력 새로고침한 뒤 데이터 비교를 다시 수행합니다.

DB 백업 복원은 실제 데이터 손상 확인 시에만 별도 복구 계획으로 수행합니다.
무조건 복원하면 백업 이후의 정상적인 NetBox 변경도 잃을 수 있습니다.

참고: [NetBox 공식 플러그인 설치·정적 파일·서비스 갱신 절차](https://netbox.readthedocs.io/en/stable/plugins/installation/).

## v0.3.3 업그레이드 주의사항

- DB 테이블 변경과 신규 마이그레이션은 없습니다. 기존 배치, 배치안과 실제 인벤토리를 보존합니다.
- 최신 자동 갱신을 지원하는 `deploy.sh`가 있는 체크아웃에서는 `sh deploy.sh` 한 번으로 최신 릴리스 조회, 버전이 다를 때만 소스 갱신·스크립트 재실행, 체크섬 검증, 설치와 정적 파일 갱신을 진행합니다. 자동 갱신 이전 스크립트가 남아 있다면 최초 한 번 저장소를 갱신해야 합니다.
- 용량 기능 사용자에게 `dcim.view_rackreservation`과 필요한 랙·장비·유형 조회 권한을 부여하십시오. 객체별 제한으로 인벤토리를 완전히 볼 수 없는 랙은 안전하게 계산·추천에서 제외됩니다.
- 가상 장비는 Room 3D JSON의 `planned_devices`에만 저장되며 실제 Device와 RackReservation을 만들거나 수정하지 않습니다. 이 필드가 없는 이전 클라이언트 저장 요청은 기존 가상 장비를 보존합니다.
- 배포 후 브라우저를 강력 새로고침하십시오. 과거 버전으로 되돌리면 새 JSON 필드를 해석하지 못할 수 있으므로 레이아웃·배치안 백업을 먼저 보관하십시오.
- 설치 후보는 U 공간 조건만 평가합니다. 운영 설치 전 전력·중량·실측 깊이를 별도로 확인하십시오.

### 장비 식별정보 표시

v0.3.2~v0.5.0은 커스텀 필드 하나와 시리얼 번호를 고정해서 표시했습니다. v0.6.0부터는 표시·검색할 항목을 화면에서 고릅니다. 위의 [v0.6.0 업데이트 안내](#v060-장비-라벨-설정-업데이트)를 따르십시오.

### v0.3.3 식별번호 검색

검색창에서 식별자의 일부를 입력해 장비를 찾습니다. 대소문자와 검색어 앞뒤 공백을 무시하고 숫자 0을 유효한 값으로 처리합니다. 결과에서 일치한 식별번호를 강조합니다. 표시 체크박스와 검색은 독립적입니다. 읽기 전용 사용자도 조회 가능한 현재 Location 장비를 검색할 수 있습니다. DB 마이그레이션은 없습니다.
