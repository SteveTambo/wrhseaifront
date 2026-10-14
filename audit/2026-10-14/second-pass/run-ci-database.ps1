$ErrorActionPreference = 'Stop'
$taskAudit = 'C:/merchantwrhse/wrhseclient/audit/2026-10-14/second-pass'
$env:DATABASE_URL = 'postgresql://postgres@127.0.0.1:55441/wrhse_ci_test'
$env:DIRECT_DATABASE_URL = $env:DATABASE_URL
$env:DOTENV_CONFIG_PATH = "$taskAudit/ci-environment"
Set-Content -LiteralPath $env:DOTENV_CONFIG_PATH -Value ''
$env:JWT_SECRET_KEY = 'ci-test-jwt-secret'
$env:REWARD_EMAIL_HASH_SECRET = 'ci-only-reward-identity-secret-000000000000'
$env:SERVICE_API_TOKEN = 'ci-test-service-token'
$env:CLIENT_URL = 'http://localhost:5173'
$env:PAYMENT_KEY_ENCRYPTION_KEYS = '{"ci":"BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc="}'
$env:PAYMENT_KEY_ACTIVE_KEY_ID = 'ci'
$env:PAYMENT_KEY_ALLOW_LEGACY = 'true'
$env:RESEND_API_KEY = ''
$env:EMAIL_FROM = ''
$env:SENTRY_DSN = ''
node node_modules/prisma/build/index.js migrate deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
foreach ($taskFixture in @('test-auth-flow','test-product-tenant-scope','test-order-collect','test-team-lifecycle','test-checkout-security','test-category-tenant-scope','test-tenant-payment-config-conflict','test-ticket-lifecycle')) {
  Write-Output "Running CI database fixture: $taskFixture"
  node --import tsx "scripts/$taskFixture.ts"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
Write-Output 'All eight CI database lifecycle scripts passed on disposable local PostgreSQL 17.'
