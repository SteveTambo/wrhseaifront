1. Unzip over your project root and overwrite.
2. DELETE .eslintrc.cjs (legacy config, ignored by ESLint 9). A zip cannot delete files.
3. Run: npm ci
   (this also installs the husky pre-commit hook: lint + format on staged files)
4. Verify: npm run lint && npm run typecheck && npm run lint:styles && npm test && npm run build && npm run check:bundle
