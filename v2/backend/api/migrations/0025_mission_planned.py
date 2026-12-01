from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0024_guestrequestlink"),
    ]

    operations = [
        migrations.AddField(
            model_name="mission",
            name="hourly_rate",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True),
        ),
        migrations.AlterField(
            model_name="mission",
            name="status",
            field=models.CharField(
                choices=[
                    ("planifiée", "Planifiée"),
                    ("proposée", "Proposée"),
                    ("en_cours", "En cours"),
                    ("terminée", "Terminée"),
                    ("refusée", "Refusée"),
                ],
                default="proposée",
                max_length=20,
            ),
        ),
    ]
