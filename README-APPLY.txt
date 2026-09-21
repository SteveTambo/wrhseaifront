Unzip over your project root and overwrite.
Then DELETE .eslintrc.cjs (legacy, ignored by ESLint 9) and run:
  npm ci
  npm run lint && npm run typecheck && npm test && npm run build && npm run check:bundle
