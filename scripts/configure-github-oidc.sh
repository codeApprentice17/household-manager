#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="expense-tracker-7d9dd"
REPOSITORY="codeApprentice17/household-manager"
REPOSITORY_ID="1452843325"
REPOSITORY_OWNER_ID="58054234"
POOL_ID="github-actions"
PROVIDER_ID="github"
SERVICE_ACCOUNT_ID="github-hosting-deployer"
LOCATION="global"

command -v gcloud >/dev/null 2>&1 || {
  echo "ERROR: gcloud CLI is required. Run this script in Google Cloud Shell." >&2
  exit 1
}
gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || {
  echo "ERROR: Authenticate gcloud in Cloud Shell before running this script." >&2
  exit 1
}

gcloud config set project "$PROJECT_ID" >/dev/null
gcloud services enable \
  iam.googleapis.com \
  cloudresourcemanager.googleapis.com \
  iamcredentials.googleapis.com \
  serviceusage.googleapis.com \
  sts.googleapis.com \
  firebasehosting.googleapis.com \
  firebaserules.googleapis.com \
  --project "$PROJECT_ID"

PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
SERVICE_ACCOUNT_EMAIL="${SERVICE_ACCOUNT_ID}@${PROJECT_ID}.iam.gserviceaccount.com"
PROVIDER_RESOURCE="projects/${PROJECT_NUMBER}/locations/${LOCATION}/workloadIdentityPools/${POOL_ID}/providers/${PROVIDER_ID}"
ATTRIBUTE_MAPPING="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id,attribute.repository_owner_id=assertion.repository_owner_id,attribute.ref=assertion.ref,attribute.event_name=assertion.event_name,attribute.workflow_ref=assertion.workflow_ref"
ATTRIBUTE_CONDITION="attribute.repository_id == '${REPOSITORY_ID}' && attribute.repository_owner_id == '${REPOSITORY_OWNER_ID}' && attribute.ref == 'refs/heads/main' && attribute.event_name == 'push' && attribute.workflow_ref == 'codeApprentice17/household-manager/.github/workflows/deploy-firebase-hosting.yml@refs/heads/main'"

if ! gcloud iam workload-identity-pools describe "$POOL_ID" --location "$LOCATION" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$POOL_ID" \
    --location "$LOCATION" \
    --display-name "GitHub Actions" \
    --project "$PROJECT_ID"
fi

if gcloud iam workload-identity-pools providers describe "$PROVIDER_ID" \
  --workload-identity-pool "$POOL_ID" --location "$LOCATION" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers update-oidc "$PROVIDER_ID" \
    --workload-identity-pool "$POOL_ID" \
    --location "$LOCATION" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "$ATTRIBUTE_MAPPING" \
    --attribute-condition "$ATTRIBUTE_CONDITION" \
    --project "$PROJECT_ID"
else
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER_ID" \
    --workload-identity-pool "$POOL_ID" \
    --location "$LOCATION" \
    --display-name "Household Manager GitHub Actions" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "$ATTRIBUTE_MAPPING" \
    --attribute-condition "$ATTRIBUTE_CONDITION" \
    --project "$PROJECT_ID"
fi

if ! gcloud iam service-accounts describe "$SERVICE_ACCOUNT_EMAIL" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$SERVICE_ACCOUNT_ID" \
    --display-name "Household Manager Hosting deployer" \
    --project "$PROJECT_ID"
fi

gcloud iam service-accounts add-iam-policy-binding "$SERVICE_ACCOUNT_EMAIL" \
  --project "$PROJECT_ID" \
  --role "roles/iam.workloadIdentityUser" \
  --member "principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL_ID}/attribute.repository_id/${REPOSITORY_ID}" \
  --condition=None \
  --quiet

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role "roles/firebasehosting.admin" \
  --condition=None \
  --quiet

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role "roles/firebaserules.admin" \
  --condition=None \
  --quiet

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role "roles/serviceusage.serviceUsageConsumer" \
  --condition=None \
  --quiet

echo
echo "Google Cloud IAM configuration complete."
echo "Workload Identity Federation is restricted to the main-branch production deployment workflow."
echo "GitHub repository variables to configure:"
echo "GCP_WORKLOAD_IDENTITY_PROVIDER=${PROVIDER_RESOURCE}"
echo "GCP_SERVICE_ACCOUNT=${SERVICE_ACCOUNT_EMAIL}"

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --repo "$REPOSITORY" --body "$PROVIDER_RESOURCE"
  gh variable set GCP_SERVICE_ACCOUNT --repo "$REPOSITORY" --body "$SERVICE_ACCOUNT_EMAIL"
  echo "GitHub repository variables were configured successfully."
else
  echo "GitHub CLI is not authenticated; add the two variables above under Settings > Secrets and variables > Actions > Variables."
fi

echo "No service-account key was created. This setup script changes IAM only; it does not deploy Hosting, Firestore Rules, or data."
