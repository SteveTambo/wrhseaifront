module.exports = {
  root: true,
  env: {
    browser: true,
    es2022: true,
    node: true,
  },
  extends: ["eslint:recommended", "plugin:react/recommended", "plugin:react-hooks/recommended"],
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
    ecmaFeatures: { jsx: true },
  },
  settings: {
    react: { version: "detect" },
  },
  ignorePatterns: ["dist/", "node_modules/", "android/"],
  rules: {
    "react/react-in-jsx-scope": "off",
    "react/prop-types": "off",
    // Store and legal copy is authored as normal prose; flagging every
    // apostrophe makes lint noisy without improving the rendered output.
    "react/no-unescaped-entities": "off",
    // React 18 doesn't recognise the camelCase `fetchPriority` prop and
    // warns on it; the lowercase attribute passes straight through to the
    // DOM, which is what Slider.jsx relies on.
    "react/no-unknown-property": ["error", { ignore: ["fetchpriority"] }],
  },
};
