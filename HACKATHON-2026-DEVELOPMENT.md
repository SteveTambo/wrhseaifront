# Crypto World's Fair 2026: development disclosure

This historical record for the WRHSE submission was prepared on September 26, 2026. It separates work that existed before the hackathon from work committed
during it. It does **not** claim that the current product was built from scratch
during the contest, and it does not replace the pre-existing-work disclosure in
the Colosseum submission form.

The contest began September 14, 2026 at 6:00 a.m. Pacific Daylight Time
(13:00 UTC; 16:00 East Africa Time). The comparisons below use that instant,
not the whole calendar day of September 14. Dates in the milestone table are
East Africa Time (UTC+3), matching the local Git history. This is an interim
record; the contest continues until October 12.

## Pre-existing work (not claimed as new hackathon development)

| Repository                                        | Last commit before start | Already present before start                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrhseclient` (storefront; GitHub `wrhseaifront`) | `2f528ec`                | Live storefront and merchant dashboard; Solana-wallet USDC/HBX buyer-paid checkout; store/product flows; QR tickets and scanning; Cloudflare deployment; Android APK and mobile wallet hand-off. Examples: `a043947` (buyer-paid checkout), `ee8b711` (PDF ticket and door list), `e3c6dcf` (ticket verification and camera scanning), `29243b5` and `2f528ec` (mobile wallet links).                                        |
| `wrhseapi` (GitHub `wrhseaiback`)                 | `2b4e83d`                | Catalog, accounts, orders, merchant approval, payments integration, proof-of-payment requirement before ticket minting, QR-ticket and collection flows, reports, and assistant. Examples: `9bb929d` (Express/Prisma migration), `6426156` (ticket minting), `31fe2c6` (payment proof gate).                                                                                                                                  |
| `wrhseadmin`                                      | `204af3c`                | Separate administrator interface for store review and operations; not a newly created hackathon product. Its initial commit is `4f2a7b3` (September 12).                                                                                                                                                                                                                                                                     |
| `ivanaservertenant` (IVANA payments service)      | `59d3bc8`                | Separate, multi-tenant Solana payments infrastructure used by WRHSE and other clients: payment intents, buyer-paid transaction building, tenant configuration, on-chain payment verification and settlement. Examples: `fd2ce5b` (payment intent work), `1f58686` (buyer-paid mode), `cb26da8` (verification/settlement change). The whole IVANA service should not be represented as created for WRHSE during this contest. |

These are representative pre-contest commits, not an exhaustive inventory of
earlier development. Some contest-period features extend these existing flows.

## Work committed during the contest, through September 26

| Date (EAT) | Development on the existing stack                                                                                                                                                                                                                                                                                                               | Representative commits                                                                                                                                         |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sep 14     | Extended store profiles to support multiple marketplace areas and organized categories within those areas; added phone share-sheet exports for tickets and receipts.                                                                                                                                                                            | API `f2fd897`, `e9b165e`; client `8ac8774`, `2a9eb91`, `53c665e`                                                                                               |
| Sep 15     | Made checkout pricing derive from the API catalog and tied order creation to stock decrement; added buyer-to-admin support chat, merchant review-status UI, paginated order/ticket lists, verified email changes, and safer retry/session handling; introduced Sentry error reporting and CI/dependency deploy gates.                           | API `9293d3c`, `519d2ac`, `535412f`; client `39ac100`, `ae70aa0`, `2354468`, `f74a81e`, `b21ce6b`, `9cec2ed`, `3a1673a`                                        |
| Sep 16–17  | Added merchant sales analytics and expanded ticket flows with event dates/stages, archives/filters, and sold-out/expired purchase guards; added merchant delivery actions and downloadable mixed-order receipts; restricted edits to live products; hardened checkout, payment verification, and mixed-area/store handling.                     | API `0b87ed6`, `7e1251c`, `45ebda8`; client `14af2c1`, `fdcd875`, `cbd126e`, `0c552de`, `66349de`, `e093f15`, `fe2e4e7`                                        |
| Sep 18     | Added paid public-store publication on top of the existing payment system, including fixed-fee intents in IVANA and the client payment dialog; added store-review gates and rejected-store recovery/reapplication flows.                                                                                                                        | API `4526bf4`; IVANA `f6d3042`; client `b7d2864`, `26775ea`, `62119f3`, `576fe69`, `8c27b51`                                                                   |
| Sep 19–20  | Added merchant messaging with pagination and deletion, team membership/shared products, and team-scoped ticket admission and filters.                                                                                                                                                                                                           | API `bac4324`, `5f73ef6`, `15d85b4`; client `2151a47`, `81bedd5`, `0df0af6`, `856b012`                                                                         |
| Sep 20–24  | Expanded checkout/service hardening and runtime validation, including typed/Zod-validated client API boundaries, security headers, SSR/hydration fixes, and stronger CI audit, coverage, and bundle-size gates; added HBX reward claims and strengthened payment idempotency/reconciliation. These extend the pre-existing Solana payment core. | API `c2da4ef`, `941ab9b`; IVANA `9d2db66`, `0b10f0e`, `71b5648`; client `2c4b73b`, `8c23a04`, `a487e07`, `85aac74`, `9c8e77a`, `6756415`, `e6f80ec`, `4983e87` |
| Sep 25–26  | Added a read-only Muse connector for public areas, stores, and products; refreshed social-preview metadata; added merchant controls to pin products to a storefront; and fixed client wallet-connect behavior.                                                                                                                                  | client `b12a425`, `60c6842`, `3d1bcc0`, `4160a06`, `cb14c86`; IVANA `6e0e7ad`; API `20fbc9b`                                                                   |

Commit IDs evidence changes in the four local Git histories, not production
deployment, customer adoption, or the identity of a particular team member.
The contest-period commits inspected for this record show the Git author name
`Bryvvn`; the submitting team should confirm its member/author mapping and
disclose any other contributor or contractor work. Work after September 26 is
not covered yet.

## Other repository work

Contest-period commits also updated the investor seed deck, financial model and memo, and other business materials, and added the hackathon rules PDF. These were submission/company materials rather than new application features. Examples: `3dd90bb`, `d75a12a`, `5e211f3`, `3d1bcc0`.
