# Local repositories

Where every repository in the WRHSE and IVANA stack lives on the development
machine. Use these paths when a change spans more than one repository (see
[WORK-SEPARATION.md](WORK-SEPARATION.md) for who owns what).

| Repository                 | Local path                                   | GitHub                                | What it is                                                           |
| -------------------------- | -------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------- |
| WRHSE storefront           | `C:\merchantwrhse\wrhseclient`               | `SteveTambo/wrhseaifront`             | Storefront, merchant console, Android app (this repo)                |
| WRHSE API                  | `C:\merchantwrhse\wrhseapi`                  | `SteveTambo/wrhseaiback`              | Express + Prisma API                                                 |
| WRHSE admin                | `C:\merchantwrhse\wrhseadmin`                | `SteveTambo/bigbwrhse`                | Operator admin                                                       |
| WRHSE image skill          | `C:\merchantwrhse\wrhseimageskill`           | `SteveTambo/wrhseimageskill`          | Product image skill                                                  |
| WRHSE Solana buyer MCP     | `C:\merchantwrhse\wrhsebuyermcp`             | `SteveTambo/wrhsebuyermcp`            | Customer-run Solana Devnet checkout MCP (`wrhse-buyer-mcp`)          |
| WRHSE Arc buyer MCP source | `C:\merchantwrhse\wrhsearcbuyermcp`          | `SteveTambo/wrhsearcbuyermcp`         | Customer-run Arc Testnet USDC package source (`wrhse-arc-buyer-mcp`) |
| IVANA payments server      | `C:\Projects\ivanaservertenant`              | `SteveTambo/ivanaservertenant`        | Payment intents, Solana Pay, settlement (production)                 |
| IVANA checkout SDK         | `C:\Projects\ivana-checkout-sdk`             | `SteveTambo/ivana-checkout-sdk`       | `@habix/ivana-checkout`, Solana                                      |
| IVANA EVM checkout SDK     | `C:\Projects\ivana-evm-checkout-sdk`         | `SteveTambo/ivana-evm-checkout-sdk`   | EVM checkout SDK                                                     |
| IVANA SDK mainnet test     | `C:\Projects\ivana-sdk-mainnet-test`         | none (local only)                     | Scratch harness for the SDKs                                         |
| IVANA dashboard            | `C:\DASHBOARDIVANA\ivanaueyetenantdashboard` | `SteveTambo/ivanaueyetenantdashboard` | Tenant (merchant) dashboard for IVANA                                |

In short: WRHSE is under `C:\merchantwrhse`, the IVANA server and SDKs are
under `C:\Projects`, and the IVANA dashboard is under `C:\DASHBOARDIVANA`.

The Solana and Arc buyer MCPs are separate npm packages and use separate
network-specific burner wallets. The storefront buyer setup section contains
the corresponding setup commands and versions; update it whenever either
package is released. Both are authored in TypeScript and publish compiled
JavaScript. Prepared release targets are Solana `0.4.0` and Arc `0.4.0`. Both require
the `checkout:purchase` agent-key scope and explicit user approval before
signing.

`C:\merchantwrhse\wrhseclient-deploy-accessories` and
`C:\merchantwrhse\wrhseclient.worktrees` are extra checkouts of this repository,
not separate projects.

Deploy order across repositories when a change spans them: IVANA server, then
the WRHSE API, then the storefront. IVANA server and WRHSE API auto-deploy on
push to `main`; deploy the storefront manually from its checkout with
`npm run deploy` and verify it in Cloudflare Workers → `wrhseaifront` →
Deployments. A push to the storefront repository alone does not confirm a
production release.
