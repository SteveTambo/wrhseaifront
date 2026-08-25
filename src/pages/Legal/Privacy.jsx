import React from "react";
import LegalLayout from "./LegalLayout";

const Privacy = () => (
  <LegalLayout title="Privacy Policy" updated="August 25, 2026">
    <p className="legalIntro">
      This Privacy Policy explains what information WRHSE (operated by
      Habix Group) collects when you use our website and app, why we
      collect it, and who we share it with. We collect meaningfully less
      than a typical e-commerce site — we never see your card or bank
      details, since payment happens directly through your own connected
      Solana wallet.
    </p>

    <section>
      <h2>1. Information we collect</h2>
      <p>
        <strong>Account information:</strong> username, email address, and a
        hashed password when you sign up.
      </p>
      <p>
        <strong>Order information:</strong> full name, email, phone number,
        and delivery location — entered at checkout so a Store can fulfill
        your order.
      </p>
      <p>
        <strong>Wallet information:</strong> your public wallet address,
        once you connect a Solana wallet. We never receive or store your
        private keys or seed phrase — that's held entirely by your wallet
        app (Phantom, Solflare, etc.).
      </p>
      <p>
        <strong>Approximate location:</strong> we look up your country from
        your IP address (via a third-party lookup service) purely to show
        the right flag in the navigation bar. This isn't stored against
        your account.
      </p>
      <p>
        <strong>Cart data:</strong> the contents of your shopping cart are
        kept in your browser's local storage, not sent to our servers until
        you check out.
      </p>
    </section>

    <section>
      <h2>2. How we use this information</h2>
      <ul>
        <li>To create and secure your account (a login session cookie)</li>
        <li>To process orders and route them to the correct Store</li>
        <li>To verify wallet eligibility before a payment is processed</li>
        <li>To send order confirmations and account-related emails</li>
        <li>To respond to support requests submitted via Contact</li>
        <li>To prevent fraud and abuse of the Platform</li>
      </ul>
    </section>

    <section>
      <h2>3. Who we share it with</h2>
      <p>
        We share the minimum necessary data with the services that make
        WRHSE work:
      </p>
      <ul>
        <li>
          <strong>The Store you're buying from</strong> — your order details,
          so they can fulfill it
        </li>
        <li>
          <strong>Our payments processor</strong> (ivanaservertenant) — to
          build and verify the on-chain transaction for your order
        </li>
        <li>
          <strong>Cloudinary</strong> — hosts product images; no personal
          data is sent here
        </li>
        <li>
          <strong>Resend</strong> — sends transactional emails (password
          resets, order confirmations) on our behalf
        </li>
        <li>
          <strong>Solana RPC providers</strong> (e.g. Helius) — read your
          wallet's public token balances so we can display them; this is
          public on-chain data
        </li>
      </ul>
      <p>We don't sell your personal information to anyone.</p>
    </section>

    <section>
      <h2>4. Cookies and local storage</h2>
      <p>
        We use one httpOnly cookie to keep you signed in, and your browser's
        local storage to persist your cart and a couple of onboarding/UI
        preferences. We don't use third-party advertising trackers.
      </p>
    </section>

    <section>
      <h2>5. Data retention</h2>
      <p>
        We keep account and order data for as long as your account is
        active, or as needed to resolve disputes and comply with legal
        obligations. You can request deletion of your account at any time —
        see Section 6.
      </p>
    </section>

    <section>
      <h2>6. Your rights</h2>
      <p>
        You can request a copy of the personal data we hold about you, ask
        us to correct it, or ask us to delete your account and associated
        data. Email{" "}
        <a href="mailto:main@habixgroup.top">main@habixgroup.top</a> or use
        the Contact link, and we'll action it.
      </p>
    </section>

    <section>
      <h2>7. Children's privacy</h2>
      <p>
        WRHSE is not intended for anyone under 18, in line with our Terms of
        Service. We don't knowingly collect data from minors.
      </p>
    </section>

    <section>
      <h2>8. Changes to this policy</h2>
      <p>
        We'll update the "Last updated" date above whenever this policy
        changes materially.
      </p>
    </section>

    <section>
      <h2>9. Contact</h2>
      <p>
        Questions about this policy? Reach us via the Contact link in the
        navigation bar, or at{" "}
        <a href="mailto:main@habixgroup.top">main@habixgroup.top</a>.
      </p>
    </section>

    <div className="legalDisclaimer">
      This is a draft template tailored to how WRHSE actually works — it has
      not been reviewed by a lawyer and doesn't cover jurisdiction-specific
      requirements (e.g. GDPR, Kenya's Data Protection Act). Have it
      reviewed by counsel before relying on it in production or app-store
      submissions.
    </div>
  </LegalLayout>
);

export default Privacy;
