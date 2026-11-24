# Local repositories

Where every repository in the WRHSE and IVANA stack lives on the development
machine. Use these paths when a change spans more than one repository (see
[WORK-SEPARATION.md](WORK-SEPARATION.md) for who owns what).

| Repository             | Local path                                   | GitHub                                | What it is                                            |
| ---------------------- | -------------------------------------------- | ------------------------------------- | ----------------------------------------------------- |
| WRHSE storefront       | `C:\merchantwrhse\wrhseclient`               | `SteveTambo/wrhseaifront`             | Storefront, merchant console, Android app (this repo) |
| WRHSE API              | `C:\merchantwrhse\wrhseapi`                  | `SteveTambo/wrhseaiback`              | Express + Prisma API                                  |
| WRHSE admin            | `C:\merchantwrhse\wrhseadmin`                | `SteveTambo/bigbwrhse`                | Operator admin                                        |
| WRHSE image skill      | `C:\merchantwrhse\wrhseimageskill`           | `SteveTambo/wrhseimageskill`          | Product image skill                                   |
| WRHSE buyer MCP        | `C:\merchantwrhse\wrhsebuyermcp`             | `SteveTambo/wrhsebuyermcp`            | Local devnet buyer checkout MCP (`wrhse-buyer-mcp`)   |
| IVANA payments server  | `C:\Projects\ivanaservertenant`              | `SteveTambo/ivanaservertenant`        | Payment intents, Solana Pay, settlement (production)  |
| IVANA checkout SDK     | `C:\Projects\ivana-checkout-sdk`             | `SteveTambo/ivana-checkout-sdk`       | `@habix/ivana-checkout`, Solana                       |
| IVANA EVM checkout SDK | `C:\Projects\ivana-evm-checkout-sdk`         | `SteveTambo/ivana-evm-checkout-sdk`   | EVM checkout SDK                                      |
| IVANA SDK mainnet test | `C:\Projects\ivana-sdk-mainnet-test`         | none (local only)                     | Scratch harness for the SDKs                          |
| IVANA dashboard        | `C:\DASHBOARDIVANA\ivanaueyetenantdashboard` | `SteveTambo/ivanaueyetenantdashboard` | Tenant (merchant) dashboard for IVANA                 |

In short: WRHSE is under `C:\merchantwrhse`, the IVANA server and SDKs are
under `C:\Projects`, and the IVANA dashboard is under `C:\DASHBOARDIVANA`.

`wrhsebuyermcp` `main` is package `0.1.14`. The storefront's buyer setup copy
on `main` names `wrhse-buyer-mcp@0.1.15`. That package version is not the
buyer repository's `main` yet.

`C:\merchantwrhse\wrhseclient-deploy-accessories` and
`C:\merchantwrhse\wrhseclient.worktrees` are extra checkouts of this repository,
not separate projects.

Deploy order across repositories when a change spans them: IVANA server, then
the WRHSE API, then the storefront. IVANA server and WRHSE API auto-deploy on
push to `main`; deploy the storefront manually from its checkout with
`npm run deploy` and verify it in Cloudflare Workers → `wrhseaifront` →
Deployments. A push to the storefront repository alone does not confirm a
production release.
