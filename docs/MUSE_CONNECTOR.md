# WRHSE connector for Meta Muse

This repository includes a read-only OpenAPI connector for browsing the public WRHSE marketplace. The Cloudflare Worker serves a filtered API at `https://www.wrhse.top/muse/v1` and the OpenAPI document at `https://www.wrhse.top/muse/openapi.json`.

## Connect Muse

In Muse, add WRHSE as a custom connector and provide:

- **API URL:** `https://www.wrhse.top/muse/v1`
- **OpenAPI URL:** `https://www.wrhse.top/muse/openapi.json`
- **Authentication:** none; this connector only reads public catalog listings

Example prompts:

- Find public fashion products under $50.
- Show me public stores in Nairobi that ship to Kenya.
- Browse WRHSE's events and show upcoming listings.
- Browse the newest public products in WRHSE's accessories area.

Muse can list marketplace areas, public stores, and products, and retrieve individual public store and product records. Responses are field-filtered in the Worker. The connector does not expose buyer or merchant accounts, order or ticket data, private stores, checkout, wallet signing, or payment actions. For checkout, the user follows the returned WRHSE product URL and pays through their own wallet.

## Submit to the Muse directory

Meta's [Muse Connector Platform](https://muse.ai/platform) accepts connectors for review. The listing submission is a separate step and requires an authorized WRHSE representative to sign in, provide business and support details, and accept Meta's connector terms. The endpoint and spec in this repo are the technical materials for that submission.
