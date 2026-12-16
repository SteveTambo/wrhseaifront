import "./BuyerMcpInstallOptions.scss";

export default function BuyerMcpInstallOptions() {
  return (
    <>
      <small>
        Choose a checkout network and install its customer-run buyer MCP. Both
        require Node.js 22 or newer and a WRHSE agent key with{" "}
        <code>checkout:purchase</code> permission. Their burner wallets and
        secrets are separate for each network.
      </small>
      <details className="waiBuyerMcpInstall">
        <summary>Solana buyer MCP · Devnet</summary>
        <div className="waiBuyerMcpInstallBody">
          <small>
            Set <code>WRHSE_BUYER_AGENT_KEY</code> and{" "}
            <code>WRHSE_BUYER_SOLANA_SECRET_KEY</code> as user environment
            variables. Use a dedicated, low-funded Solana devnet burner wallet;
            never use a production key.
          </small>
          <small>Codex</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-buyer-mcp@0.4.1 setup codex</code>
          </pre>
          <small>GitHub Copilot CLI</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-buyer-mcp@0.4.1 setup copilot</code>
          </pre>
          <small>Grok Build</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-buyer-mcp@0.4.1 setup grok</code>
          </pre>
          <a
            href="https://github.com/SteveTambo/wrhsebuyermcp#readme"
            target="_blank"
            rel="noreferrer"
          >
            Solana buyer MCP setup guide
          </a>
        </div>
      </details>
      <details className="waiBuyerMcpInstall">
        <summary>Arc buyer MCP · Arc Testnet</summary>
        <div className="waiBuyerMcpInstallBody">
          <small>
            Arc checkout is limited to Arc Testnet and charges in USDC. Set{" "}
            <code>WRHSE_ARC_BUYER_AGENT_KEY</code> to your WRHSE buyer agent key
            with <code>checkout:purchase</code> permission. If you already use
            the Solana buyer MCP, you can reuse that same key; copy the value
            from <code>WRHSE_BUYER_AGENT_KEY</code> into this Arc variable. Set{" "}
            <code>WRHSE_ARC_BUYER_PRIVATE_KEY</code> to the key for a dedicated,
            pre-funded Arc Testnet burner wallet. Wallet exports are often 64
            hex characters; add an <code>0x</code> prefix before saving the
            variable. The signer only accepts <code>0x</code> plus those 64
            characters, and Codex will not load the tools without it. The MCP
            signs locally; the private key is never sent to WRHSE. No
            WalletConnect project ID, QR pairing, or wallet popup is needed.
          </small>
          <small>Codex</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-arc-buyer-mcp@0.4.0 setup codex</code>
          </pre>
          <small>GitHub Copilot CLI</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-arc-buyer-mcp@0.4.0 setup copilot</code>
          </pre>
          <small>
            Fund the burner with Arc Testnet USDC and native USDC for network
            fees. The quote and approval form show the items subtotal, VAT,
            transaction fee, full amount charged, wallet, and Arc Testnet. Check
            the full charged total: the WRHSE order subtotal omits VAT and fees.
            One approval authorizes an exact allowance transaction and a
            separate router payment transaction. Once completed, the MCP saves a
            local PDF receipt; keep its collection or ticket QR private.
          </small>
        </div>
      </details>
      <small>
        Set both required environment variables before setup, then fully restart
        your selected client.
      </small>
    </>
  );
}
