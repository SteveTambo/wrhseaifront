import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("solanaCluster", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults to mainnet when VITE_SOLANA_CLUSTER is not set", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "");
    const { SOLANA_CLUSTER, SOLANA_CLUSTER_LABEL } =
      await import("./solanaCluster");
    expect(SOLANA_CLUSTER).toBe("mainnet");
    expect(SOLANA_CLUSTER_LABEL).toBe("Mainnet");
  });

  it("uses mainnet when VITE_SOLANA_CLUSTER is mainnet", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "mainnet");
    const { SOLANA_CLUSTER, SOLANA_CLUSTER_LABEL } =
      await import("./solanaCluster");
    expect(SOLANA_CLUSTER).toBe("mainnet");
    expect(SOLANA_CLUSTER_LABEL).toBe("Mainnet");
  });

  it("falls back to mainnet if VITE_SOLANA_CLUSTER is invalid", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "testnet");
    const { SOLANA_CLUSTER, SOLANA_CLUSTER_LABEL } =
      await import("./solanaCluster");
    expect(SOLANA_CLUSTER).toBe("mainnet");
    expect(SOLANA_CLUSTER_LABEL).toBe("Mainnet");
  });

  it("buildSolscanTxUrl appends ?cluster=devnet on devnet", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "devnet");
    const { buildSolscanTxUrl } = await import("./solanaCluster");
    const url = buildSolscanTxUrl("sig123");
    expect(url).toBe("https://solscan.io/tx/sig123?cluster=devnet");
  });

  it("buildSolscanTxUrl does not append cluster on mainnet", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "mainnet");
    const { buildSolscanTxUrl } = await import("./solanaCluster");
    const url = buildSolscanTxUrl("sig123");
    expect(url).toBe("https://solscan.io/tx/sig123");
  });

  it("getSolanaClusterConfig returns correct configuration for devnet", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "devnet");
    vi.stubEnv("VITE_API_URL", "https://api.wrhse.top/api");
    vi.stubEnv("VITE_USDC_MINT_ADDRESS", "");
    const { getSolanaClusterConfig } = await import("./solanaCluster");

    const config = getSolanaClusterConfig();
    expect(config.cluster).toBe("devnet");
    expect(config.label).toBe("Devnet");
    expect(config.rpc).toBe("https://api.wrhse.top/api/solana/rpc");
    expect(config.usdcMint).toBe(
      "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
    );
    expect(config.explorerBase).toBe("https://solscan.io?cluster=devnet");
  });

  it("routes Solana RPC through the configured WRHSE API base", async () => {
    vi.stubEnv("VITE_SOLANA_CLUSTER", "mainnet");
    vi.stubEnv("VITE_API_URL", "https://api.wrhse.top/api/");
    vi.stubEnv("VITE_SOLANA_RPC", "https://legacy.example/secret-key");
    vi.stubEnv("VITE_USDC_MINT_ADDRESS", "custom-mint-address");
    const { getSolanaClusterConfig } = await import("./solanaCluster");

    const config = getSolanaClusterConfig();
    expect(config.cluster).toBe("mainnet");
    expect(config.label).toBe("Mainnet");
    expect(config.rpc).toBe("https://api.wrhse.top/api/solana/rpc");
    expect(config.rpc).not.toContain("legacy.example");
    expect(config.usdcMint).toBe("custom-mint-address");
    expect(config.explorerBase).toBe("https://solscan.io");
  });

  it("restricts CSP images to the Cloudinary delivery host", async () => {
    const { SECURITY_HEADERS } = await import("./securityHeaders.js");
    const policy = SECURITY_HEADERS["Content-Security-Policy"];
    const imageDirective = policy
      .split(";")
      .map((directive) => directive.trim())
      .find((directive) => directive.startsWith("img-src "));
    expect(imageDirective).toBe(
      "img-src 'self' data: blob: https://res.cloudinary.com",
    );
  });
});
