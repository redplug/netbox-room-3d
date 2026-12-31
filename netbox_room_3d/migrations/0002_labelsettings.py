# Generated against NetBox 4.5.0 / Django 5.2.9.
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('netbox_room_3d', '0001_initial')]
    operations = [
        migrations.CreateModel(
            name='LabelSettings',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('selected', models.JSONField(default=list)),
            ],
            options={'verbose_name': 'device label settings', 'verbose_name_plural': 'device label settings'},
        ),
    ]
