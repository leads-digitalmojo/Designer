# Firestore backups

The app's data lives only in Firestore, so back it up. Do this once:

1. **Plan:** upgrade the Firebase project to **Blaze** (exports need billing; at this size it costs cents a month).
2. **Bucket:** create a Cloud Storage bucket, e.g. `gs://designer-sheet-backups` (Cloud console > Storage). Set a lifecycle rule to delete files older than 30 days.
3. **Try one by hand:** `gcloud auth login`, then `scripts/backup-firestore.sh gs://designer-sheet-backups`.
4. **Schedule it daily** (Cloud Scheduler calling the Firestore export API):

```bash
PROJECT=designer-sheet
BUCKET=gs://designer-sheet-backups
SA=$(gcloud iam service-accounts list --project $PROJECT --filter="email~appspot" --format="value(email)")
gcloud projects add-iam-policy-binding $PROJECT --member="serviceAccount:$SA" --role="roles/datastore.importExportAdmin"
gcloud storage buckets add-iam-policy-binding $BUCKET --member="serviceAccount:$SA" --role="roles/storage.admin"
gcloud scheduler jobs create http firestore-daily-backup --project $PROJECT --location asia-south1 \
  --schedule "0 2 * * *" --time-zone "Asia/Kolkata" --http-method POST \
  --uri "https://firestore.googleapis.com/v1/projects/$PROJECT/databases/(default):exportDocuments" \
  --message-body "{\"outputUriPrefix\":\"$BUCKET/daily\"}" \
  --oauth-service-account-email "$SA"
```

5. **Restore** (replaces data, so check first): `gcloud firestore import gs://designer-sheet-backups/2026-11-03 --project designer-sheet`
