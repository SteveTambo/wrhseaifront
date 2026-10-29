# Staging smoke check

The manually dispatched **Staging smoke** workflow checks that the deployed
storefront renders its home page and can make a same-origin-allowed request to
the configured API. It also checks the API liveness endpoint and catches
uncaught browser errors. The browser blocks non-read requests to the configured
API origin; the smoke flow does not sign in, create payment intents, or change
data.

Configure these repository variables before dispatching the workflow:

- `WRHSE_STAGING_SITE_URL`: HTTPS URL of the deployed staging storefront.
- `WRHSE_STAGING_API_URL`: HTTPS API origin used by that storefront, without a
  path (for example, `https://api-staging.example.com`).

The API URL must match the origin in the storefront's `/areas` request. Dispatch
the workflow after a staging deployment to check the deployed client and API
together. No credentials or repository secrets are required.
