import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dictionaryUrl = new URL("../src/i18n/messages/en.json", import.meta.url);
const lazyUrl = new URL("../src/i18n/messages/en.lazy.json", import.meta.url);
const portugueseUrl = new URL(
  "../src/i18n/messages/pt-BR.json",
  import.meta.url,
);
const portugueseLazyUrl = new URL(
  "../src/i18n/messages/pt-BR.lazy.json",
  import.meta.url,
);
const swahiliUrl = new URL("../src/i18n/messages/sw.json", import.meta.url);
const swahiliLazyUrl = new URL(
  "../src/i18n/messages/sw.lazy.json",
  import.meta.url,
);
const frenchUrl = new URL("../src/i18n/messages/fr.json", import.meta.url);
const frenchLazyUrl = new URL(
  "../src/i18n/messages/fr.lazy.json",
  import.meta.url,
);
const germanUrl = new URL("../src/i18n/messages/de.json", import.meta.url);
const germanLazyUrl = new URL(
  "../src/i18n/messages/de.lazy.json",
  import.meta.url,
);
const eagerDictionary = JSON.parse(await readFile(dictionaryUrl, "utf8"));
// Route-only messages load separately (src/i18n/lazy.ts); the guard checks
// both files as one dictionary.
const lazyDictionary = JSON.parse(await readFile(lazyUrl, "utf8"));
const portugueseDictionary = JSON.parse(await readFile(portugueseUrl, "utf8"));
const portugueseLazyDictionary = JSON.parse(
  await readFile(portugueseLazyUrl, "utf8"),
);
const swahiliDictionary = JSON.parse(await readFile(swahiliUrl, "utf8"));
const swahiliLazyDictionary = JSON.parse(
  await readFile(swahiliLazyUrl, "utf8"),
);
const frenchDictionary = JSON.parse(await readFile(frenchUrl, "utf8"));
const frenchLazyDictionary = JSON.parse(await readFile(frenchLazyUrl, "utf8"));
const germanDictionary = JSON.parse(await readFile(germanUrl, "utf8"));
const germanLazyDictionary = JSON.parse(await readFile(germanLazyUrl, "utf8"));
function mergeDictionaries(base, additions) {
  const merged = { ...base };
  for (const [key, value] of Object.entries(additions)) {
    const current = merged[key];
    merged[key] =
      value && typeof value === "object" && !Array.isArray(value)
        ? mergeDictionaries(
            current && typeof current === "object" ? current : {},
            value,
          )
        : value;
  }
  return merged;
}

const dictionary = mergeDictionaries(eagerDictionary, lazyDictionary);
const lazySections = Object.keys(lazyDictionary);
const requiredMessages = [
  "nav.shop",
  "nav.storeInformation",
  "nav.contact",
  "nav.login",
  "nav.signup",
  "auth.loginTitle",
  "auth.signupTitle",
  "auth.usernameOrEmail",
  "auth.password",
  "auth.username",
  "auth.email",
  "cart.empty",
  "cart.proceed",
  "cart.subtotal",
  "cart.emptyConfirmTitle",
  "cart.details.cryptoConsent",
  "cart.paymentModes.connectedWallet",
  "cart.evm.paymentNotice",
  "cart.itemSize",
  "cart.decreaseQuantityOf",
  "cart.seats",
  "cart.eventStages.early_bird",
  "checkout.payUsing",
  "checkout.fullName",
  "checkout.totalToPay",
  "checkout.processing.title",
  "checkout.processing.progressLabel",
  "checkout.processing.keepOpenNote",
  "checkout.feePayment.paymentConfirmed",
  "checkout.feePayment.transaction",
  "checkout.feePayment.retryInProgress",
  "checkout.feePayment.confirmTransaction",
  "checkout.feePayment.keepWindowOpen",
  "checkout.feePayment.connectWalletFirst",
  "checkout.scan.instructionWallet",
  "checkout.scan.recheck",
  "cart.foodOrderSummary",
  "checkout.success.title",
  "checkout.success.receiptSent",
  "checkout.success.trySavingNow",
  "catalog.categories",
  "catalog.subcategories",
  "catalog.maximumPrice",
  "catalog.lowestPriceFirst",
  "catalog.noProductsMatch",
  "catalog.scrollProductsLeft",
  "catalog.noStores",
  "store.explore",
  "store.separateCheckouts",
  "store.notFound",
  "store.messageMerchant",
  "store.reportTitle",
  "store.reportReasons.suspectedScam",
  "area.poweredBy",
  "product.addToCart",
  "product.chooseSize",
  "product.newCartTitle",
  "product.reportReasons.misleading",
  "product.addedToCart",
  "product.foodCartReset",
  "product.oneScreeningPerCheckout",
  "home.featuredProducts",
  "home.accessibilityHeadline",
  "home.trendingProducts",
  "home.events",
  "home.cinemaTitle",
  "home.beautyTitle",
  "home.foodTitle",
  "donate.button",
  "donate.title",
  "donate.consent",
  "donate.pay",
  "donate.finalizing",
  "donate.confirmed",
  "donate.errors.invalidAmount",
  "donate.errors.consentRequired",
  "donate.errors.mayHaveBeenSent",
  "donate.errors.recordDelayed",
  "donate.location.notDelivering",
  "fees.defaults.paymentStart",
  "fees.payWithToken",
  "fees.scanToPay",
  "fees.totalToPay",
  "fees.publication.applicationNote",
  "fees.publication.feeConfirmed",
  "fees.publication.paidUpdateFailure",
  "fees.advertising.submittedBody",
  "fees.advertising.reviewNote",
  "fees.advertising.paidUpdateFailure",
  "fees.agentPro.summary",
  "fees.agentPro.paidUpdateFailure",
  "fees.agentPro.freeIncludes",
  "cart.updateBanner",
  "cart.reload",
  "categories.comingSoon",
  "categories.moreCount",
  "search.panelLabel",
  "search.noMatch",
  "search.productCount_one",
  "search.productCount_other",
  "seats.choose",
  "seats.selected_other",
  "seats.pickUpTo",
  "reviews.title",
  "reviews.publicAs",
  "reviews.errors.saveFailed",
  "report.intro",
  "report.submitted",
  "nav.logout",
  "nav.cartLabel",
  "walletDialog.title",
  "walletDialog.openIn",
  "footer.aboutBody",
  "footer.contactBody",
  "mailingList.consent",
  "newsletter.title",
  "newsletter.interestedIn",
  "newsletter.consent",
  "install.homeTitle",
  "install.inAppLead",
  "ticketScanner.hint",
  "contactPage.sendFailed",
  "contactPage.emailDirectly",
  "card.screening",
  "pagesText.wishlist.productCategory",
  "pagesText.wishlist.marketplace",
  "pagesText.wishlist.saveProduct",
  "pagesText.wishlist.removeProduct",
  "pagesText.wishlist.saveStore",
  "pagesText.wishlist.removeStore",
  "pagesText.wishlist.favoriteSaving",
  "pagesText.wishlist.favoriteSaved",
  "pagesText.wishlist.favoriteRemoved",
  "pagesText.wishlist.favoriteError",
  "list.noMatch",
  "errors.somethingWrong",
  "errors.chunkMessage",
  "toast.dismiss",
  "slider.next",
];

// Interpolated values and markup tags a message must keep, so a rewrite
// cannot silently drop an amount, a name or a link.
const requiredPlaceholders = {
  "donate.title": ["{{storeName}}"],
  "donate.consent": ["<strong>", "<terms>", "<privacy>"],
  "donate.pay": ["{{amount}}"],
  "donate.finalizing": ["{{amount}}"],
  "donate.confirmed": ["{{amount}}", "{{storeName}}"],
  "donate.location.notDelivering": ["{{countries}}"],
  "fees.payWithToken": ["{{token}}"],
  "fees.publication.feeConfirmed": ["{{amount}}"],
  "fees.advertising.submittedBody": ["{{amount}}", "{{month}}"],
  "fees.agentPro.freeIncludes": ["{{fee}}"],
  "fees.agentPro.activeUntil": ["{{date}}"],
  "cart.details.cryptoConsent": ["<strong>", "<terms>", "<privacy>"],
  "categories.moreCount": ["{{count}}"],
  "search.noMatch": ["{{query}}"],
  "search.productCount_other": ["{{count}}"],
  "seats.selected_other": ["{{count}}", "{{seats}}"],
  "seats.pickUpTo": ["{{max}}"],
  "reviews.publicAs": ["{{username}}"],
  "nav.cartLabel": ["{{count}}"],
  "walletDialog.openIn": ["{{wallet}}"],
  "footer.contactBody": ["<contact>"],
  "mailingList.consent": ["<privacy>"],
  "newsletter.rewardOffer": ["<strong>", "{{points}}"],
  "newsletter.rewardAdded": ["{{points}}"],
  "newsletter.consent": ["<privacy>"],
  "install.inAppLead": ["{{app}}"],
  "install.step2": ["<b>"],
  "contactPage.sendFailed": ["{{email}}"],
  "contactPage.emailDirectly": ["<email>", "{{email}}"],
  "pagesText.wishlist.saveProduct": ["{{name}}"],
  "pagesText.wishlist.removeProduct": ["{{name}}"],
  "pagesText.wishlist.saveStore": ["{{name}}"],
  "pagesText.wishlist.removeStore": ["{{name}}"],
  "pagesText.wishlist.favoriteSaved": ["{{name}}"],
  "pagesText.wishlist.favoriteRemoved": ["{{name}}"],
};

function collectInvalidMessages(value, prefix = "") {
  return Object.entries(value).flatMap(([key, child]) => {
    const messageKey = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") {
      return child.trim() ? [] : [messageKey];
    }
    if (child && typeof child === "object" && !Array.isArray(child)) {
      return collectInvalidMessages(child, messageKey);
    }
    return [messageKey];
  });
}

function getMessage(key) {
  return getMessageFrom(dictionary, key);
}

function getMessageFrom(source, key) {
  return key.split(".").reduce((value, part) => value?.[part], source);
}

const missing = requiredMessages.filter((key) => {
  const value = getMessage(key);
  return typeof value !== "string" || value.trim().length === 0;
});
const invalid = collectInvalidMessages(dictionary);

// Every top-level section must still hold messages.
const emptySections = Object.entries(dictionary)
  .filter(
    ([, value]) =>
      !value || typeof value !== "object" || Object.keys(value).length === 0,
  )
  .map(([key]) => key);

const lostPlaceholders = Object.entries(requiredPlaceholders).flatMap(
  ([key, tokens]) => {
    const value = getMessage(key);
    if (typeof value !== "string") return [`${key} (missing)`];
    return tokens
      .filter((token) => !value.includes(token))
      .map((token) => `${key} lost ${token}`);
  },
);

function compareLocale(source, target, label, prefix = "") {
  const problems = Object.entries(source).flatMap(([key, value]) => {
    const messageKey = prefix ? `${prefix}.${key}` : key;
    const translated = target?.[key];
    if (typeof value === "string") {
      if (typeof translated !== "string")
        return [`${messageKey} (missing ${label})`];
      if (!translated.trim()) return [`${messageKey} (empty in ${label})`];
      const tokens = (text) =>
        text.match(/\{\{[^}]+\}\}|<\/?[A-Za-z][^>]*>/g)?.sort() ?? [];
      return JSON.stringify(tokens(value)) ===
        JSON.stringify(tokens(translated))
        ? []
        : [`${messageKey} (placeholder or markup mismatch)`];
    }
    if (!translated || typeof translated !== "object")
      return [`${messageKey} (missing ${label} section)`];
    return compareLocale(value, translated, label, messageKey);
  });
  if (target && typeof target === "object") {
    for (const key of Object.keys(target)) {
      if (!(key in source)) {
        problems.push(
          `${prefix ? `${prefix}.` : ""}${key} (extra in ${label})`,
        );
      }
    }
  }
  return problems;
}
const missingPortuguese = [
  ...compareLocale(eagerDictionary, portugueseDictionary, "pt-BR"),
  ...compareLocale(lazyDictionary, portugueseLazyDictionary, "pt-BR"),
];
const missingSwahili = [
  ...compareLocale(eagerDictionary, swahiliDictionary, "sw"),
  ...compareLocale(lazyDictionary, swahiliLazyDictionary, "sw"),
];
const missingFrench = [
  ...compareLocale(eagerDictionary, frenchDictionary, "fr"),
  ...compareLocale(lazyDictionary, frenchLazyDictionary, "fr"),
];
const missingGerman = [
  ...compareLocale(eagerDictionary, germanDictionary, "de"),
  ...compareLocale(lazyDictionary, germanLazyDictionary, "de"),
];

// Every literal key used in source must exist (plural keys resolve through
// _one/_other), so a removed message cannot hide behind a fallback.
const srcRoot = fileURLToPath(new URL("../src/", import.meta.url));
async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return /\.(tsx?|jsx?)$/.test(entry.name) &&
        !/\.(test|spec)\./.test(entry.name)
        ? [full]
        : [];
    }),
  );
  return nested.flat();
}
const usedKeyPattern =
  /(?:\bt\(|\bi18n\.t\(|\bi18nKey=)\s*\{?\s*["']([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)+)["']/g;
const unknownKeys = [];
const missingLazyImport = [];
for (const file of await sourceFiles(srcRoot)) {
  const text = await readFile(file, "utf8");
  for (const match of text.matchAll(usedKeyPattern)) {
    const key = match[1];
    const known = [key, `${key}_one`, `${key}_other`].some(
      (candidate) => typeof getMessage(candidate) === "string",
    );
    const eagerlyAvailable = [key, `${key}_one`, `${key}_other`].some(
      (candidate) =>
        typeof getMessageFrom(eagerDictionary, candidate) === "string",
    );
    if (!known) unknownKeys.push(`${key} (${path.relative(srcRoot, file)})`);
    if (
      lazySections.includes(key.split(".")[0]) &&
      !eagerlyAvailable &&
      !text.includes('i18n/lazy"') &&
      !missingLazyImport.includes(path.relative(srcRoot, file))
    )
      missingLazyImport.push(path.relative(srcRoot, file));
  }
}

if (
  missing.length > 0 ||
  invalid.length > 0 ||
  emptySections.length > 0 ||
  lostPlaceholders.length > 0 ||
  missingPortuguese.length > 0 ||
  missingSwahili.length > 0 ||
  missingFrench.length > 0 ||
  missingGerman.length > 0 ||
  unknownKeys.length > 0 ||
  missingLazyImport.length > 0
) {
  if (missing.length > 0)
    console.error(
      `Missing required translation messages:\n- ${missing.join("\n- ")}`,
    );
  if (invalid.length > 0)
    console.error(
      `Empty or invalid translation messages:\n- ${invalid.join("\n- ")}`,
    );
  if (emptySections.length > 0)
    console.error(
      `Empty translation sections:\n- ${emptySections.join("\n- ")}`,
    );
  if (lostPlaceholders.length > 0)
    console.error(
      `Messages that lost a value or tag:\n- ${lostPlaceholders.join("\n- ")}`,
    );
  if (missingPortuguese.length > 0)
    console.error(
      `Brazilian Portuguese messages are incomplete or changed placeholders:\n- ${missingPortuguese.join("\n- ")}`,
    );
  if (missingSwahili.length > 0)
    console.error(
      `Swahili messages are incomplete or changed placeholders:\n- ${missingSwahili.join("\n- ")}`,
    );
  if (missingFrench.length > 0)
    console.error(
      `French messages are incomplete or changed placeholders:\n- ${missingFrench.join("\n- ")}`,
    );
  if (missingGerman.length > 0)
    console.error(
      `German messages are incomplete or changed placeholders:\n- ${missingGerman.join("\n- ")}`,
    );
  if (unknownKeys.length > 0)
    console.error(
      `Source uses messages missing from en.json:\n- ${unknownKeys.join("\n- ")}`,
    );
  if (missingLazyImport.length > 0)
    console.error(
      `Files using route-only messages without importing i18n/lazy:\n- ${missingLazyImport.join("\n- ")}`,
    );
  process.exitCode = 1;
} else {
  console.log(
    `English, Brazilian Portuguese, Swahili, French and German dictionaries are valid (${requiredMessages.length} required messages).`,
  );
}
