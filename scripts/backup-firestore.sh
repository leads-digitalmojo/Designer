#!/usr/bin/env bash
# Exports the whole Firestore database (tasks, Daily Log, brands, designers, admins...) to a dated folder in a Cloud Storage bucket.
#
#   scripts/backup-firestore.sh gs://YOUR-BUCKET            # one backup now
#
# Needs: the Blaze (pay-as-you-go) plan, a bucket, and `gcloud auth login` by someone with the "Cloud Datastore Import Export Admin" role.
# To restore:  gcloud firestore import gs://YOUR-BUCKET/2026-11-03 --project designer-sheet
set -euo pipefail
BUCKET="${1:?usage: backup-firestore.sh gs://your-bucket}"
PROJECT="${PROJECT:-designer-sheet}"
gcloud firestore export "${BUCKET%/}/$(date +%F)" --project "$PROJECT"
