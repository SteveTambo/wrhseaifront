import { readFile } from "node:fs/promises";

const dictionaryUrl = new URL("../src/i18n/messages/en.json", import.meta.url);
const dictionary = JSON.parse(await readFile(dictionaryUrl, "utf8"));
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
];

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
  return key.split(".").reduce((value, part) => value?.[part], dictionary);
}

const missing = requiredMessages.filter((key) => {
  const value = getMessage(key);
  return typeof value !== "string" || value.trim().length === 0;
});
const invalid = collectInvalidMessages(dictionary);

if (missing.length > 0 || invalid.length > 0) {
  if (missing.length > 0)
    console.error(
      `Missing required translation messages:\n- ${missing.join("\n- ")}`,
    );
  if (invalid.length > 0)
    console.error(
      `Empty or invalid translation messages:\n- ${invalid.join("\n- ")}`,
    );
  process.exitCode = 1;
} else {
  console.log(
    `Translation dictionary is valid (${requiredMessages.length} required messages).`,
  );
}
