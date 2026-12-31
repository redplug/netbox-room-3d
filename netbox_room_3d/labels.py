"""NetBox-wide choice of Device fields used as labels, identifiers and report columns."""
from dcim.models import Device, DeviceRole, DeviceType
from extras.models import CustomField
from ipam.models import IPAddress
from netbox.config import get_config
from tenancy.models import Tenant

from .models import LabelSettings
from .validation import SceneError

PERMISSION = 'netbox_room_3d.change_labelsettings'
DEFAULT = ['asset_tag', 'serial']
MAX_FIELDS = 4
NATIVE = {
    'asset_tag': '자산 태그', 'serial': '시리얼 번호', 'name': '이름', 'description': '설명', 'status': '상태',
    'model': '모델', 'role': '역할', 'tenant': '테넌트', 'primary_ip': '기본 IP',
}
IDENTIFIER_TYPES = {'text', 'integer'}
CUSTOM_TYPES = IDENTIFIER_TYPES | {'longtext', 'decimal', 'boolean', 'date', 'datetime', 'url', 'select', 'multiselect'}


def custom_fields():
    return {f'cf:{field.name}': field for field in
            CustomField.objects.get_for_model(Device).filter(type__in=CUSTOM_TYPES).select_related('choice_set')}


def available_fields():
    return [{'key': key, 'label': label, 'kind': 'native', 'identifier': key in DEFAULT} for key, label in NATIVE.items()] + [
        {'key': key, 'label': field.label or field.name, 'kind': 'custom', 'identifier': field.type in IDENTIFIER_TYPES}
        for key, field in custom_fields().items()]


def selected_fields():
    saved = LabelSettings.objects.first()
    if not saved:
        return DEFAULT
    known = NATIVE.keys() | custom_fields().keys()
    # Custom fields can be deleted from NetBox after they were saved here.
    return [key for key in saved.selected if key in known] or DEFAULT


def validate_fields(value):
    if not isinstance(value, list) or not all(isinstance(key, str) for key in value):
        raise SceneError('라벨 항목 목록이 필요합니다.')
    if not 1 <= len(value) <= MAX_FIELDS:
        raise SceneError(f'라벨 항목은 1개 이상 {MAX_FIELDS}개 이하로 선택하세요.')
    if len(set(value)) != len(value):
        raise SceneError('같은 라벨 항목을 두 번 선택할 수 없습니다.')
    if set(value) - NATIVE.keys() - custom_fields().keys():
        raise SceneError('사용할 수 없는 라벨 항목입니다.')
    return value


def requested_fields(request):
    """Unsaved preview selection from the query string, or None to use the saved one."""
    value = request.GET.get('label_fields')
    return None if value is None else validate_fields(value.split(','))


def can_edit(user):
    return user.has_perm(PERMISSION, LabelSettings.objects.first())


def settings_data(user):
    return {'fields': available_fields(), 'selected': selected_fields(), 'can_edit': can_edit(user)}


def custom_text(field, value):
    if value is None:
        return ''
    if field.type == 'select':
        value = field.get_choice_label(value)
    elif field.type == 'multiselect':
        value = ', '.join(str(field.get_choice_label(item)) for item in value)
    return str(value)


def device_labels(user, devices, keys=None):
    """Map Device ID to its label values; related objects the user cannot view stay blank."""
    keys = selected_fields() if keys is None else keys
    custom = custom_fields() if any(key.startswith('cf:') for key in keys) else {}

    def related(key, model, column, pk_of):
        if key not in keys:
            return lambda device: ''
        names = dict(model.objects.restrict(user, 'view').filter(
            pk__in={pk_of(device) for device in devices}).values_list('pk', column))
        return lambda device: names.get(pk_of(device), '')

    prefer_ipv4 = get_config().PREFER_IPV4
    # Same choice as Device.primary_ip, without one query per device.
    primary_id = lambda d: (d.primary_ip4_id or d.primary_ip6_id) if prefer_ipv4 else (d.primary_ip6_id or d.primary_ip4_id)
    read = {
        'asset_tag': lambda d: d.asset_tag or '', 'serial': lambda d: d.serial, 'name': lambda d: d.name or '',
        'description': lambda d: d.description, 'status': lambda d: d.get_status_display(),
        'model': related('model', DeviceType, 'model', lambda d: d.device_type_id),
        'role': related('role', DeviceRole, 'name', lambda d: d.role_id),
        'tenant': related('tenant', Tenant, 'name', lambda d: d.tenant_id),
        'primary_ip': related('primary_ip', IPAddress, 'address', primary_id),
    }

    def text(device, key):
        if key in custom:
            value = custom_text(custom[key], (device.custom_field_data or {}).get(custom[key].name))
        else:
            value = str(read[key](device))
        return value if value.strip() else ''

    return {device.pk: {key: text(device, key) for key in keys} for device in devices}
