import React from "react";
import LegalLayout from "./LegalLayout";

const privacyContent = (
  <>
    <p className="legalIntro">
      This Privacy Policy explains what information WRHSE (operated by Habix
      Group) collects when you use our website and app, why we collect it, and
      who we share it with. We collect meaningfully less than a typical
      e-commerce site. We never see your card or bank details, since payment
      happens directly through your own connected Solana wallet.
    </p>

    <section>
      <h2>1. Information we collect</h2>
      <p>
        <strong>Account information:</strong> username, email address, and a
        hashed password when you sign up.
      </p>
      <p>
        <strong>Order information:</strong> full name, email, phone number, and
        delivery location, entered at checkout so a Store can fulfill your
        order.
      </p>
      <p>
        <strong>Wallet information:</strong> your public wallet address, once
        you connect a Solana wallet. We never receive or store your private keys
        or seed phrase. That's held entirely by your wallet app (Phantom,
        Solflare, etc.). Your address is kept in your browser only while the tab
        is open, not across sessions; on Android's mobile wallet connection it
        is kept on the device so you can reconnect. Payments on Solana are
        public, so the address you pay from, and what it paid to, can be seen on
        the public ledger by anyone.
      </p>
      <p>
        <strong>Approximate location:</strong> we look up your country from your
        IP address (via a third-party lookup service). It shows the right flag
        in the navigation bar, decides which local stores, products and search
        results you see, and tells checkout whether we deliver to you. Your
        browser remembers the country for a while so it isn't looked up on every
        visit; it is sent with those requests but isn't stored against your
        account.
      </p>
      <p>
        <strong>Mailing list:</strong> if you sign up to the newsletter (the
        pop-up or the form in the footer), we keep your email address, any
        interests you tick, where you signed up and when you agreed. If the
        email matches a WRHSE account, the sign-up reward is recorded against
        that account. To leave the list, email{" "}
        <a href="mailto:main@habixgroup.top">main@habixgroup.top</a>.
      </p>
      <p>
        <strong>Cart data:</strong> the contents of your shopping cart are kept
        in your browser's local storage, not sent to our servers until you check
        out.
      </p>
    </section>

    <section>
      <h2>2. How we use this information</h2>
      <ul>
        <li>To create and secure your account (a login session cookie)</li>
        <li>To process orders and route them to the correct Store</li>
        <li>To verify wallet eligibility before a payment is processed</li>
        <li>To send order confirmations and account-related emails</li>
        <li>To send the newsletter, only to people who signed up for it</li>
        <li>To respond to support requests submitted via Contact</li>
        <li>To prevent fraud and abuse of the Platform</li>
        <li>To find and fix errors that break the Platform</li>
      </ul>
    </section>

    <section>
      <h2>3. Who we share it with</h2>
      <p>
        We share the minimum necessary data with the services that make WRHSE
        work:
      </p>
      <ul>
        <li>
          <strong>The Store you're buying from</strong>. Your order details, so
          they can fulfill it
        </li>
        <li>
          <strong>Our payments processor</strong> (ivanaservertenant), to build
          and verify the on-chain transaction for your order
        </li>
        <li>
          <strong>Cloudinary</strong> hosts product images. No personal data is
          sent here
        </li>
        <li>
          <strong>Resend</strong> sends transactional emails (password resets,
          order confirmations) on our behalf
        </li>
        <li>
          <strong>Sentry</strong> receives an automatic error report when
          something breaks on the website, in the app or on our servers: what
          failed, the page or request it happened on, and your browser and
          device type. Login cookies, form contents, ticket and order codes and
          link tokens are removed before a report is sent, and we don&apos;t
          attach your name or contact details to it
        </li>
        <li>
          <strong>Solana RPC providers</strong> (e.g. Alchemy) handle the
          requests your browser makes to the Solana network: reading your
          wallet's public token balances, and sending and confirming your
          payment. Because those requests come straight from your device, the
          provider can see your IP address alongside your wallet address and the
          transactions you send. The transactions and balances themselves are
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
        We keep account and order data for as long as your account is active.
        You can delete your account at any time and your data is removed, apart
        from one anonymous record that prevents repeat rewards; see Section 6.
      </p>
    </section>

    <section>
      <h2>6. Your rights</h2>
      <p>
        You can delete your account yourself at any time, without asking us
        first: go to <strong>Account settings &rarr; Delete account</strong>.
        This permanently removes your login, your store with its products,
        categories, orders and tickets, your saved payments key, your mailing
        list entry, your contact and support messages, and every audit record
        that names you. The one thing we keep is an anonymous reward record, so
        that deleting an account and signing up again with the same email
        can&apos;t earn the sign-up and mailing-list rewards twice. It holds a
        one-way fingerprint of your email (it can&apos;t be turned back into the
        address without a secret only WRHSE&apos;s server has), whether each
        reward was granted, and the status of any reward payout. It has no link
        to an account, name, wallet address or transaction. Payments you made or
        received are on the public Solana blockchain and can&apos;t be erased,
        and the payment service that processes them keeps its own records of
        those payments. Images you uploaded are hosted by Cloudinary and are no
        longer linked to anything on WRHSE.
      </p>
      <p>
        You can also request a copy of the personal data we hold about you, or
        ask us to correct it. Email{" "}
        <a href="mailto:main@habixgroup.top">main@habixgroup.top</a> or use the
        Contact link, and we&apos;ll action it.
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
        We'll update the "Last updated" date above whenever this policy changes
        materially.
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
  </>
);

const Privacy = () => (
  <LegalLayout title="Privacy Policy" updated="October 6, 2026">
    {privacyContent}
  </LegalLayout>
);

export default Privacy;
