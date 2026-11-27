export default function BuyerMcpInstallOptions() {
  return (
    <>
      <small>
        Choose a checkout network and install its customer-run buyer MCP. Both
        use Node.js 22 or newer and your WRHSE agent key with{" "}
        <code>checkout:purchase</code> permission.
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
            <code>npx --yes wrhse-buyer-mcp@0.1.15 setup codex</code>
          </pre>
          <small>GitHub Copilot CLI</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-buyer-mcp@0.1.15 setup copilot</code>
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
            Set <code>WRHSE_ARC_BUYER_AGENT_KEY</code> to your WRHSE buyer agent
            key with <code>checkout:purchase</code> permission. If you already
            use the Solana buyer MCP, you can reuse that same key; copy the
            value from <code>WRHSE_BUYER_AGENT_KEY</code> into this Arc
            variable. No WalletConnect project ID is needed; WRHSE bundles its
            project configuration with the MCP. Pair an Arc-compatible wallet
            over WalletConnect. No wallet private key is entered in the MCP.
          </small>
          <small>Codex</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-arc-buyer-mcp@0.1.1 setup codex</code>
          </pre>
          <small>GitHub Copilot CLI</small>
          <pre className="waiSkillCommand waiBuyerMcpCommand">
            <code>npx --yes wrhse-arc-buyer-mcp@0.1.1 setup copilot</code>
          </pre>
          <small>
            Fund the wallet with Arc Testnet USDC. The wallet must support
            EIP-5792 atomic calls. Pairing does not approve a payment; review
            the MCP approval form and wallet confirmation separately.
          </small>
        </div>
      </details>
      <small>
        Set the required agent key before setup, then restart the selected
        client.
      </small>
    </>
  );
}
