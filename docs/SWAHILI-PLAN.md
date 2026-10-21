# Swahili (`sw`) for WRHSE and the IVANA dashboard

## Goal

Add Swahili as a third interface language in both apps. All 16 live stores are in
Kenya, so this is the next language with real buyers behind it. Merchant-entered
content (product and store text) stays data and is not translated.

## Principles

- Additive only. English and Brazilian Portuguese behave exactly as before; no
  payment, API or schema change (hackathon freeze).
- The default language and the SSR/first-render language stay English, so
  hydration is unchanged. Swahili loads on demand like pt-BR.
- Every English message gets a Swahili one with the same `{{placeholders}}` and
  the same markup tags (`<strong>`, `<1>` and so on). `check:i18n` enforces it.
- Natural, everyday Kenyan Swahili, not word-for-word. Keep brand and technical
  names untouched.

## Glossary (all streams use these)

Keep as-is: WRHSE, IVANA, Solana, USDC, HBX, Phantom, Solflare, Base, Polygon,
Cloudinary, QR, API, URL, wallet, token, email, PDF, CSV, NFT.

| English       | Swahili       | English        | Swahili             |
| ------------- | ------------- | -------------- | ------------------- |
| Shop          | Duka / Nunua  | Store          | Duka                |
| Cart          | Kikapu        | Checkout       | Malipo              |
| Pay / Payment | Lipa / Malipo | Order          | Oda                 |
| Buyer         | Mnunuzi       | Merchant       | Mfanyabiashara      |
| Seller        | Muuzaji       | Product        | Bidhaa              |
| Area          | Eneo          | Category       | Kategoria           |
| Settings      | Mipangilio    | Log in         | Ingia               |
| Sign up       | Jisajili      | Log out        | Toka                |
| Account       | Akaunti       | Password       | Nenosiri            |
| Search        | Tafuta        | Save / Cancel  | Hifadhi / Ghairi    |
| Delete / Edit | Futa / Hariri | Ticket         | Tiketi              |
| Event         | Tukio         | Status         | Hali                |
| Message       | Ujumbe        | Support        | Msaada              |
| Receipt       | Risiti        | Public/Private | Hadharani / Faragha |

Tone: friendly and direct, "wewe" form (use "Unaweza…", "Ingiza…"). Button labels
short. Currency, amounts and addresses are never translated.

## Streams

Translation output for the WRHSE streams goes to `docs/sw-parts/<stream>.json`
(a JSON object with the same key paths as the English source, only the keys the
stream owns). The coordinator merges the parts into `sw.json` / `sw.lazy.json` and
deletes `docs/sw-parts/`. Agents never edit `src/`, wire the language, or touch
another stream's file.

| Stream | Repo                     | Source (English)                                                                                                                                                                                                                                                                 | Output                                           |
| ------ | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| W1     | wrhseclient              | `en.json` top-level: nav, auth, cart, catalog, store, product, area, home, checkout, donate, fees                                                                                                                                                                                | `docs/sw-parts/w1.json`                          |
| W2     | wrhseclient              | `en.json` top-level: every other section (categories, search, seats, reviews, report, walletDialog, footer, mailingList, newsletter, install, ticketScanner, contactPage, card, list, errors, toast, slider, verify, storeMap, ads, ui, language)                                | `docs/sw-parts/w2.json`                          |
| W3     | wrhseclient              | `en.lazy.json` `pagesText`: eula, legalLayout, privacy, terms, ivanaContent, ivanaDashboardCta, ivanaHero, ivanaKeyGraphic, ivanaScanGraphic, ivanaSettlementGraphics, whatIsIvana, agenticAiCapabilities, agenticAiHero, agenticAiSections, whatIsAgenticAi                     | `docs/sw-parts/w3.json` (`{"pagesText": {...}}`) |
| W4     | wrhseclient              | `en.lazy.json` `pagesText`: discoveryGraphics, homeScreenGraphic, orderGraphics, ticketGraphics, walletWalkthrough, whatIsWrhse, whatIsWrhseAssistantSection, whatIsWrhseContent, whatIsWrhseFulfillmentSections, whatIsWrhseIntro, whatIsWrhseMerchantSections, merchantSidebar | `docs/sw-parts/w4.json` (`{"pagesText": {...}}`) |
| W5     | wrhseclient              | `en.lazy.json` `merchant`: the keys from `storeReviewStatus` through `productCatalogFields` inclusive, in file order                                                                                                                                                             | `docs/sw-parts/w5.json` (`{"merchant": {...}}`)  |
| W6     | wrhseclient              | `en.lazy.json` `merchant`: every key after `productCatalogFields` to the end                                                                                                                                                                                                     | `docs/sw-parts/w6.json` (`{"merchant": {...}}`)  |
| W7     | wrhseclient              | `en.lazy.json`: merchantDocs, profile, agentAccess                                                                                                                                                                                                                               | `docs/sw-parts/w7.json`                          |
| W8     | wrhseclient              | `en.lazy.json`: merchantMsg, profileMsg, payments, chains, pager, status                                                                                                                                                                                                         | `docs/sw-parts/w8.json`                          |
| D1     | ivanaueyetenantdashboard | all of `src/i18n/messages/en/*.json` → `src/i18n/messages/sw/*.json` (same file names), plus the wiring listed below                                                                                                                                                             | the dashboard repo                               |

Keys that are empty objects or hold no strings in the English source are left out
of the parts; the merge copies the structure back.

### Dashboard wiring (D1 owns it)

`src/i18n/index.ts` (`AppLanguage` gains `"sw"`, third glob, `supportedLngs`,
`readSavedLanguage`, `currentLocale` returning a real `sw` locale for date/number
formatting), `src/components/languageSelector/LanguageSelector.tsx` (a Swahili
option, label "SW"), `scripts/check-translations.mjs` (compare `sw` against `en`
file by file, same as pt-BR) and any test that lists the languages.

### WRHSE wiring (coordinator, after the parts land)

`src/i18n/index.ts` (`AppLanguage`, `supportedLngs`, `loadSwahili`,
`savedLanguage`, `preloadSavedLanguage`, `setAppLanguage`),
`src/components/Navbar/LanguageSelector.tsx` (SW option),
`scripts/check-translations.mjs` (also compare `sw.json` / `sw.lazy.json` to the
English files), `src/i18n/index.test.ts`.

## Done when

- Every stream's part has all the keys it owns and the same placeholders.
- `npm run check:i18n` passes in both repos with `sw` compared to `en`.
- Switching to SW in either app shows Swahili and persists across reloads; EN and
  PT-BR still work.
- Lint, typecheck, stylelint, file-size and complexity checks, the full test suite
  and `npm run build` (storefront) pass.

## Coordinator steps and deploy order

1. Merge parts, wire WRHSE, run the full storefront checks and one build.
2. Verify in the built-in browser: switch to SW on the home page, a store page,
   the cart, a merchant page; check text overflow (Swahili runs longer than
   English) at 375 px.
3. Push the dashboard first (already has the footer commit), then the storefront.
   Both auto-deploy. Check the live sites afterwards.
4. Add the dated row to `HACKATHON-2026-DEVELOPMENT.md`, record the rule in the
   stack docs, run `npm run codedocs`.

## Needs a human

Swahili for the legal pages (`eula`, `privacy`, `terms`), the checkout and the
payment wording should be reviewed by a native speaker before it is relied on.
