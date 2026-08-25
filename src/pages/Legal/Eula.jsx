import React from "react";
import LegalLayout from "./LegalLayout";

const Eula = () => (
  <LegalLayout title="End User License Agreement" updated="August 25, 2026">
    <p className="legalIntro">
      This End User License Agreement ("EULA") governs your use of the
      WRHSE mobile app (the "App"), published by Habix Group. It applies
      alongside our{" "}
      <a href="/terms">Terms of Service</a> and{" "}
      <a href="/privacy">Privacy Policy</a>, which continue to govern your
      use of the underlying WRHSE marketplace itself.
    </p>

    <section>
      <h2>1. License grant</h2>
      <p>
        Subject to your compliance with this EULA, Habix Group grants you a
        limited, non-exclusive, non-transferable, revocable license to
        install and use the App on a device you own or control, solely for
        your personal, non-commercial use of the WRHSE marketplace.
      </p>
    </section>

    <section>
      <h2>2. Ownership</h2>
      <p>
        The App — its code, design, branding, and content (excluding
        product listings and content supplied by individual Stores) — is
        owned by Habix Group and protected by intellectual property law.
        This EULA doesn't transfer any ownership rights to you.
      </p>
    </section>

    <section>
      <h2>3. Restrictions</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Reverse-engineer, decompile, or disassemble the App</li>
        <li>
          Modify, redistribute, sublicense, or create derivative works of
          the App
        </li>
        <li>
          Use the App to access WRHSE's services in a way that bypasses the
          App itself (e.g. automated scraping)
        </li>
        <li>
          Remove or obscure any proprietary notices contained in the App
        </li>
      </ul>
    </section>

    <section>
      <h2>4. Third-party components</h2>
      <p>
        The App connects to third-party services to function — including
        Solana wallet apps (e.g. Phantom, Solflare) for payments, and image
        hosting via Cloudinary. Your use of those third-party services is
        also governed by their own terms.
      </p>
    </section>

    <section>
      <h2>5. Wallet and financial risk</h2>
      <p>
        The App facilitates cryptocurrency payments through a wallet you
        connect and control. Habix Group is not a custodian of your funds,
        cannot recover a lost wallet or seed phrase, and cannot reverse a
        confirmed on-chain transaction. You use the App's payment features
        entirely at your own risk.
      </p>
    </section>

    <section>
      <h2>6. Updates</h2>
      <p>
        We may release updates to the App to add features, fix bugs, or
        maintain compatibility. Some updates may be required before you can
        continue using the App.
      </p>
    </section>

    <section>
      <h2>7. Termination</h2>
      <p>
        This license is effective until terminated. It terminates
        automatically if you fail to comply with any term here, or if you
        uninstall the App. Habix Group may also revoke this license if your
        WRHSE account is suspended or terminated under our Terms of
        Service.
      </p>
    </section>

    <section>
      <h2>8. Disclaimer of warranties</h2>
      <p>
        The App is provided "as is" and "as available," without warranties
        of any kind, to the fullest extent permitted by law.
      </p>
    </section>

    <section>
      <h2>9. Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, Habix Group is not liable
        for indirect, incidental, or consequential damages arising from
        your installation or use of the App.
      </p>
    </section>

    <section>
      <h2>10. Age requirement</h2>
      <p>
        The App is intended for users 18 years of age or older, consistent
        with our Terms of Service.
      </p>
    </section>

    <section>
      <h2>11. Governing law</h2>
      <p>This EULA is governed by the laws of Kenya.</p>
    </section>

    <section>
      <h2>12. Contact</h2>
      <p>
        Questions about this EULA? Email{" "}
        <a href="mailto:main@habixgroup.top">main@habixgroup.top</a>.
      </p>
    </section>

    <div className="legalDisclaimer">
      This is a draft template written to satisfy app-store submission
      requirements (an EULA is typically required for Android/dApp store
      listings) — it has not been reviewed by a lawyer. Have it reviewed by
      counsel before relying on it for a real submission.
    </div>
  </LegalLayout>
);

export default Eula;
