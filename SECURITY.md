# Security Policy

## Supported code

Security fixes are made against the default branch, `main`. This repository does not publish a separate long-term-support policy for older branches or builds.

## Report a vulnerability

Please do not report exploitable details in a public issue, discussion, pull request, or social post.

1. If GitHub's **Report a vulnerability** option is enabled for this repository, use it to create a private report.
2. If private vulnerability reporting is unavailable, contact the repository maintainers privately through GitHub and request a confidential channel before sending technical details.

Include the affected component or commit, impact, prerequisites, and concise reproduction steps. Share only sanitized examples. Do not attach live customer data or the value of any production credential, wallet key, seed phrase, tenant API key, password, or signing key. If a secret may be exposed, identify its type and location without copying the value; revoke or rotate it through the owning service.

This policy covers the WRHSE client, its Worker/SSR layer, and client build configuration. Report issues in the WRHSE API or IVANA payments service to the maintainers of those repositories:

- [WRHSE API](https://github.com/SteveTambo/wrhseaiback)
- [IVANA server](https://github.com/SteveTambo/ivanaservertenant)

## Coordinated disclosure

Maintainers will validate reports and coordinate remediation and disclosure with the reporter when feasible. No response-time or disclosure-date commitment is currently published. Please keep a report private while it is being reviewed and avoid testing against live accounts, production wallets, or customer data without authorization.
