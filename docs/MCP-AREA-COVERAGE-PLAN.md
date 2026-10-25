# Merchant agent coverage by marketplace area

Goal: a merchant's agent can add and edit products in every marketplace area
with the same rules the merchant app applies, using only the documented scopes.

## Principles

- The agent uses the merchant API's own rules (`lib/productUpdate.ts`,
  `lib/schemas.ts`, `lib/cinema.ts`), never a looser copy.
- No new scope is needed: `catalog:draft` (Free), `catalog:publish`,
  `catalog:direct_publish`, `catalog:write` and `catalog:manage` (Pro) already
  cover create, publish, edit and categories. Free stays drafts only.
- Locked after publication stays locked: title, event date and stage, cinema
  capacity and schedule.

## Baseline audit (before implementation)

| Area                                                             | Add             | Edit                                                     |
| ---------------------------------------------------------------- | --------------- | -------------------------------------------------------- |
| Fashion                                                          | yes             | **sizes** could not be changed                           |
| Sneakers                                                         | yes (validated) | stock by EU size added in 8d8b685; sizes label too tight |
| Consignment (any area)                                           | yes             | **supplier wallet** could not be changed                 |
| Cinema                                                           | **no**          | price, description, images already work                  |
| Events, Food, Beauty, Books, Accessories, Merchandise, Wholesale | yes             | yes                                                      |

The Fashion sizes gap is closed: MCP agents can add optional apparel sizes and
set stock per size, and can update both sizes and per-size stock on existing
Fashion products. See `wrhseapi/docs/MERCHANT-MCP.md` for the current contract.

## Streams (one repo, `wrhseapi`)

| Stream | Owned paths                                                                 | Done when                                                                       |
| ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Sizes  | `lib/mcpSizeStock.ts`, `lib/schemas.ts` (export), `lib/merchantMcpTools.ts` | Complete: Fashion apparel sizes and Sneakers EU stock edit through one resolver |
| Wallet | `lib/merchantMcpTools.ts` update patches                                    | Supplier wallet editable; a consignment item can never lose it                  |
| Cinema | `lib/merchantMcpTools.ts` create path                                       | Screenings can be created with the REST rules; edits stay locked                |
| Docs   | `docs/MERCHANT-MCP.md`                                                      | A per-area table of what each scope can do                                      |

## Deploy order

API only (no schema change), then regenerate `CODEDOCS.md`.
