# NetBox Room 3D

[English](#english) | [한국어](#한국어)

# English

NetBox Room 3D is a NetBox plugin that links server room dimensions to a Location and shows its racks and devices in 3D.

**The plugin's screens are in Korean only.** This guide quotes on-screen text exactly as it appears, followed by its English meaning in parentheses, for example `배치 저장` (Save layout). Linked documents marked (Korean) are also written in Korean.

## v0.6.1 English README

- This README is now available in English as well as Korean. Both the wheel (as its package description) and the source package (`.tar.gz`) on GitHub Releases include both languages. No features have changed since v0.6.0.
- There are no new DB migrations. If you are updating from v0.6.0, you do not need an extra `migrate` run, and your saved device label settings are kept.
- If you are updating from v0.5.0 or earlier, you still need to run `migrate` and choose your label fields again. Read the [update guide](UPGRADE.md) (Korean) first.

## v0.6.0 device label settings

- Choose one to four Device fields to show as device labels, directly on the Room 3D screen. A standard NetBox with no custom fields shows `asset_tag` and `serial` without any setup.
- Device custom fields that exist in your NetBox appear in the list automatically. There is one saved setting for the whole NetBox, and it applies to every user and every Location.
- Identifier search, the quality report, CSV, and device details also follow the fields you choose. See [Device label settings](#device-label-settings) for details.
- If you used the custom field `Asset_Number` in v0.5.0 or earlier, you must select it and save once after updating. A DB migration is also required. Read the [update guide](UPGRADE.md) (Korean) first.

## v0.5.0 placement import and work orders (previous version)

- Preview a CSV/JSON placement file and apply it in one step. Coordinates are top-left coordinates in mm, and the whole scene is validated before anything is applied. You cannot apply a file in read-only mode or when the data could not be read completely.
- Create a work order for planned changes from `변경 비교` (Compare changes), edit its checkboxes and notes in the browser, and export it as CSV or printable HTML. Notes and checks are not saved on the server.
- The existing inventory search, details, quality, contiguous U, and sharing features are kept.

v0.5.0 is a local verification and packaging result. It was not published to GitHub or deployed to production. The local build output is in `dist/v0.5.0/`, and the results are in the [v0.5.0 verification record](VERIFICATION-v0.5.0.md) (Korean).

## v0.4.0 inventory tools (previous release)

- Search Device identifiers by partial match across every Location you can view, and jump to the device's position. The number 0 is supported and surrounding spaces are removed. Rack values are not used. Since v0.6.0, the fields searched follow [Device label settings](#device-label-settings).
- View the selected device's identifiers, IP, model, status, rack, and U details, copy them manually if automatic copying fails, and open the original NetBox page.
- Check for missing or duplicate identifiers and unassigned positions within what you have permission to view, and export a CSV that is protected against formula execution.
- Contiguous free U candidates take into account actual devices, front/rear faces, full depth, 0.5U, reservations, and unsaved virtual plans. Racks that cannot be read completely are excluded.
- Location, rack, and device links check the actual owning Location and your current permissions. A device in a child Location can be shared from the parent and reopened, and unsaved changes are protected.
- Request cancellation and the lifecycle of candidate highlights have been verified. Moving a rack, rotating it, or undoing a change removes the previous candidate highlight.

v0.4.0 record: the local build output is in `dist/v0.4.0/`, and the review evidence is in the [inventory tools review](VERIFICATION-inventory-tools.md).

## Search, status, and U usage

Partial IP search results show the matching IP separately, below the server name and rack name. Server name searches show the list of IPs you can view. When you select a search result that is placed in the room, a yellow highlight and position marker pulse for about 5 seconds and then stay fixed. They are cleared when you select something else, search again, or change the view. With reduced motion enabled, they appear without blinking. For devices that are not drawn in 3D, such as 0U devices, the rack that contains them is highlighted.

- Search the current Location for racks, server names, Primary IPs, interface IPs, and identifiers. Identifiers are the asset tag, serial number, and text or integer custom fields among those chosen in [Device label settings](#device-label-settings). The search is a case-insensitive partial match and ignores spaces before and after the search term. Results show the identifiers that have a value and highlight the one that matched. You can search even when `장비 라벨 표시` (Show device labels) is off. Clicking a result moves to the front of the placed device and highlights it. For racks that are not placed, only the details are shown.
- The device status filter applies to both the list and the 3D devices. Status badges use color and text, and images and original device colors are kept.
- The `U 번호·빈 슬롯` (U numbers and empty slots) option shows front and rear U numbers and guide lines for free U. Reversed U numbering is also supported.
- Used/total U, remaining U, device count, and usage rate are shown above each rack. Below 70% is teal, 70% or more is orange, and 90% or more is red.
- The figures are **based on the devices you can view** and are totals that do not depend on filters. A U used on both front and rear is counted once, and 0U, unplaced, and out-of-range devices are excluded from the U count. Remaining U does not guarantee that a device can be installed. Check front/rear faces, reserved space, and depth separately.
- None of the search and display options change the original NetBox data or the saved layout.

This is a NetBox plugin that links server room dimensions to a Location and lets you place existing racks manually.
It shows rack exteriors, U positions, front/rear mounting, device images, and colors in 3D.

- Repository: https://github.com/redplug/netbox-room-3d
- Installation files: [GitHub Releases](https://github.com/redplug/netbox-room-3d/releases)
- Source/package version: **v0.6.1** · [GitHub Releases](https://github.com/redplug/netbox-room-3d/releases)
- Versions allowed by the package: **NetBox 4.5.x / Python 3.12 or later**. The version actually used for integration testing is **NetBox 4.5.0**.

If the plugin is already installed on your production server, follow the **[guide to updating while keeping existing data](UPGRADE.md)** (Korean).

## Before deploying to production

The commands below download and install v0.6.1 from GitHub Releases. To install from source instead, follow [Installing directly from source](#installing-directly-from-source).

The plugin is added to your existing NetBox. You do not need to create a separate NetBox server.
The `compose.yaml` in this repository is for the sample environment, so do not run it as a replacement for your production NetBox.

1. Check your production NetBox version and its virtual environment path or Docker image tag. Installation is currently blocked on versions other than 4.5.x.
2. Install first in a test environment running the same version as production. Not every patch version other than 4.5.0 has been tested.
3. Back up the existing DB, NetBox configuration, and media. Installation adds DB tables for the plugin.
4. Download `netbox_room_3d-0.6.1-py3-none-any.whl` and `SHA256SUMS` from GitHub Releases.
   For a private repository, you must sign in with a GitHub account that has access.

```sh
# Run on the production Linux host. You can also re-download the same version.
(
  set -eu
  mkdir -p ./room3d-downloads/v0.6.1
  cd ./room3d-downloads/v0.6.1
  gh release download v0.6.1 --repo redplug/netbox-room-3d \
    --pattern 'netbox_room_3d-0.6.1-py3-none-any.whl' --pattern SHA256SUMS \
    --clobber

  # Check that the wheel really exists, then verify it.
  # Checksums for source archives you did not download are skipped.
  test -s netbox_room_3d-0.6.1-py3-none-any.whl
  sha256sum --ignore-missing -c SHA256SUMS

  # Copy to the production plugin package folder only if verification succeeds.
  sudo install -d -m 0755 /opt/netbox/plugin-wheels
  sudo install -m 0644 netbox_room_3d-0.6.1-py3-none-any.whl \
    /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
  cmp netbox_room_3d-0.6.1-py3-none-any.whl \
    /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
)
```

`SHA256SUMS already exists` means that a file with the same name is still there. `--clobber` overwrites only the wheel and checksum file requested this time. `--skip-existing` is not used because it could reuse an old checksum. If verification fails, do not continue with copying or installation.

`/opt/netbox/plugin-wheels/` is a folder for storing wheels. Copying a wheel there does not install it. You must also complete the pip installation in the virtual environment and the static file collection described below. If your NetBox path is different, change the paths in the commands.

The wheel includes the JS/CSS for the 3D screen, so **the production server does not need Node.js or npm**.

## Production deployment A: Linux virtual environment / systemd

The steps below assume that NetBox is installed in `/opt/netbox`. Adjust them to your actual paths and service names.
Copy the downloaded wheel to `/opt/netbox/plugin-wheels/`, then install it in the NetBox virtual environment.

```sh
sudo /opt/netbox/venv/bin/pip install \
  /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
```

Add the plugin to the existing `PLUGINS` list in `/opt/netbox/netbox/netbox/configuration.py`.
Define an empty list first only if there is no existing list. Keep your other plugins.

```python
# PLUGINS = []  # Add only if it is not already declared
PLUGINS += ['netbox_room_3d']
```

```sh
cd /opt/netbox/netbox
sudo /opt/netbox/venv/bin/python manage.py migrate --no-input
sudo /opt/netbox/venv/bin/python manage.py collectstatic --no-input
sudo /opt/netbox/venv/bin/python manage.py check
# Example using the default systemd service names. Use the actual service names in your environment.
sudo systemctl restart netbox netbox-rq
sudo systemctl status netbox netbox-rq --no-pager
```

To make sure the plugin is installed even when a NetBox upgrade recreates the virtual environment,
add the two lines below to `/opt/netbox/local_requirements.txt`. Replace any existing Room 3D entry that points to a version-specific wheel path with these lines, and keep the entries for other plugins.

```text
--find-links /opt/netbox/plugin-wheels
netbox-room-3d
```

After that, just store new wheels in `/opt/netbox/plugin-wheels/`. You do not need to edit `local_requirements.txt` for each version. When the virtual environment is recreated, the latest installable version is chosen from this folder and the configured package index. To update an existing virtual environment right away, follow the installation steps in the update guide below.

## Production deployment B: existing netbox-docker

Put the wheel in `plugin-wheels/` in your existing deployment directory and build a custom image.
If you already have a custom Dockerfile, add the installation steps below to that file so that your other plugins are kept.
Set `NETBOX_IMAGE` to an image with the same NetBox version you are running in production.

```dockerfile
# Dockerfile.room3d
ARG NETBOX_IMAGE
FROM ${NETBOX_IMAGE}
COPY plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl /tmp/
RUN /usr/local/bin/uv pip install --python /opt/netbox/venv/bin/python \
    /tmp/netbox_room_3d-0.6.1-py3-none-any.whl
```

```sh
# Example for a v4.5.0 environment. Do not upgrade your production image by accident.
docker build -f Dockerfile.room3d \
  --build-arg NETBOX_IMAGE=netboxcommunity/netbox:v4.5.0 \
  -t netbox-with-room3d:0.6.1 .
```

In your existing Compose configuration, change `image:` so that the web service (`netbox`) and the worker (`netbox-worker`, plus housekeeping if you use it)
use the same new image. Keep the existing environment variables, DB/Redis, networks,
ports, and media/static file volumes. Also add `netbox_room_3d` to the `PLUGINS` list in your existing `configuration/plugins.py`,
and check that the same configuration is mounted in all related services.

Run the following commands in your existing **production netbox-docker directory**. Apply them during a maintenance window.

```sh
# Assumes a netbox-docker deployment whose entrypoint runs migrations at startup
docker compose up -d
docker compose logs --tail 100 netbox
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py migrate --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py collectstatic --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py check
```

If your Docker image uses an installer other than `uv`, follow that image's method for installing into the virtual environment.
Do not add `DEBUG=True`, `DEVELOPER=True`, or `ROOM3D_DEMO=true` to the configuration.

## Post-installation checks and permissions

1. Sign in to NetBox and open `/plugins/room-3d/`. If `BASE_PATH` is set, append this path after it.
2. Check for the Plugins/Room 3D menu or the Room 3D button on the Location detail page.
3. Select a Location and check that the rack list matches the original NetBox data.
4. Save a layout, reload the page, and check that the positions are kept.
5. Check both a Device Type that has front and rear images and a device that has no images.

Under Admin → Permissions (Object Permissions), grant the permissions below to users or groups.
Existing per-object permission constraints also apply, so the target Locations, racks, and devices must be within the allowed scope.

| Purpose | Permission |
|---|---|
| View inventory | `dcim.view_location`, `dcim.view_rack`, `dcim.view_device`, `dcim.view_devicetype` |
| View saved layouts | `netbox_room_3d.view_roomlayout` |
| Create the first layout | `netbox_room_3d.add_roomlayout` |
| Edit existing layouts | `netbox_room_3d.change_roomlayout` |
| Images attached to individual devices | `extras.view_imageattachment` |
| Change device label settings | `netbox_room_3d.change_labelsettings` (`change` on `Room 3D > Device Label Settings` in the permission screen) |
| View role, tenant, and primary IP label values | `dcim.view_devicerole`, `tenancy.view_tenant`, `ipam.view_ipaddress` |

## Updating / rolling back

**[UPGRADE.md](UPGRADE.md)** (Korean) covers Linux/systemd and Docker updates for existing installations, backups, data comparison, and rollback. v0.6.0 includes the DB migration `0002_labelsettings`, so you must run `migrate` when updating from v0.5.0 or earlier. It does not change existing layout data. Updating from v0.6.0 to v0.6.1 does not need an extra `migrate` run. If you save a grid start position and then save again with an older version, that setting can be lost, so check the rollback precautions.

## Troubleshooting

| Symptom | What to check |
|---|---|
| The menu is missing | Whether the package is installed in the same virtual environment/image, the PLUGINS setting, a restart, and permission to view Locations |
| JS/CSS 404 or a blank screen | collectstatic, static file volume and proxy settings, and browser WebGL support |
| The old top title still appears | Install the new wheel, run collectstatic, then hard-refresh the browser |
| Colors appear instead of images | Whether the Device Type has an image for that face, sign-in status, and the MEDIA_ROOT volume/media proxy |
| The save button is disabled | Whether anything has changed, overlap/boundary errors, and permission to create or edit layouts |
| After an update, labels change to the asset tag or are empty | Until label settings are saved, `asset_tag` and `serial` are shown. Choose the fields to use in [Device label settings](#device-label-settings) and save |
| Save returns 409 | Another editor saved first. Note your changes, then reload |
| Read-only warning | A referenced rack was moved/deleted, or object view permissions are restricted. Ask an administrator to clean up the references |

Official deployment references: [NetBox plugin installation](https://netbox.readthedocs.io/en/stable/plugins/installation/),
[netbox-docker plugin installation](https://github.com/netbox-community/netbox-docker/wiki/Using-Netbox-Plugins).

## Quick preview

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173 to see it. This mode uses a **sample inventory** and
saves layouts in the browser's localStorage. It does not connect to NetBox.

## Local development environment with a real NetBox

The Docker engine must be running. If you use Colima on macOS, start it with `colima start`.

```sh
npm ci
npm run build
docker compose up -d --build
docker compose logs -f netbox
# After the "Starting development server" message appears:
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py seed_room3d_demo
```

Open http://127.0.0.1:18080/plugins/room-3d/.
The local sample account is `room3d-demo` / `room3d-local-demo`.
Compose binds only to localhost, and you must not use this account, configuration, or development server in production.
The sample data command runs only when `ROOM3D_DEMO=true` is set, and it keeps existing layouts.

```sh
# Stop the local services (data volumes are kept)
docker compose stop
```

## Installing directly from source

The current package supports **NetBox 4.5.x**, and the reference test version is **4.5.0**.
To support another version, test migrations, fields, and permissions on that version before changing the supported range.

```sh
npm ci
npm run build
# Install this project in the NetBox virtual environment
pip install /path/to/netbox-plugin
```

Register the plugin in NetBox's configuration.py.

```python
PLUGINS = ['netbox_room_3d']  # Add to your existing plugin list
```

```sh
python manage.py migrate
python manage.py collectstatic --no-input
```

Restart the NetBox processes in the way you normally do. Do not copy `dev/plugins.py` or the Compose configuration
to a production installation. The frontend is bundled in the package, so no CDN access is needed.

## How to use

1. Open the Room 3D menu or the Room 3D button on the Location detail page.
2. Select a Location and set the server room's width, length, height, and grid size.
3. Drag a rack onto the screen or press `＋ 배치` (Place). In top view, drag it into position and fine-tune it with coordinates.
4. Set rotation, locking, dimension corrections, and obstacle block positions. Collisions and out-of-bounds items must be resolved before saving.
5. Select a rack and check the devices inside with the front or rear view.
6. Select a device to set its individual color, its display depth, and the face (front or rear) its attached images are used for.
7. Press `배치 저장` (Save layout) on the right of the Location settings row. `취소` (Cancel) restores the state before saving, and `배치 해제` (Remove from layout) does not delete the NetBox rack.

Coordinates are entered and shown as floor X/Z with a corner of the server room as the origin, using the **top-left corner of the object**. The unit is mm. Internally, center coordinates are still stored for compatibility with existing layouts.
Rotation is 0/90/180/270 degrees clockwise when seen from above. In the default orientation, the front faces +Z.

## Data and permissions

- One RoomLayout is linked to one Location. Room settings, placements, obstacles, and device appearance are saved together as a JSON scene.
- In the MVP, the whole scene is saved in one transaction so that moves and color changes can be reverted together.
  If DB normalization becomes necessary, the scene schema can be migrated to separate models.
- The plugin reads NetBox Rack/Device/DeviceType information and does not modify original mounting positions or assignments.
- View: `dcim.view_location`, `dcim.view_rack`, `dcim.view_device`, `dcim.view_devicetype`, `netbox_room_3d.view_roomlayout`.
- View image attachments: `extras.view_imageattachment`. Edit: `netbox_room_3d.add_roomlayout` / `change_roomlayout`.
- All reads are restricted by NetBox object permissions. If an existing placement is restricted, it is hidden and the whole layout is shown as read-only.
- There is one device label setting for the whole NetBox, saved separately from layouts. Change: `netbox_room_3d.change_labelsettings`.
- PUT validates the login session, CSRF, object edit permission, Location scope, dimensions, collisions, and revision.
- URL: `plugins/room-3d/data/locations/` (list), `…/locations/<id>/` (GET/PUT), `plugins/room-3d/data/label-settings/` (GET/POST).
  These are session-authenticated JSON endpoints for the viewer only, not NetBox's token REST API.
- Images: individual device assignment → Device Type image for that face → individual color → Device Role color.
- If dimensions are not registered, default display dimensions are used and the UI indicates that they are estimates.

## Grid settings

Turn on the floor lines with `격자 표시` (Show grid) at the bottom, and enter an integer from 100 to 5,000 in `한 칸 (mm)` (Cell size (mm)).
In `격자 시작` (Grid start), you can choose the reference corner: `좌상` (top left), `좌하` (bottom left), `우상` (top right), or `우하` (bottom right). Coordinate entry and drag snapping use the top-left corner of the object.
The same spacing applies horizontally and vertically, and existing rack coordinates do not change. Use `배치 저장` (Save layout) to keep the setting.
`격자 맞춤` (Snap to grid) is a separate option that aligns drag coordinates to this spacing.

## Performance improvements

The plugin reuses objects per rack, updates only coordinates while dragging in top view, processes work per frame, and uses a shared texture cache.
The screen height fits the space available below the NetBox menu, and top view shows the front and rear of each rack.
[Improvement plan](PERFORMANCE_PLAN.md) (Korean) · [Measurements and how to reproduce them](PERFORMANCE.md) (Korean)

## Verification

```sh
npm test
npm run build
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py check
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py test netbox_room_3d --keepdb --noinput
```

The server tests use a separate test DB to check permissions, CSRF, range checks, save/restore, collisions, concurrent editing,
image assignment validation, and dimension conversion.

Run the browser integration tests while both the sample preview and the local NetBox are running.
The NetBox tests use the local sample account above and change the placement and colors of sample racks.

```sh
npx playwright install chromium
npm run test:e2e
```

The browser tests check coordinate entry, collision blocking, locking, undo, mouse dragging, restoring after saving,
NetBox's real save API, front and rear image loading, and saving colors.
Screenshots are saved in `artifacts/`.

If you only need the installation file, build a wheel with `uv build --out-dir dist`.
Always run `npm run build` first so that the latest viewer is included.

## Current scope and limitations

- Rectangular server rooms and box-shaped obstacles. Automatic placement, cables, thermal/power analysis, and CAD drawings are excluded.
- 0U devices, devices without a U position, and out-of-range devices appear only in the list. Detailed modeling inside blade chassis is excluded.
- Device depth is estimated from whether the device is full-depth, unless you correct it explicitly.
- Front and rear device images are shown on all racks in 3D/walking mode, and shared textures are cached. Large-scale performance targets must be verified separately with your actual number of racks/devices and browser.
- If another user has made changes first, saving is blocked with HTTP 409 and you are asked to reload.
- If a placed rack is deleted in NetBox or moved to another Location, the existing scene becomes read-only.
  For now, an administrator must clean up the references in that RoomLayout.scene. Automatic cleanup is planned for a later scope.

Official references: [Plugin development](https://netbox.readthedocs.io/en/stable/plugins/development/),
[Racks](https://netbox.readthedocs.io/en/stable/models/dcim/rack/),
[Devices](https://netbox.readthedocs.io/en/stable/models/dcim/device/),
[Device Type images](https://netbox.readthedocs.io/en/stable/models/dcim/devicetype/).

## Walking mode

Select **`워킹 모드`** (Walking mode) at the top to look around the server room from an eye height of about 1.65m.

- **WASD / arrow keys**: move forward, backward, left, and right. **Shift**: move faster
- **Left mouse drag**: look around. **Click a rack or device**: view details
- **`시작 위치`** (Start position): return to the starting point in an empty aisle. **Esc**: exit to the 3D view

Movement stops when you collide with a rack, an obstacle, or the server room boundary. It also stops when focus moves to an input field or another window. Click the screen to take control again. The viewpoint you move to is not saved in the layout data.

## Rack sides and device images

In 3D/walking mode, all device images are shown without selecting a rack. The top view keeps its existing solid colors.
Turn on **`랙 측면 덮개`** (Rack side covers) at the bottom to close the left and right sides of all racks with opaque panels, and turn it off to open them again.

`FRONT · 전면` (Front) and `REAR · 후면` (Rear) are shown at the front and rear of the rack top. The server name is shown on the front of each device.
The top and bottom of devices are gray by default. Turn on **`서버 상·하단 할당 색상`** (Assigned color on server top/bottom) at the bottom to apply each device's configured color (or the role color if none is set) to the top and bottom of all servers. Front and rear images are kept.
The rear of each device shows interface names in a logical grid (not the actual port positions or shapes).
Interfaces are drawn as small ports, up to 8 per row, and an interface to which the server's Primary IPv4/IPv6 is directly assigned is highlighted with a yellow border. It is not highlighted if you do not have permission to view the IP or if the IP is not directly assigned to that interface.
Ports are square, with a maximum side of 0.5U (22.225mm). If there are too many ports for the space, they shrink while staying square.
If there is one Primary IP you can view, it is shown when you hover over any side of the server. If there are two or more, nothing is shown on the server body, and hovering over an interface shows only the Primary IPs linked to that interface.
Interfaces require the `dcim.view_interface` permission and IPs require `ipam.view_ipaddress`, and per-object constraints also apply. Nothing is shown if there is no data or no permission.
Display options apply only to the current browser screen and do not change the layout data or the original NetBox data.
Rack sides are open by default, and this works independently of the transparent frame option. Display options do not change the layout data in the DB.

## Room objects

Choose a type under ROOM OBJECTS on the left and press **`＋ 룸 오브젝트 추가`** (Add room object).
The available types are `기둥` (pillar), `UPS`, `항온항습기` (precision air conditioner), `배터리 캐비닛` (battery cabinet), `책상` (desk), `문` (door), `유리벽` (glass wall), `벽` (wall), and `사용 불가 공간` (unusable space).
The object is placed in an empty position where possible, and you can change its name, coordinates, width, depth, height, and direction on the right.
In top view you can drag objects directly, and their type and direction are kept after you save the layout.
With an object selected, `오브젝트 복사` (Copy object) in the inspector creates a copy in an empty space with the same type, size, and direction.
The default dimensions are examples, so change them to match your actual equipment.

Doors are closed doors and do not open or close. Place them in a separate section between walls.
An unusable space is a box that is blocked throughout, and you cannot go inside it.
Glass walls look transparent, but walking collisions apply to them. Desks also occupy their entire floor area.
Existing pillar data is read as is, and no DB migration is needed.
However, to keep the new types and rotation, you must update the frontend and server code together.
A 0.1.2 server does not save the new types and rotation, so do not save again with the older version after saving new objects.

## Location list filter

Turn on **`랙이 배치된 Location만`** (Only Locations with racks) at the top left to list only Locations that directly contain racks you can view in NetBox.
This does not depend on whether a 3D layout is saved, and a parent Location whose racks are only in child Locations is not included.
Clear the checkbox to return to the full list. The current view does not switch automatically even if it does not match the filter, so unsaved changes are kept.

## Version display

The version is shown in the status bar at the bottom of the app together with the rack and device counts, not as a separate floating badge. The installed version is read from the plugin configuration on the server.

## Layout tools

Open these with the **`배치 도구`** (Layout tools) button to the right of the Location.

- **`다중 선택` (Multi-select) / group move**: Select items in the checklist or with Shift+click in top view. Drag the selected racks/room objects together, or enter X/Z distances in mm. Relative spacing is kept, and the whole operation is rejected if a locked rack is included.
- **`정렬 / 간격` (Align / spacing)**: Select two or more items and align them to the left, right, top, or bottom edge, or apply spacing in horizontal/vertical order. 0mm places them side by side with no gap. If there is a collision or boundary error, nothing is partially applied.
- **`반복 복사` (Repeat copy)**: Select one room object and set the direction, number of copies to add, and edge-to-edge spacing. This does not duplicate NetBox racks/devices. The limit of 200 room objects still applies.
- **`거리 측정` (Measure distance)**: Shows the clearance from the first selected item to the walls and the shortest edge-to-edge distance between two selected items. It is not the center-to-center distance.
- **`저장 이력` (Save history) / restore**: Keeps up to 20 layouts from before each save to the server (about 8MB in total; the oldest entries are removed first when the limit is exceeded). Only entries valid for your current permissions and inventory are shown. Restoring loads the layout into the editor, and you must press **`배치 저장`** (Save layout) to confirm it. You can cancel it with undo. History from before the update is not created automatically.
- **PNG/PDF**: Downloads a floor plan of the current layout with names, dimensions, and front directions. Unsaved changes are included. The PDF is a one-page raster image and does not support text search or vectors for CAD editing.

Read-only users cannot change the layout, but they can measure distances for items they can view and export drawings. Save history does not replace DB backups. See the [v0.3.2 review record](VERIFICATION-v0.3.2.md) (Korean).

## Automatic overlap fix and automatic push-back

- **`겹침 자동 수정`** (Fix overlaps automatically) at the top: resolves all overlaps in the current Location at once. Locked racks stay fixed, and the other items are moved, in saved order, to nearby empty space along an axis. Check the result and press **`배치 저장`** (Save layout) to confirm it. You can cancel it in one step with **`되돌리기`** (Undo).
- **`겹침 자동 밀림`** (Push back on overlap) is on by default. It applies to dragging racks/room objects, entering coordinates, floor dimensions, or rotation, placing new racks, and group moves in the layout tools. Only the item being moved backs away, opposite to the direction it came from. Existing items around it are not pushed.
- If the opposite side is blocked by the room boundary or another obstacle, nearby empty space along another axis is used. Multi-selected items move together and keep their relative spacing. Resolving collisions takes priority over grid snapping, so the final coordinates can be off the grid.
- Locked racks are not moved. If locked racks overlap each other or no valid space is found, the existing layout is kept with nothing partially applied, and you are notified. Room size, device height, and invalid dimensions are not changed automatically.
- With automatic push-back off, you can edit coordinates and single drags manually, but you cannot save an overlapping state. Refreshing the page turns automatic push-back on again. Alignment, spacing, and repeat copy still use the existing collision check and are cancelled entirely if they fail.
- The automatic fix is a limited search along the axes. It does not optimize the whole space or find paths around obstacles. If it fails, move some items manually and try again.

There are no DB changes, and existing layouts are not saved again automatically. Read-only users cannot use these two editing features.

## Reserved capacity and virtual expansion

In `운영 도구` (Operations tools), use the `예약·용량` (Reservations and capacity), `설치 후보` (Installation candidates), and `가상 증설` (Virtual expansion) tabs in order.

1. In `예약·용량` (Reservations and capacity), check each rack's actual used U, reserved U, available front and rear U, and largest contiguous free space. Reservations occupy both faces regardless of their status.
2. In `설치 후보` (Installation candidates), choose a Device Type you can view and a mounting face. Select a candidate rack and an available starting U to highlight that rack. Racks that are not placed in 3D are also listed.
3. In `가상 증설` (Virtual expansion), add devices, change their rack, starting U, and mounting face, or delete them. Virtual devices are shown in teal to distinguish them from actual devices. Conflicts are shown as errors.
4. Save the layout or save a layout plan to keep the virtual devices with it. After you reconnect or load a layout plan, capacity before and after the expansion is recalculated. If actual devices or reservations change, plans are checked again on save, so you must fix any that conflict.

- Candidates are recommended by U space only. They do not replace checks of power, weight, measured depth, or cable routes.
- View permissions for `dcim.view_rack`, `dcim.view_device`, `dcim.view_devicetype`, and `dcim.view_rackreservation` and per-object constraints are applied. If you cannot view all of a rack's actual devices, types, and reservations, that rack is shown as not calculable and is excluded from recommendations.
- Calculation requests do not modify actual NetBox devices or reservations. Saving a layout or layout plan requires the existing Room 3D edit permission.
- Virtual devices are stored in the layout's `planned_devices`. 0.5U increments, front/rear faces, full-depth devices, reversed U numbering, and changes to the starting U are supported. If existing data does not have this field, it is treated as an empty list.
- Check reservations through the link to the original reservation object. Demo mode uses sample reservations and sample Device Types, which are separate from the real NetBox inventory.

## Device label settings

In `장비 라벨 설정` (Device label settings) on the toolbar, choose the fields to show on the front and rear of devices. If no setting is saved, `asset_tag` (asset tag) and `serial` (serial number) are shown.

1. Check one to four fields and set their order with `↑` and `↓`. The 3D screen shows a preview immediately, even before you save.
2. Press `저장` (Save) to apply the setting to the whole NetBox. Other users see the new setting when they reload the screen.
3. If you press `취소` (Cancel), close the panel without saving, or change the Location, the saved setting is restored.

| Category | Fields you can choose |
|---|---|
| Built-in fields (always shown) | `자산 태그` (Asset tag), `시리얼 번호` (Serial number), `이름` (Name), `설명` (Description), `상태` (Status), `모델` (Model), `역할` (Role), `테넌트` (Tenant), `기본 IP` (Primary IP) |
| Device custom fields (added automatically) | text, longtext, integer, decimal, boolean, date, datetime, url, select, multiselect types. object, multiobject, and json types are excluded |

- Custom fields are shown with the Label set in NetBox, or with the field name if there is no Label.
- Identifier search and the quality report's missing/duplicate checks apply only to the asset tag, serial number, and text or integer custom fields among the chosen fields. Other fields appear only in labels, device details, and CSV.
- Empty values and values that contain only spaces do not create a label. The number `0` is shown.
- Values for models, roles, tenants, and IPs that you do not have permission to view are left blank.
- Changing the setting requires the `netbox_room_3d.change_labelsettings` permission. Without it, the panel is read-only.
- If a chosen custom field is deleted in NetBox, that field is skipped. If no fields remain, the defaults are used again.
- The `장비 라벨 표시` (Show device labels) checkbox at the bottom turns all labels on or off on your screen only. Label settings and turning labels on or off do not change the original devices or the saved layout data.

Example: if you manage asset numbers in the custom field `Asset_Number`, choose that field and `시리얼 번호` (Serial number) in the list and save.

## Walking mode viewpoint height

In walking mode, `E` or `Page Up` moves up, and `Q` or `Page Down` moves down. Hold `Shift` as well to move faster. The `높이 +` (Height +) and `높이 -` (Height -) buttons at the bottom right of the screen adjust the height by 0.25m at a time and show the current height. The viewpoint height is limited to between 0.20m above the floor and 0.10m below the ceiling. The existing horizontal collision checks for walls and devices still apply. The height is kept when you change display options, and the original layout data is not modified. Restarting walking mode or pressing the `시작 위치` (Start position) button returns to the default viewpoint.

# 한국어

## v0.6.1 영어 README

- README를 한국어와 함께 영어로도 제공합니다. GitHub Releases의 wheel(패키지 설명)과 소스 패키지(`.tar.gz`) 모두에 두 언어가 들어 있습니다. v0.6.0에서 바뀐 기능은 없습니다.
- 새 DB 마이그레이션은 없습니다. v0.6.0에서 업데이트할 때는 `migrate`를 추가로 실행할 필요가 없으며, 저장한 장비 라벨 설정도 그대로 유지됩니다.
- v0.5.0 이하에서 업데이트할 때는 여전히 `migrate`를 실행하고 라벨 항목을 다시 골라야 합니다. [업데이트 안내](UPGRADE.md)를 먼저 확인하세요.

## v0.6.0 장비 라벨 설정

- 장비 라벨로 표시할 Device 항목을 Room 3D 화면에서 1~4개 고릅니다. 커스텀 필드가 없는 기본 NetBox에서도 설정 없이 `asset_tag`와 `serial`을 표시합니다.
- 그 NetBox에 있는 Device 커스텀 필드가 선택 목록에 자동으로 나옵니다. 저장한 설정은 NetBox 전체에 하나이며 모든 사용자와 Location에 적용됩니다.
- 식별자 검색, 품질 리포트, CSV, 장비 상세도 고른 항목을 따라갑니다. 자세한 내용은 [장비 라벨 설정](#장비-라벨-설정)을 확인하세요.
- v0.5.0 이하에서 커스텀 필드 `Asset_Number`를 사용했다면 업데이트 후 한 번 직접 골라 저장해야 합니다. DB 마이그레이션도 필요합니다. [업데이트 안내](UPGRADE.md)를 먼저 확인하세요.

## v0.5.0 배치 가져오기와 작업 지시서 (이전 버전)

- CSV/JSON 배치 파일을 미리보고 한 번에 적용합니다. mm 단위 좌상단 좌표를 사용하며 적용 전 전체 장면 검증을 수행합니다. 읽기 전용·불완전 조회에서는 적용할 수 없습니다.
- 변경 비교에서 계획 변경 작업 지시서를 만들고 브라우저 안에서 확인 체크와 메모를 편집해 CSV/인쇄용 HTML로 내보냅니다. 메모와 체크는 서버에 저장되지 않습니다.
- 기존 인벤토리 검색·상세·품질·연속 U·공유 기능을 유지합니다.

v0.5.0은 로컬 검증/패키징 결과입니다. GitHub 게시와 운영 배포는 수행하지 않았습니다. 로컬 산출물은 `dist/v0.5.0/`, 실행 결과는 [v0.5.0 검증 기록](VERIFICATION-v0.5.0.md)입니다.

## v0.4.0 인벤토리 도구 (이전 릴리스)

- 모든 조회 가능 Location에서 Device 식별자를 부분 검색하고 위치로 이동합니다. 숫자 0과 공백 제거를 지원하며 Rack 값은 사용하지 않습니다. 검색 대상은 v0.6.0부터 [장비 라벨 설정](#장비-라벨-설정)을 따릅니다.
- 선택 장비의 식별정보·IP·모델·상태·랙·U 상세, 복사 실패 시 수동 복사, NetBox 원본 링크를 제공합니다.
- 조회 권한 범위의 누락·중복 식별정보와 미할당 위치를 점검하고 수식 실행을 방지한 CSV를 내보냅니다.
- 연속 빈 U 후보는 실제 장비, 전후면·전체 깊이·0.5U, 예약 및 저장 전 가상 계획을 반영합니다. 조회가 불완전한 랙은 제외합니다.
- Location/랙/장비 링크는 실제 소속 Location과 현재 권한을 확인합니다. 부모에서 하위 장비를 공유해도 재열기할 수 있으며 저장 전 변경을 보호합니다.
- 요청 취소와 후보 강조 수명주기를 검증했습니다. 랙을 이동하거나 회전·되돌리기하면 이전 후보 강조를 제거합니다.

v0.4.0 기록: 로컬 산출물은 `dist/v0.4.0/`, 검수 근거는 [인벤토리 도구 검수](VERIFICATION-inventory-tools.md)입니다.

## 검색·상태·U 사용 현황

IP 부분 검색 결과에는 일치 IP를 서버명·랙명 아래 별도로 표시합니다. 서버명 검색에서는 조회 가능한 IP 목록을 표시합니다. 배치된 검색 결과를 선택하면 노란 강조와 위치 표지가 약 5초간 맥동한 뒤 고정됩니다. 다른 선택·검색·화면 변경 시 해제됩니다. 동작 줄이기 설정에서는 점멸 없이 표시합니다. 0U 등 3D로 표시되지 않는 장비는 소속 랙을 강조합니다.

- 현재 Location의 랙·서버명·Primary IP 및 인터페이스 IP·식별자를 검색합니다. 식별자는 [장비 라벨 설정](#장비-라벨-설정)에서 고른 항목 중 자산 태그, 시리얼 번호, 텍스트·정수 커스텀 필드입니다. 대소문자를 구분하지 않는 부분 검색이며 검색어 앞뒤 공백을 무시합니다. 결과에는 값이 있는 식별자를 표시하고 일치한 값을 강조합니다. `장비 라벨 표시`를 꺼도 검색할 수 있습니다. 검색 결과를 클릭하면 배치된 장비의 전면으로 이동하고 강조합니다. 미배치 랙은 상세만 표시합니다.
- 장비 상태 필터는 목록과 3D 장비에 함께 적용합니다. 상태 배지는 색상과 텍스트로 표시하며 이미지와 원래 장비 색상은 유지합니다.
- U 번호·빈 슬롯 옵션은 전·후면 번호와 빈 U 안내선을 표시합니다. 역방향 U 번호도 반영합니다.
- 랙 위에 사용/전체 U, 잔여 U, 장비 수, 사용률을 표시합니다. 70% 미만은 청록, 70% 이상 주황, 90% 이상 빨강입니다.
- 수치는 **조회 가능한 장비 기준**이며 필터와 무관한 전체 수치입니다. 전·후면 중복 U는 한 번만 집계하고 0U·미배치·범위 초과 장비는 U 집계에서 제외합니다. 잔여 U는 설치 가능 여부를 보장하지 않으며 전·후면, 예약 공간, 깊이를 별도로 확인하세요.
- 모든 검색·표시 옵션은 NetBox 원본과 저장된 배치를 변경하지 않습니다.

Location에 서버실 크기를 연결하고 기존 랙을 수동 배치하는 NetBox 플러그인입니다.
랙 외형, U 위치, 전면/후면 장착, 장비 이미지와 색상을 3D로 표시합니다.

- 저장소: https://github.com/redplug/netbox-room-3d
- 설치 파일: [GitHub Releases](https://github.com/redplug/netbox-room-3d/releases)
- 소스/패키지 버전: **v0.6.1** · [GitHub Releases](https://github.com/redplug/netbox-room-3d/releases)
- 패키지 허용 범위: **NetBox 4.5.x / Python 3.12 이상**. 실제 통합 검증 버전은 **NetBox 4.5.0**입니다.

이미 설치된 운영 서버는 **[기존 데이터 유지 업데이트 가이드](UPGRADE.md)**를 따르세요.

## 운영 서버 배포 전 확인

아래 명령은 GitHub Releases에서 v0.6.1을 내려받아 설치합니다. 소스로 설치하려면 [소스에서 직접 설치](#소스에서-직접-설치)를 따르세요.

기존 NetBox에 플러그인을 추가하는 방식입니다. 별도 NetBox 서버를 만들 필요가 없습니다.
이 저장소의 `compose.yaml`은 샘플용이므로 운영 NetBox를 대체하는 용도로 실행하지 마세요.

1. 운영 NetBox 버전, 가상환경 경로 또는 Docker 이미지 태그를 확인합니다. 4.5.x 이외 버전은 현재 설치를 차단합니다.
2. 운영과 동일한 버전의 검증 환경에서 먼저 설치합니다. 4.5.0 이외의 패치 버전까지 모두 테스트한 것은 아닙니다.
3. 기존 DB, NetBox 설정 및 미디어를 백업합니다. 설치 시 플러그인용 DB 테이블이 추가됩니다.
4. GitHub Releases에서 `netbox_room_3d-0.6.1-py3-none-any.whl`과 `SHA256SUMS`를 다운로드합니다.
   비공개 저장소는 권한이 있는 GitHub 계정으로 로그인해야 합니다.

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


wheel에는 3D 화면의 JS/CSS가 포함되어 **운영 서버에 Node.js나 npm이 필요하지 않습니다**.

## 운영 배포 A: Linux 가상환경 / systemd

아래는 NetBox가 `/opt/netbox`에 설치된 경우입니다. 실제 경로와 서비스 이름에 맞춰 실행하세요.
다운로드한 wheel을 `/opt/netbox/plugin-wheels/`에 복사한 뒤 NetBox 가상환경에 설치합니다.

```sh
sudo /opt/netbox/venv/bin/pip install \
  /opt/netbox/plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl
```

`/opt/netbox/netbox/netbox/configuration.py`의 기존 `PLUGINS` 목록에 추가합니다.
기존 목록이 없을 때만 빈 목록을 먼저 정의하세요. 다른 플러그인은 유지합니다.

```python
# PLUGINS = []  # 기존 선언이 없는 경우에만 추가
PLUGINS += ['netbox_room_3d']
```

```sh
cd /opt/netbox/netbox
sudo /opt/netbox/venv/bin/python manage.py migrate --no-input
sudo /opt/netbox/venv/bin/python manage.py collectstatic --no-input
sudo /opt/netbox/venv/bin/python manage.py check
# 기본 systemd 서비스 이름 예시. 설치 환경의 실제 서비스 이름을 사용합니다.
sudo systemctl restart netbox netbox-rq
sudo systemctl status netbox netbox-rq --no-pager
```

NetBox 업그레이드 때 가상환경이 재생성되어도 플러그인이 설치되도록
`/opt/netbox/local_requirements.txt`에 아래 두 줄을 추가합니다. 기존 Room 3D의 버전별 wheel 경로 항목은 이 설정으로 교체하고 다른 플러그인 항목은 유지합니다.

```text
--find-links /opt/netbox/plugin-wheels
netbox-room-3d
```

이후 새 wheel은 `/opt/netbox/plugin-wheels/`에 보관하면 됩니다. `local_requirements.txt`는 버전마다 수정하지 않아도 됩니다. 가상환경 재생성 시 이 폴더와 설정된 패키지 인덱스에서 설치 가능한 최신 버전을 선택합니다. 기존 가상환경의 즉시 업데이트는 아래 업데이트 가이드의 설치 절차를 따르세요.

## 운영 배포 B: 기존 netbox-docker

기존 배포 디렉터리의 `plugin-wheels/`에 wheel을 넣고 커스텀 이미지를 빌드합니다.
기존에 커스텀 Dockerfile이 있으면 아래 설치 단계를 그 파일에 추가하여 다른 플러그인을 유지하세요.
`NETBOX_IMAGE`는 현재 운영 중인 것과 같은 NetBox 버전의 이미지로 지정합니다.

```dockerfile
# Dockerfile.room3d
ARG NETBOX_IMAGE
FROM ${NETBOX_IMAGE}
COPY plugin-wheels/netbox_room_3d-0.6.1-py3-none-any.whl /tmp/
RUN /usr/local/bin/uv pip install --python /opt/netbox/venv/bin/python \
    /tmp/netbox_room_3d-0.6.1-py3-none-any.whl
```

```sh
# v4.5.0 환경 예시. 운영 이미지를 의도치 않게 업그레이드하지 마세요.
docker build -f Dockerfile.room3d \
  --build-arg NETBOX_IMAGE=netboxcommunity/netbox:v4.5.0 \
  -t netbox-with-room3d:0.6.1 .
```

기존 Compose 설정에서 웹(`netbox`)과 작업자(`netbox-worker`, 사용 중이면 housekeeping 포함)가
동일한 새 이미지를 사용하도록 `image:`를 변경합니다. 기존 환경 변수, DB/Redis, 네트워크,
포트, 미디어/정적 파일 볼륨은 유지합니다. 기존 `configuration/plugins.py`의 `PLUGINS` 목록에도
`netbox_room_3d`를 추가하고 모든 관련 서비스에 같은 설정이 마운트되는지 확인합니다.

다음 명령은 기존 **운영 netbox-docker 디렉터리**에서 실행합니다. 유지보수 시간에 적용하세요.

```sh
# 기존 entrypoint가 기동 시 마이그레이션을 수행하는 netbox-docker 배포 기준
docker compose up -d
docker compose logs --tail 100 netbox
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py migrate --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py collectstatic --no-input
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py check
```

사용 중인 Docker 이미지가 `uv` 대신 다른 설치 도구를 쓰는 경우 해당 이미지의 가상환경 설치 방법을 따릅니다.
설정에 `DEBUG=True`, `DEVELOPER=True`, `ROOM3D_DEMO=true`를 추가하지 않습니다.

## 설치 후 확인과 권한

1. NetBox에 로그인하고 `/plugins/room-3d/`에 접속합니다. `BASE_PATH`가 설정된 경우 그 경로 뒤에 붙입니다.
2. Plugins/Room 3D 메뉴 또는 Location 상세의 Room 3D 버튼을 확인합니다.
3. Location을 선택하고 랙 목록이 원본 NetBox와 일치하는지 확인합니다.
4. 레이아웃을 저장하고 페이지를 다시 불러와 위치가 유지되는지 확인합니다.
5. 전면·후면 이미지가 있는 Device Type과 이미지가 없는 장비를 각각 확인합니다.

관리자 → 권한(Object Permissions)에서 사용자 또는 그룹에 아래 권한을 부여합니다.
기존 객체별 권한 제한도 적용되므로 대상 Location/랙/장비가 허용 범위에 포함되어야 합니다.

| 용도 | 권한 |
|---|---|
| 인벤토리 조회 | `dcim.view_location`, `dcim.view_rack`, `dcim.view_device`, `dcim.view_devicetype` |
| 저장된 레이아웃 조회 | `netbox_room_3d.view_roomlayout` |
| 최초 레이아웃 생성 | `netbox_room_3d.add_roomlayout` |
| 기존 레이아웃 편집 | `netbox_room_3d.change_roomlayout` |
| 개별 장비 첨부 이미지 | `extras.view_imageattachment` |
| 장비 라벨 설정 변경 | `netbox_room_3d.change_labelsettings` (권한 화면의 `Room 3D > Device Label Settings`에 `change`) |
| 역할·테넌트·기본 IP 라벨 값 조회 | `dcim.view_devicerole`, `tenancy.view_tenant`, `ipam.view_ipaddress` |

## 업데이트 / 되돌리기

**[UPGRADE.md](UPGRADE.md)**에 기존 설치의 Linux/systemd·Docker 업데이트, 백업, 데이터 비교 및 롤백 절차를 정리했습니다. v0.6.0에는 DB 마이그레이션 `0002_labelsettings`가 있어 v0.5.0 이하에서 업데이트할 때 `migrate` 실행이 필요합니다. 기존 레이아웃 데이터는 바꾸지 않습니다. v0.6.0에서 v0.6.1로 업데이트할 때는 `migrate`를 추가로 실행할 필요가 없습니다. 격자 시작 위치를 저장한 뒤 구버전에서 재저장하면 해당 설정이 사라질 수 있으므로 롤백 주의사항을 확인하세요.

## 문제 해결

| 증상 | 확인할 항목 |
|---|---|
| 메뉴가 없음 | 동일 가상환경/이미지에 패키지가 설치됐는지, PLUGINS 설정, 재시작, Location 조회 권한 |
| JS/CSS 404 또는 빈 화면 | collectstatic, 정적 파일 볼륨 및 프록시 설정, 브라우저 WebGL 지원 |
| 이전 상단 제목이 계속 보임 | 새 wheel 설치 및 collectstatic 후 브라우저 강력 새로고침 |
| 이미지가 색상으로 보임 | Device Type의 해당 면 이미지 등록, 인증 상태, MEDIA_ROOT 볼륨/미디어 프록시 |
| 저장 버튼 비활성 | 변경 여부, 겹침/경계 오류, 레이아웃 생성·편집 권한 |
| 업데이트 후 라벨이 자산 태그로 바뀌거나 비어 있음 | 라벨 설정을 저장하기 전에는 `asset_tag`와 `serial`을 표시함. [장비 라벨 설정](#장비-라벨-설정)에서 사용할 항목을 골라 저장 |
| 저장 409 | 다른 편집자가 먼저 저장함. 변경사항을 기록한 뒤 다시 불러오기 |
| 읽기 전용 경고 | 참조 랙 이동/삭제 또는 객체 조회 권한 제한. 관리자에게 참조 정리 요청 |

공식 배포 참고: [NetBox 플러그인 설치](https://netbox.readthedocs.io/en/stable/plugins/installation/),
[netbox-docker 플러그인 설치](https://github.com/netbox-community/netbox-docker/wiki/Using-Netbox-Plugins).

## 빠른 미리보기

```sh
npm ci
npm run dev
```

http://127.0.0.1:5173 에서 확인합니다. 이 모드는 **샘플 인벤토리**이며,
레이아웃을 브라우저 localStorage에 저장합니다. NetBox와 연결하지 않습니다.

## 실제 NetBox 로컬 개발 환경

Docker 엔진이 실행 중이어야 합니다. macOS Colima 사용 시 `colima start`로 시작합니다.

```sh
npm ci
npm run build
docker compose up -d --build
docker compose logs -f netbox
# Starting development server 메시지가 나온 뒤:
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py seed_room3d_demo
```

http://127.0.0.1:18080/plugins/room-3d/ 에 접속합니다.
로컬 샘플 계정은 `room3d-demo` / `room3d-local-demo`입니다.
Compose는 localhost에만 바인딩하며, 이 계정·설정·개발 서버를 운영에 사용하면 안 됩니다.
샘플 데이터 명령은 `ROOM3D_DEMO=true` 환경에서만 실행되고 기존 레이아웃은 보존합니다.

```sh
# 로컬 서비스 종료 (데이터 볼륨 보존)
docker compose stop
```

## 소스에서 직접 설치

현재 패키지의 지원 버전 범위는 **NetBox 4.5.x**, 기준 테스트 버전은 **4.5.0**입니다.
다른 버전은 해당 버전에서 마이그레이션·필드·권한 테스트 후 지원 범위를 변경해야 합니다.

```sh
npm ci
npm run build
# NetBox 가상환경에서 이 프로젝트 설치
pip install /path/to/netbox-plugin
```

NetBox의 configuration.py에 등록합니다.

```python
PLUGINS = ['netbox_room_3d']  # 기존 플러그인 목록에 추가
```

```sh
python manage.py migrate
python manage.py collectstatic --no-input
```

사용 중인 방식으로 NetBox 프로세스를 재시작합니다. `dev/plugins.py`와 Compose 설정은
운영 설치에 복사하지 않습니다. 프런트엔드는 패키지 안에 번들되어 CDN 접속이 필요 없습니다.

## 사용 흐름

1. Room 3D 메뉴 또는 Location 상세의 Room 3D 버튼을 엽니다.
2. Location을 선택하고 서버실 가로·세로·높이·격자 크기를 설정합니다.
3. 랙을 화면에 끌어놓거나 `배치`를 누릅니다. 평면 모드에서 위치를 드래그하고 좌표로 미세 조정합니다.
4. 회전·잠금·치수 보정, 장애물 블록 위치를 설정합니다. 충돌·경계 초과는 저장 전에 해결해야 합니다.
5. 랙을 선택하고 전면/후면 보기로 내부 장비를 확인합니다.
6. 장비를 선택해 개별 색상, 표시 깊이, 해당 장비의 첨부 이미지 방향을 지정합니다.
7. Location 설정 줄 오른쪽의 `배치 저장`을 누릅니다. `취소`는 저장 전 상태를 복원하며, `배치 해제`는 NetBox 랙을 삭제하지 않습니다.

좌표 입력과 표시는 서버실 모서리를 원점으로 한 바닥 X/Z, **오브젝트 좌측 상단 좌표**입니다. 단위는 mm이며 내부 저장 좌표는 기존 레이아웃 호환을 위해 중심 좌표를 유지합니다.
회전은 위에서 볼 때 시계 방향 0/90/180/270도입니다. 기본 방향에서 전면은 +Z입니다.

## 데이터 및 권한

- RoomLayout 하나가 Location 하나에 연결됩니다. 공간 설정, 배치, 장애물, 장비 표현을 JSON 장면으로 함께 저장합니다.
- MVP에서는 장면 전체를 한 트랜잭션으로 저장해 이동·색상 변경을 함께 되돌릴 수 있도록 했습니다.
  DB 정규화가 필요해지면 장면 스키마를 개별 모델로 마이그레이션할 수 있습니다.
- NetBox의 Rack/Device/DeviceType 정보를 조회하고 원본 장착 위치나 소속은 수정하지 않습니다.
- 조회: `dcim.view_location`, `dcim.view_rack`, `dcim.view_device`, `dcim.view_devicetype`, `netbox_room_3d.view_roomlayout`.
- 이미지 첨부 조회: `extras.view_imageattachment`. 편집: `netbox_room_3d.add_roomlayout` / `change_roomlayout`.
- 모든 조회는 NetBox 객체 권한으로 제한합니다. 제한된 기존 배치가 있으면 숨기고 레이아웃 전체를 읽기 전용으로 표시합니다.
- 장비 라벨 설정은 NetBox 전체에 하나이며 레이아웃과 따로 저장합니다. 변경: `netbox_room_3d.change_labelsettings`.
- PUT은 로그인 세션·CSRF·객체 편집 권한·Location 범위·치수·충돌·revision을 검증합니다.
- URL: `plugins/room-3d/data/locations/` (목록), `…/locations/<id>/` (GET/PUT), `plugins/room-3d/data/label-settings/` (GET/POST).
  이는 뷰어 전용 세션 인증 JSON 엔드포인트이며 NetBox의 토큰 REST API는 아닙니다.
- 이미지: 개별 장비 지정 → Device Type 해당 면 이미지 → 개별 색상 → Device Role 색상.
- 치수 미등록 시 기본 표시 치수로 보완하며 UI에 추정값임을 표시합니다.

## 격자 설정

하단 `격자 표시`로 바닥 선을 켜고, `한 칸 (mm)`에 100~5,000 정수를 입력합니다.
`격자 시작`에서 좌상·좌하·우상·우하 중 기준 모서리를 선택할 수 있습니다. 좌표 입력과 드래그 격자 맞춤은 오브젝트 좌측 상단을 기준으로 합니다.
가로·세로에 같은 간격이 적용되며 기존 랙 좌표는 바뀌지 않습니다. `배치 저장`으로 설정을 유지합니다.
`격자 맞춤`은 드래그 좌표를 이 간격에 맞추는 별도 옵션입니다.

## 성능 개선

랙별 객체 재사용, 평면 드래그 좌표 전용 갱신, 프레임 단위 처리, 공유 텍스처 캐시를 적용했습니다.
화면 높이는 NetBox 메뉴 아래의 사용 가능한 공간에 맞추며, 평면에 랙 전·후면을 표시합니다.
[개선 계획](PERFORMANCE_PLAN.md) · [측정 결과와 재현 방법](PERFORMANCE.md)

## 검증

```sh
npm test
npm run build
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py check
docker compose exec netbox /opt/netbox/venv/bin/python /opt/netbox/netbox/manage.py test netbox_room_3d --keepdb --noinput
```

서버 테스트는 별도 테스트 DB에서 권한, CSRF, 범위 검사, 저장/복원, 충돌, 동시 편집,
이미지 지정 검증 및 치수 변환을 확인합니다.

샘플 미리보기와 로컬 NetBox가 모두 실행 중인 상태에서 브라우저 통합 테스트를 실행합니다.
NetBox 테스트는 위의 로컬 샘플 계정을 사용하며 샘플 랙의 배치·색상을 변경합니다.

```sh
npx playwright install chromium
npm run test:e2e
```

브라우저 테스트는 좌표 입력, 충돌 차단, 잠금, 되돌리기, 마우스 드래그, 저장 후 복원,
NetBox의 실제 저장 API와 전면·후면 이미지 로딩 및 색상 저장을 확인합니다.
스크린샷은 `artifacts/`에 저장됩니다.

설치 파일만 필요한 경우 `uv build --out-dir dist`로 wheel을 생성합니다.
반드시 `npm run build`를 먼저 실행해 최신 뷰어를 포함하세요.

## 현재 범위와 제한

- 직사각형 서버실 + 직육면체 장애물. 자동 배치·케이블·열/전력 해석·CAD 도면은 제외합니다.
- 0U, U 위치 없음, 범위 초과 장비는 목록에만 표시합니다. 블레이드 내부 세부 모델링은 제외합니다.
- 장비 깊이는 명시적으로 보정하지 않으면 full-depth 여부로 추정합니다.
- 장비 전면·후면 이미지는 3D/워킹 모드에서 모든 랙에 표시하고 공유 텍스처를 캐시합니다. 대규모 성능 목표는 실제 랙/장비 수와 브라우저에서 별도 검증해야 합니다.
- 저장 뒤 다른 사용자가 먼저 수정한 경우 HTTP 409로 차단하고 다시 불러오도록 안내합니다.
- NetBox에서 배치된 랙을 삭제·다른 Location으로 이동하면 기존 장면은 읽기 전용이 됩니다.
  현재는 관리자가 해당 RoomLayout.scene 참조를 정리해야 합니다. 자동 정리는 후속 범위입니다.

공식 참고: [플러그인 개발](https://netbox.readthedocs.io/en/stable/plugins/development/),
[랙](https://netbox.readthedocs.io/en/stable/models/dcim/rack/),
[장비](https://netbox.readthedocs.io/en/stable/models/dcim/device/),
[Device Type 이미지](https://netbox.readthedocs.io/en/stable/models/dcim/devicetype/).

## 워킹 모드

상단 **워킹 모드**를 선택하면 서버실 안을 눈높이 약 1.65m에서 살펴볼 수 있습니다.

- **WASD / 방향키**: 앞뒤·좌우 이동, **Shift**: 빠르게 이동
- **마우스 왼쪽 드래그**: 둘러보기, **랙·장비 클릭**: 상세 확인
- **시작 위치**: 빈 통로의 시작 지점으로 복귀, **Esc**: 3D 보기로 종료

랙·장애물과 서버실 경계에 충돌하면 이동이 멈춥니다. 입력 필드나 다른 창으로 포커스를 옮기면 이동도 멈추며, 화면을 클릭하면 다시 조작할 수 있습니다. 이동한 시점은 배치 데이터에 저장되지 않습니다.

## 랙 측면과 장비 이미지

장비 이미지는 3D/워킹 모드에서 랙 선택 없이 모두 표시됩니다. 평면 배치는 기존 단색 표시를 유지합니다.
하단 **랙 측면 덮개**를 켜면 모든 랙의 좌우 측면을 불투명 패널로 막고, 끄면 다시 엽니다.

랙 상단 앞/뒤에 `FRONT · 전면`과 `REAR · 후면`이 표시됩니다. 장비 전면에는 서버명이 표시됩니다.
장비 상·하단은 기본 회색이며, 하단 **서버 상·하단 할당 색상**을 켜면 모든 서버의 상·하단에 장비별 설정 색상(없으면 역할 색상)을 적용합니다. 전·후면 이미지는 유지됩니다.
장비 후면에는 인터페이스 이름을 논리적인 격자로 표시합니다(실제 포트 위치/형상은 아님).
인터페이스는 작은 포트 크기로 한 줄에 최대 8개씩 표시하며, 서버의 Primary IPv4/IPv6가 직접 할당된 인터페이스는 노란 테두리로 강조합니다. IP 조회 권한이 없거나 해당 인터페이스에 직접 할당되지 않은 경우 강조하지 않습니다.
포트는 정사각형이며 최대 한 변 0.5U(22.225mm)입니다. 포트가 많아 공간이 부족하면 정사각형 비율을 유지하면서 축소합니다.
조회 가능한 Primary IP가 1개이면 서버의 어느 면에 마우스를 올려도 표시됩니다. 2개 이상이면 서버 본체에서는 표시하지 않고 해당 인터페이스 위에서 그 인터페이스에 연결된 Primary IP만 표시합니다.
인터페이스에는 `dcim.view_interface`, IP에는 `ipam.view_ipaddress` 권한이 필요하며 객체별 제한도 적용됩니다. 데이터가 없거나 권한이 없으면 표시하지 않습니다.
표시 옵션은 현재 브라우저 화면에만 적용되며 배치 데이터나 NetBox 원본을 변경하지 않습니다.
기본값은 열린 상태이며, 투명 프레임 옵션과 독립적으로 동작합니다. 화면 표시 옵션으로 DB 배치 데이터는 바꾸지 않습니다.

## 룸 오브젝트

왼쪽 ROOM OBJECTS에서 종류를 선택하고 **＋ 룸 오브젝트 추가**를 누릅니다.
기둥, UPS, 항온항습기, 배터리 캐비닛, 책상, 문, 유리벽, 벽, 사용 불가 공간을 제공합니다.
가능하면 빈 위치에 배치하며, 오른쪽에서 이름·좌표·폭·깊이·높이·방향을 변경할 수 있습니다.
평면 모드에서는 오브젝트를 직접 드래그할 수 있고, 배치 저장 후 종류와 방향도 유지됩니다.
선택한 오브젝트는 인스펙터의 `오브젝트 복사`로 종류·크기·방향을 유지한 복사본을 빈 공간에 만들 수 있습니다.
기본 치수는 예시이므로 실제 설비 치수로 수정하세요.

문은 닫힌 문이며 개폐 동작은 없습니다. 벽 사이의 별도 구간에 배치합니다.
사용 불가 공간은 공간 전체가 막힌 직육면체이며 내부로 들어갈 수 없습니다.
유리벽은 투명하게 보이지만 워킹 충돌을 적용합니다. 책상도 전체 바닥 면적을 점유합니다.
기존 기둥 데이터는 그대로 읽으며 DB 마이그레이션은 필요하지 않습니다.
단, 새 종류와 회전을 보존하려면 프런트엔드와 서버 코드를 함께 업데이트해야 합니다.
0.1.2 서버는 새 종류와 회전을 저장하지 않으므로 새 오브젝트 저장 후 구버전에서 재저장하지 마세요.

## Location 목록 필터

좌측 상단 **랙이 배치된 Location만**을 켜면 NetBox에서 조회 가능한 랙이 직접 소속된 Location만 선택 목록에 표시합니다.
3D 배치 저장 여부와 무관하며, 하위 Location에만 랙이 있는 상위 Location은 포함하지 않습니다.
체크를 해제하면 전체 목록으로 돌아갑니다. 현재 화면이 필터 조건에 맞지 않아도 자동 전환하지 않아 저장하지 않은 변경을 유지합니다.

## 버전 표시

버전은 화면에 떠 있는 별도 배지가 아니라 앱 하단 상태바에 랙·장비 수와 함께 표시합니다. 서버의 플러그인 설정에서 설치 버전을 가져옵니다.


## 배치 도구

Location 오른쪽 **배치 도구** 버튼에서 사용합니다.

- **다중 선택/그룹 이동**: 체크 목록 또는 평면에서 Shift+클릭으로 선택합니다. 선택한 랙/룸 오브젝트를 함께 드래그하거나 X/Z 이동 거리를 mm로 입력합니다. 상대 간격을 유지하며 잠긴 랙이 있으면 전체 작업을 거부합니다.
- **정렬/간격**: 두 개 이상 선택하고 좌·우·상·하 가장자리에 정렬하거나 가로/세로 순서대로 간격을 적용합니다. 0mm는 붙여 배치입니다. 충돌·경계 오류가 있으면 부분 적용하지 않습니다.
- **반복 복사**: 룸 오브젝트 하나를 선택하고 방향, 추가 개수, 가장자리 간격을 지정합니다. NetBox 랙/장비를 복제하는 기능은 아닙니다. 룸 오브젝트 최대 200개 제한을 유지합니다.
- **거리 측정**: 첫 선택 대상의 벽까지 여유 거리 및 두 선택 대상 사이 가장자리 최단 거리를 표시합니다. 중심 간 거리가 아닙니다.
- **저장 이력/복원**: 서버에 저장하기 전 배치를 최대 20개 보관합니다(합계 약 8MB 제한, 초과하면 오래된 이력부터 제거). 현재 권한과 재고에 유효한 이력만 보입니다. 복원은 편집 화면에 불러오며, **배치 저장**을 눌러 확정해야 합니다. 되돌리기로 취소할 수 있습니다. 업데이트 이전 이력은 자동 생성되지 않습니다.
- **PNG/PDF**: 현재 배치의 이름·치수·전면 방향을 포함한 평면도를 내려받습니다. 미저장 변경도 포함되며 PDF는 1페이지 래스터 이미지로 문자 검색 및 CAD 편집용 벡터를 지원하지 않습니다.

읽기 전용 사용자는 배치를 변경할 수 없지만 조회 가능한 대상의 거리 측정과 도면 내보내기를 사용할 수 있습니다. 저장 이력은 DB 백업을 대체하지 않습니다. [v0.3.2 검수 기록](VERIFICATION-v0.3.2.md)을 참고하세요.


## 겹침 자동 수정과 자동 밀림

- 상단 **겹침 자동 수정**: 현재 Location의 겹침을 한 번에 정리합니다. 잠긴 랙을 고정하고 나머지 대상은 저장 순서대로 가까운 축 방향 빈 공간에 이동합니다. 수정 결과를 확인하고 **배치 저장**을 눌러 확정합니다. **되돌리기**로 한 번에 취소할 수 있습니다.
- **겹침 자동 밀림**은 기본으로 켜집니다. 랙/룸 오브젝트 드래그, 좌표·바닥 치수·회전 입력, 랙 신규 배치와 배치 도구의 일괄 이동에 적용됩니다. 이동 대상만 진입 방향의 반대쪽으로 물러나며 기존 주변 대상은 밀지 않습니다.
- 반대쪽이 방 경계나 다른 장애물로 막히면 다른 축 방향의 가까운 빈 공간을 찾습니다. 다중 선택은 상대 간격을 유지하고 함께 이동합니다. 충돌 해소가 격자 맞춤보다 우선하므로 최종 좌표가 격자에서 벗어날 수 있습니다.
- 잠긴 랙은 이동하지 않습니다. 잠긴 랙끼리 겹치거나 유효한 공간을 찾지 못하면 부분 적용 없이 기존 배치를 유지하고 안내합니다. 방 크기·장비 높이·잘못된 치수는 자동으로 바꾸지 않습니다.
- 자동 밀림을 끄면 좌표/단일 드래그를 수동으로 편집할 수 있지만 겹친 상태는 저장할 수 없습니다. 새로고침하면 자동 밀림이 다시 켜집니다. 정렬·간격·반복 복사는 기존 충돌 검사 방식대로 실패 시 전체 취소됩니다.
- 자동 수정은 제한된 축 방향 탐색 방식이며 전체 공간 최적 배치나 장애물을 돌아가는 경로 탐색이 아닙니다. 실패하면 일부 대상을 수동으로 옮긴 뒤 다시 시도하세요.

DB 변경이나 기존 배치의 자동 재저장은 없습니다. 읽기 전용 사용자는 두 편집 기능을 사용할 수 없습니다.

## 예약 용량과 가상 증설

운영 도구의 `예약·용량`, `설치 후보`, `가상 증설` 탭을 순서대로 사용합니다.

1. `예약·용량`에서 랙별 실제 사용 U, 예약 U, 전·후면 가용 U와 최대 연속 빈 공간을 확인합니다. 예약은 상태와 관계없이 양면 공간을 점유합니다.
2. `설치 후보`에서 조회 가능한 Device Type과 장착면을 선택합니다. 후보 랙과 설치 가능한 시작 U를 선택하면 해당 랙을 강조합니다. 3D에 배치하지 않은 랙도 목록에 포함됩니다.
3. `가상 증설`에서 장비를 추가하고 랙·시작 U·장착면을 수정하거나 삭제합니다. 가상 장비는 청록색 표시로 실제 장비와 구분됩니다. 충돌은 오류로 표시합니다.
4. 레이아웃 저장 또는 배치안 저장으로 가상 장비를 함께 보관합니다. 재접속과 배치안 불러오기 후 증설 전후 용량을 다시 계산합니다. 실제 장비·예약이 바뀌면 저장 시 재검사하므로 충돌한 계획은 수정해야 합니다.

- 후보 추천은 U 공간 기준입니다. 전력, 중량, 실측 깊이, 케이블 경로 검토를 대신하지 않습니다.
- `dcim.view_rack`, `dcim.view_device`, `dcim.view_devicetype`, `dcim.view_rackreservation` 조회 권한과 객체별 제한을 반영합니다. 특정 랙의 실제 장비·유형·예약을 모두 조회할 수 없으면 해당 랙을 계산 불가로 표시하고 추천에서 제외합니다.
- 계산 요청은 실제 NetBox 장비와 예약을 수정하지 않습니다. 레이아웃·배치안 저장은 기존 Room 3D 편집 권한이 필요합니다.
- 가상 장비는 레이아웃의 `planned_devices`에 저장됩니다. 0.5U 단위, 전·후면, 전체 깊이 장비, 역방향 U 번호와 시작 U 변경을 지원합니다. 기존 데이터에 이 필드가 없으면 빈 목록으로 처리합니다.
- 예약은 예약 객체의 원본 링크로 확인합니다. 데모 모드는 샘플 예약과 샘플 Device Type을 사용하며 실제 NetBox 인벤토리와 구분합니다.

## 장비 라벨 설정

도구 줄의 `장비 라벨 설정`에서 장비 전·후면에 표시할 항목을 고릅니다. 저장한 설정이 없으면 `asset_tag`(자산 태그)와 `serial`(시리얼 번호)을 표시합니다.

1. 항목을 1~4개 체크하고 `↑`·`↓`로 순서를 정합니다. 저장하기 전에도 3D 화면에 바로 미리 보입니다.
2. `저장`을 누르면 NetBox 전체에 적용됩니다. 다른 사용자는 화면을 다시 불러올 때 새 설정을 봅니다.
3. `취소`를 누르거나, 저장하지 않고 패널을 닫거나 Location을 바꾸면 저장된 설정으로 돌아갑니다.

| 구분 | 고를 수 있는 항목 |
|---|---|
| 기본 필드 (항상 표시) | 자산 태그, 시리얼 번호, 이름, 설명, 상태, 모델, 역할, 테넌트, 기본 IP |
| Device 커스텀 필드 (자동 추가) | text, longtext, integer, decimal, boolean, date, datetime, url, select, multiselect 타입. object, multiobject, json 타입은 제외 |

- 커스텀 필드는 NetBox에 설정한 Label로 표시하며, Label이 없으면 필드 이름으로 표시합니다.
- 식별자 검색과 품질 리포트의 없음·중복 검사는 고른 항목 중 자산 태그, 시리얼 번호, text·integer 커스텀 필드에만 적용합니다. 나머지 항목은 라벨, 장비 상세, CSV에만 나옵니다.
- 빈 값과 공백만 있는 값은 라벨을 만들지 않습니다. 숫자 `0`은 표시합니다.
- 조회 권한이 없는 모델·역할·테넌트·IP의 값은 비워 둡니다.
- 설정을 바꾸려면 `netbox_room_3d.change_labelsettings` 권한이 필요합니다. 권한이 없으면 패널은 읽기 전용입니다.
- 고른 커스텀 필드를 NetBox에서 삭제하면 그 항목은 건너뜁니다. 남는 항목이 없으면 기본값으로 돌아갑니다.
- 하단의 `장비 라벨 표시` 체크박스는 내 화면에서만 전체 라벨을 켜거나 끕니다. 라벨 설정과 표시 전환은 원본 장비와 레이아웃 저장 데이터를 변경하지 않습니다.

예: 자산번호를 커스텀 필드 `Asset_Number`로 관리한다면 목록에서 그 필드와 `시리얼 번호`를 골라 저장합니다.

## 워킹 모드 시점 높이

워킹 모드에서 `E` 또는 `Page Up`은 상승, `Q` 또는 `Page Down`은 하강입니다. `Shift`를 함께 누르면 빠르게 움직입니다. 화면 오른쪽 아래의 `높이 +`, `높이 -` 버튼은 한 번에 0.25m씩 조절하며 현재 높이를 표시합니다. 시점 높이는 바닥 위 0.20m부터 천장 아래 0.10m까지 제한합니다. 기존 벽·장비의 수평 충돌 검사를 유지합니다. 표시 옵션을 바꿔도 높이를 유지하며 원본 배치 데이터는 수정하지 않습니다. 워킹 모드를 다시 시작하거나 시작 위치 버튼을 누르면 기본 시점으로 돌아갑니다.
