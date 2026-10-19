import i18n from "./index";
import lazyMessages from "./messages/en.lazy.json";

// Messages used only by lazily loaded routes (the merchant console, profile,
// account payments, legal and information pages). They live in their own
// file so the first page load does not carry them. A module that uses one of
// these messages imports this file, which registers them before it runs;
// `npm run check:i18n` fails when it does not.
i18n.addResourceBundle("en", "translation", lazyMessages, true, true);

export default lazyMessages;
