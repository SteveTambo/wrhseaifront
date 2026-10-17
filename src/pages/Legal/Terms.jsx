import React from "react";
import LegalLayout from "./LegalLayout";

const termsContent = (
  <>
    <p className="legalIntro">
      These Terms of Service ("Terms") govern your access to and use of WRHSE.
      The website, mobile app, and any related services (together, the
      "Platform") are operated by Habix Group ("WRHSE", "we", "us"). By creating
      an account, connecting a wallet, or otherwise using the Platform, you
      agree to these Terms. If you don't agree, don't use the Platform.
    </p>

    <section>
      <h2>1. What WRHSE is</h2>
      <p>
        WRHSE is a Web3 marketplace: a shared platform where independent
        merchants ("Stores") list and sell products directly to buyers. Items
        are paid for in USDC or $HBX via a connected Solana wallet. WRHSE
        provides the storefront, checkout, and payment infrastructure. Each
        Store is responsible for its own product listings, descriptions,
        pricing, fulfillment, shipping, and customer service. WRHSE is not the
        seller of record for products listed by third-party Stores.
      </p>
    </section>

    <section>
      <h2>2. Eligibility and accounts</h2>
      <p>
        You must be at least 18 years old to create an account or make a
        purchase on WRHSE. You're responsible for keeping your account
        credentials confidential and for all activity under your account. Let us
        know immediately if you suspect unauthorized access.
      </p>
    </section>

    <section>
      <h2>3. Wallets and payments</h2>
      <p>
        Purchases are paid for using a self-custodied Solana wallet (e.g.
        Phantom or Solflare) that you connect to the Platform. WRHSE never has
        access to your wallet's private keys or seed phrase, and never collects
        card or bank account details. You are solely responsible for the
        security of your own wallet.
      </p>
      <p>
        Blockchain transactions are irreversible once confirmed. WRHSE cannot
        reverse, cancel, or refund a transaction that has already settled
        on-chain. Network congestion, wallet errors, or sending to an incorrect
        address are risks you accept when using the Platform. Prices shown at
        checkout, including VAT and any transaction fee, reflect the total
        amount your wallet will be asked to approve.
      </p>
    </section>

    <section>
      <h2>4. Orders, delivery, and returns</h2>
      <p>
        Once you complete checkout, your order is placed directly with the
        Store(s) that listed the purchased item(s). Shipping timelines, return
        policies, and order fulfillment are set and handled by each individual
        Store, not by WRHSE.
      </p>
      <p>
        <strong>WRHSE does not ship anything.</strong> We operate the
        marketplace and the payment flow; we do not package, dispatch, carry,
        insure, or track any order. We hold no stock and use no carriers of our
        own. The delivery address you enter at checkout is passed to the Store
        so that they can deliver to you, and every question about whether, when,
        and how an order arrives is answered by that Store.
      </p>
      <p>
        This means the Store, not WRHSE, is responsible for delivery costs,
        delivery times, customs and import charges, and for anything that is
        lost, delayed, or damaged in transit. If something has gone wrong with
        an order, contact us via the Contact link and we will connect you with
        the relevant Store, but the resolution is theirs to provide.
      </p>
      <p>
        If you're collecting an order in person rather than having it shipped,
        your receipt carries a one-time QR code. The Store scans it when they
        hand the order over, and that scan, not the time you paid, is what marks
        the order delivered. Keep your receipt until you've collected your
        order; if it's lost before then, contact the Store directly.
      </p>
    </section>

    <section>
      <h2>5. Merchant accounts</h2>
      <p>
        If you register as a merchant, you're responsible for the accuracy of
        your listings, for having the right to sell what you list, for
        fulfilling orders you accept, and for configuring your own payment
        settlement details correctly. WRHSE may remove listings or suspend
        merchant accounts that violate these Terms or applicable law.
      </p>
      <p>
        <strong>Fees.</strong> WRHSE charges a 1.6% transaction fee on every
        sale, added at checkout and paid in the same transaction as the order. A
        public store also pays a 150 USDC annual public store fee when it
        applies to be listed, which covers the review and one year of public
        listing; it is paid again for each further year the store stays public.
        Switching a store to private and back to public within a year you have
        already paid for costs nothing more. Private stores pay no annual fee. A
        store whose application is rejected pays the fee again when it
        reapplies.
      </p>
      <p>
        <strong>Delivery is entirely yours to arrange and pay for.</strong>{" "}
        WRHSE provides no shipping service of any kind: no carrier accounts, no
        labels, no packaging, no tracking, no insurance, and no returns
        handling. When a buyer orders from you, you receive their delivery
        details in your dashboard and it is on you to get the goods to them
        choosing the courier, covering the cost unless you have charged for it,
        meeting whatever timeline you advertised, and dealing with anything
        lost, delayed, damaged, or returned.
      </p>
      <p>
        You are also responsible for making your own delivery terms clear to
        buyers before they pay: where you ship to, what it costs, and how long
        it takes, since WRHSE cannot answer any of that on your behalf. Buyers
        who are let down on delivery will hold you responsible, and repeated
        failures are grounds for suspending a merchant account under these
        Terms.
      </p>
      <p>
        An order is marked delivered only by scanning the QR code on the buyer's
        receipt as you hand it over. That scan is the record of when the order
        actually changed hands, and it protects you as much as the buyer. There
        is no way to mark an order delivered without it.
      </p>
    </section>

    <section>
      <h2>6. Prohibited conduct</h2>
      <ul>
        <li>Listing counterfeit, stolen, or illegal goods</li>
        <li>
          Attempting to circumvent, disable, or interfere with the Platform's
          security or payment systems
        </li>
        <li>Using the Platform for money laundering or sanctions evasion</li>
        <li>Impersonating another person or entity</li>
        <li>
          Scraping, reverse-engineering, or reselling access to the Platform
        </li>
      </ul>
    </section>

    <section>
      <h2>7. Disclaimers</h2>
      <p>
        The Platform is provided "as is" without warranties of any kind, express
        or implied. WRHSE does not guarantee uninterrupted or error-free
        operation, and is not responsible for the quality, safety, legality, or
        delivery of items sold by third-party Stores.
      </p>
    </section>

    <section>
      <h2>8. Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, WRHSE and Habix Group won't be
        liable for indirect, incidental, or consequential damages arising from
        your use of the Platform, including losses related to wallet security,
        blockchain network issues, or third-party Store conduct.
      </p>
    </section>

    <section>
      <h2>9. Changes and termination</h2>
      <p>
        We may update these Terms from time to time; the "Last updated" date
        above will reflect the latest revision. We may suspend or terminate
        access to the Platform for any account that violates these Terms.
      </p>
    </section>

    <section>
      <h2>10. Governing law</h2>
      <p>
        These Terms are governed by the laws of Kenya, without regard to
        conflict-of-law principles.
      </p>
    </section>

    <section>
      <h2>11. Contact</h2>
      <p>
        Questions about these Terms? Reach us via the Contact link in the
        navigation bar, or at{" "}
        <a href="mailto:main@habixgroup.top">main@habixgroup.top</a>.
      </p>
    </section>
  </>
);

const Terms = () => (
  <LegalLayout title="Terms of Service" updated="October 5, 2026">
    {termsContent}
  </LegalLayout>
);

export default Terms;
