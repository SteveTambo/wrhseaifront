# PCI script inventory and tamper controls

## Authorized browser scripts

| Script                                               | Owner      | Purpose                                         | Authorization                                                                        | Integrity                                                                             |
| ---------------------------------------------------- | ---------- | ----------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| First-party scripts and hashed `/assets/*.js` files  | WRHSE      | Application UI, SSR hydration and lazy routes   | Authorized by WRHSE deployment pipeline; must originate from `https://www.wrhse.top` | CSP restricts loading to `'self'`; deployments use version-controlled builds          |
| `https://upload-widget.cloudinary.com/global/all.js` | Cloudinary | Merchant image and advertising uploads          | Reviewed and allowlisted in `src/lib/scriptIntegrity.ts`                             | SHA-384 pinned in `scriptIntegrity.ts` with `integrity` and `crossorigin="anonymous"` |
| `https://static.cloudflareinsights.com/*`            | Cloudflare | Browser performance and availability analytics  | Reviewed and allowlisted by origin in `src/lib/scriptIntegrity.ts`                   | CSP origin allowlist and runtime script-origin enforcement                            |
| Inline `application/ld+json` data blocks             | WRHSE      | Organization, product and store structured data | Authorized by WRHSE; no executable JavaScript                                        | JSON-LD only                                                                          |

No payment page may load an unlisted script. The production CSP in
`src/lib/securityHeaders.js` blocks scripts outside `'self'` or the reviewed
Cloudinary/Cloudflare origins. The runtime monitor in
`src/lib/scriptIntegrity.ts` removes unauthorized script nodes and reports the
attempt.

## Change detection

The Cloudinary SHA-384 value must be regenerated and reviewed whenever the
third-party script changes. A change intentionally breaks loading until the
new hash is reviewed and approved. The monitor rescans existing script nodes
every 30 seconds and observes DOM additions.

To update the external script:

1. Fetch the script over HTTPS.
2. Calculate its SHA-384 hash.
3. Verify the source, purpose and vendor change in the deployment review.
4. Update `CLOUDINARY_UPLOAD_WIDGET_INTEGRITY` and this inventory.
5. Run the script-integrity tests and deploy through the normal CI pipeline.
