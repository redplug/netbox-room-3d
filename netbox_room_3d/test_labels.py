import json

from django.contrib.contenttypes.models import ContentType
from django.db import connection
from django.test import Client, TestCase
from django.test.utils import CaptureQueriesContext
from django.urls import reverse, reverse_lazy
from dcim.models import Device, DeviceRole, DeviceType, Location, Rack
from extras.models import CustomField, CustomFieldChoiceSet
from ipam.models import IPAddress
from tenancy.models import Tenant

from .models import LabelSettings
from .tests import RoomAPITest


class LabelSettingsTest(TestCase):
    setUpTestData = classmethod(RoomAPITest.setUpTestData.__func__)
    setUp = RoomAPITest.setUp
    grant = RoomAPITest.grant
    save_layout = RoomAPITest.save

    settings_url = reverse_lazy('plugins:netbox_room_3d:label_settings')
    devices_url = reverse_lazy('plugins:netbox_room_3d:devices')

    def field(self, name, type='text', model=Device, **kwargs):
        field = CustomField.objects.create(name=name, type=type, **kwargs)
        field.object_types.add(ContentType.objects.get_for_model(model))
        self.device.refresh_from_db()
        return field

    def post(self, selected):
        return self.client.post(self.settings_url, json.dumps({'selected': selected}), content_type='application/json')

    def labels(self, preview=None):
        """Labels of the test Device; the scene and device list must agree."""
        query = {} if preview is None else {'label_fields': ','.join(preview)}
        scene, listing = self.client.get(self.url, query), self.client.get(self.devices_url, query)
        self.assertEqual((scene.status_code, listing.status_code), (200, 200))
        in_scene = next(d for rack in scene.json()['racks'] for d in rack['devices'] if d['id'] == self.device.pk)
        in_list = next(d for d in listing.json()['devices'] if d['id'] == self.device.pk)
        self.assertEqual(in_scene['labels'], in_list['labels'])
        for row in (in_scene, in_list):
            self.assertFalse({'asset_number', 'asset_tag', 'serial'} & row.keys())
        return in_scene['labels']

    def view_only(self, *models):
        for model in models:
            self.grant(model, ['view'])
        self.client.force_login(self.reader)

    def test_defaults_without_custom_fields_or_saved_settings(self):
        self.device.asset_tag, self.device.serial = 'TAG-1', 'SN-1'
        self.device.save()
        data = self.client.get(self.settings_url).json()
        self.assertEqual([f['key'] for f in data['fields']], [
            'asset_tag', 'serial', 'name', 'description', 'status', 'model', 'role', 'tenant', 'primary_ip'])
        self.assertEqual([f['key'] for f in data['fields'] if f['identifier']], ['asset_tag', 'serial'])
        self.assertEqual({f['kind'] for f in data['fields']}, {'native'})
        self.assertEqual(data['selected'], ['asset_tag', 'serial'])
        self.assertTrue(data['can_edit'])
        self.assertEqual(self.labels(), {'asset_tag': 'TAG-1', 'serial': 'SN-1'})
        self.assertFalse(LabelSettings.objects.exists())

    def test_device_custom_fields_are_listed_by_type(self):
        choices = CustomFieldChoiceSet.objects.create(name='Tiers', extra_choices=[['a', 'Tier A']])
        listed = ('text', 'longtext', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'url')
        for type in listed:
            self.field(f'x_{type}', type)
        for type in ('select', 'multiselect'):
            self.field(f'x_{type}', type, choice_set=choices)
        self.field('x_json', 'json')
        for type in ('object', 'multiobject'):
            self.field(f'x_{type}', type, related_object_type=ContentType.objects.get_for_model(Rack))
        self.field('rack_only', model=Rack)
        self.field('named', label='표시 이름')
        fields = {f['key']: f for f in self.client.get(self.settings_url).json()['fields'] if f['kind'] == 'custom'}
        self.assertEqual(set(fields), {f'cf:x_{type}' for type in (*listed, 'select', 'multiselect')} | {'cf:named'})
        self.assertEqual({key for key, f in fields.items() if f['identifier']}, {'cf:x_text', 'cf:x_integer', 'cf:named'})
        self.assertEqual(fields['cf:named']['label'], '표시 이름')
        self.assertEqual(fields['cf:x_text']['label'], 'x_text')

    def test_saved_selection_is_shared_ordered_and_last_write_wins(self):
        self.field('Asset_Number', 'integer')
        self.device.serial = 'SN-1'
        self.device.custom_field_data = {'Asset_Number': 0}
        self.device.save()
        self.assertEqual(self.post(['name']).status_code, 200)
        response = self.post(['serial', 'cf:Asset_Number'])
        self.assertEqual(response.json(), self.client.get(self.settings_url).json())
        self.assertEqual(response.json()['selected'], ['serial', 'cf:Asset_Number'])
        self.assertEqual(LabelSettings.objects.count(), 1)
        self.view_only(Location, Rack, Device)
        self.assertEqual(list(self.labels().items()), [('serial', 'SN-1'), ('cf:Asset_Number', '0')])
        # The other Location's scene uses the same settings.
        Device.objects.create(name='other', site=self.site, rack=self.foreign, device_type=self.device_type,
                              role=self.device.role, position=1, face='front', serial='SN-2')
        other = self.client.get(reverse('plugins:netbox_room_3d:location_scene', args=[self.other.pk])).json()
        self.assertEqual(other['racks'][0]['devices'][0]['labels'], {'serial': 'SN-2', 'cf:Asset_Number': ''})

    def test_invalid_selection_is_rejected_for_save_and_preview(self):
        self.field('rack_only', model=Rack)
        for selected in ([], ['asset_tag', 'serial', 'name', 'status', 'role'], ['serial', 'serial'], ['unknown'],
                         ['cf:missing'], ['cf:rack_only'], ['']):
            with self.subTest(selected=selected):
                self.assertEqual(self.post(selected).status_code, 400)
                for url in (self.url, self.devices_url):
                    response = self.client.get(url, {'label_fields': ','.join(selected)})
                    self.assertEqual(response.status_code, 400)
                    self.assertTrue(response.json()['error'])
        for selected in (None, 'serial', {'serial': 1}, [1], [['serial']]):
            with self.subTest(selected=selected):
                self.assertEqual(self.post(selected).status_code, 400)
        for content in ('{', '[]'):
            self.assertEqual(self.client.post(self.settings_url, content, content_type='application/json').status_code, 400)
        self.assertFalse(LabelSettings.objects.exists())
        self.assertEqual(self.post(['asset_tag', 'serial', 'name', 'status']).status_code, 200)

    def test_preview_does_not_change_saved_settings(self):
        self.post(['serial'])
        self.view_only(Location, Rack, Device)
        self.assertEqual(self.labels(['name', 'status']), {'name': 'server', 'status': 'Active'})
        self.assertEqual(self.labels(), {'serial': ''})

    def test_preview_applies_to_the_layout_save_response(self):
        response = self.client.put(self.url + '?label_fields=name', json.dumps(self.payload), content_type='application/json')
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()['racks'][0]['devices'][0]['labels'], {'name': 'server'})

    def test_save_requires_change_permission(self):
        self.client.force_login(self.reader)
        self.assertFalse(self.client.get(self.settings_url).json()['can_edit'])
        self.assertEqual(self.post(['name']).status_code, 403)
        self.grant(LabelSettings, ['view', 'add'])
        self.assertEqual(self.post(['name']).status_code, 403)
        self.assertFalse(LabelSettings.objects.exists())
        self.grant(LabelSettings, ['change'])
        self.assertTrue(self.client.get(self.settings_url).json()['can_edit'])
        self.assertEqual(self.post(['name']).status_code, 200)
        self.assertEqual(self.post(['serial']).status_code, 200)

    def test_constrained_change_permission_is_enforced(self):
        self.grant(LabelSettings, ['change'], {'selected': ['name']})
        self.client.force_login(self.reader)
        self.assertEqual(self.post(['serial']).status_code, 403)
        self.assertFalse(LabelSettings.objects.exists())
        self.assertEqual(self.post(['name']).status_code, 200)

    def test_settings_require_login_csrf_and_supported_method(self):
        self.assertEqual(self.client.put(self.settings_url).status_code, 405)
        client = Client(enforce_csrf_checks=True); client.force_login(self.admin)
        self.assertEqual(client.post(self.settings_url, '{"selected":["name"]}', content_type='application/json').status_code, 403)
        self.client.logout()
        self.assertEqual(self.client.get(self.settings_url).status_code, 302)

    def test_deleted_custom_field_is_skipped_then_falls_back_to_defaults(self):
        field = self.field('temporary')
        self.post(['cf:temporary', 'name'])
        field.delete()
        self.assertEqual(self.client.get(self.settings_url).json()['selected'], ['name'])
        self.assertEqual(self.labels(), {'name': 'server'})
        LabelSettings.objects.update(selected=['cf:temporary'])
        self.assertEqual(self.client.get(self.settings_url).json()['selected'], ['asset_tag', 'serial'])
        self.assertEqual(self.labels(), {'asset_tag': '', 'serial': ''})

    def test_custom_field_values_become_text(self):
        choices = CustomFieldChoiceSet.objects.create(name='Tiers', extra_choices=[['a', 'Tier A'], ['b', 'Tier B']])
        for type in ('text', 'integer', 'decimal', 'boolean', 'date'):
            self.field(f'x_{type}', type)
        for type in ('select', 'multiselect'):
            self.field(f'x_{type}', type, choice_set=choices)
        for type, value, expected in (
                ('integer', 0, '0'), ('decimal', 1.5, '1.5'), ('boolean', False, 'False'), ('boolean', True, 'True'),
                ('date', '2026-01-02', '2026-01-02'), ('text', ' A <b> ', ' A <b> '), ('text', '', ''), ('text', '  ', ''),
                ('text', None, ''), ('select', 'b', 'Tier B'), ('select', None, ''),
                ('multiselect', ['a', 'b'], 'Tier A, Tier B'), ('multiselect', [], ''), ('multiselect', None, '')):
            with self.subTest(type=type, value=value):
                self.device.custom_field_data = {f'x_{type}': value}
                self.device.save()
                self.assertEqual(self.labels([f'cf:x_{type}']), {f'cf:x_{type}': expected})

    def test_related_labels_follow_object_permissions(self):
        ip4, ip6 = (IPAddress.objects.create(address=a) for a in ('192.0.2.10/24', '2001:db8::10/64'))
        self.device.tenant = Tenant.objects.create(name='Tenant X', slug='tenant-x')
        self.device.primary_ip4, self.device.primary_ip6, self.device.description = ip4, ip6, 'Rack note'
        self.device.save()
        keys = ['model', 'role', 'tenant', 'primary_ip']
        visible = {'model': 'Test 2U', 'role': 'Server', 'tenant': 'Tenant X', 'primary_ip': str(self.device.primary_ip.address)}
        self.assertEqual(self.labels(keys), visible)
        self.assertEqual(self.labels(['description']), {'description': 'Rack note'})
        self.view_only(Location, Rack, Device)
        self.assertEqual(self.labels(keys), dict.fromkeys(keys, ''))
        scene = self.client.get(self.url).json()['racks'][0]['devices'][0]
        self.assertEqual(scene['model'], '제한된 장비 유형')
        self.view_only(DeviceType, DeviceRole, Tenant, IPAddress)
        self.assertEqual(self.labels(keys), visible)

    def test_label_queries_do_not_grow_with_devices(self):
        def count():
            with CaptureQueriesContext(connection) as context:
                self.client.get(self.devices_url, {'label_fields': 'model,role,tenant,primary_ip'})
            return len(context)
        count()
        before = count()
        for position in (10, 20, 30):
            Device.objects.create(name=f'd{position}', site=self.site, rack=self.rack, device_type=self.device_type,
                                  role=self.device.role, position=position, face='front')
        self.assertEqual(count(), before)
