import type { InjectedProvider } from "./evmWalletProvider";
import {
  disconnectWalletConnectSession,
  ignoreStaleWalletConnectRejections,
} from "./walletConnectErrors";

export const ARC_TESTNET_CHAIN_ID = 5042002;
const ARC_CHAIN = `eip155:${ARC_TESTNET_CHAIN_ID}`;
const ETHEREUM_CHAIN = "eip155:1";
const SWITCH_METHODS = new Set([
  "wallet_addEthereumChain",
  "wallet_switchEthereumChain",
]);

export type WalletConnectProvider = {
  request(input: { method: string; params?: unknown[] }): Promise<unknown>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  on(event: "display_uri", listener: (uri: string) => void): unknown;
  off(event: "display_uri", listener: (uri: string) => void): unknown;
  readonly session?: unknown;
};

type PairingProvider = Pick<WalletConnectProvider, "connect" | "on" | "off">;
type UniversalSessionProvider = {
  session?: unknown;
  disconnect(): Promise<void>;
  request(
    input: { method: string; params?: unknown[] },
    chain?: string,
  ): Promise<unknown>;
  enable(): Promise<unknown>;
  connect(input: { optionalNamespaces: unknown }): Promise<unknown>;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  off(event: string, listener: (...args: unknown[]) => void): unknown;
  setDefaultChain?(chain: string): void;
};

export function sessionIncludesArc(session: unknown): boolean {
  if (!session || typeof session !== "object") return false;
  const eip155 = (
    session as {
      namespaces?: { eip155?: { accounts?: unknown; chains?: unknown } };
    }
  ).namespaces?.eip155;
  const listed = [
    ...(Array.isArray(eip155?.accounts) ? eip155.accounts : []),
    ...(Array.isArray(eip155?.chains) ? eip155.chains : []),
  ];
  return listed.some(
    (value) => typeof value === "string" && value.startsWith(ARC_CHAIN),
  );
}

function requestedArcChainId(params?: unknown[]) {
  const first = params?.[0];
  if (!first || typeof first !== "object") return false;
  const chainId = (first as { chainId?: unknown }).chainId;
  return (
    typeof chainId === "string" && Number(chainId) === ARC_TESTNET_CHAIN_ID
  );
}

export function asInjectedProvider(
  provider: WalletConnectProvider,
): InjectedProvider {
  return {
    request: ({ method, params }) =>
      provider.request({
        method,
        ...(params === undefined ? {} : { params }),
      }),
  };
}

export function beginArcWalletConnectPairing(provider: PairingProvider) {
  let resolveUri!: (uri: string) => void;
  let rejectUri!: (error: unknown) => void;
  let uriSettled = false;
  const uri = new Promise<string>((resolve, reject) => {
    resolveUri = resolve;
    rejectUri = reject;
  });
  const onUri = (value: string) => {
    if (uriSettled) return;
    uriSettled = true;
    provider.off("display_uri", onUri);
    resolveUri(value);
  };
  const connectionError = (error: unknown) => {
    if (!uriSettled) {
      uriSettled = true;
      provider.off("display_uri", onUri);
      rejectUri(error);
    }
    return Promise.reject(error);
  };
  provider.on("display_uri", onUri);
  let connected: Promise<void>;
  try {
    connected = provider.connect().catch(connectionError);
  } catch (error) {
    connected = connectionError(error);
  }
  return { uri, connected };
}

const OPTIONAL_METHODS = [
  "eth_accounts",
  "eth_requestAccounts",
  "eth_chainId",
  "eth_getBalance",
  "eth_call",
  "eth_blockNumber",
  "wallet_switchEthereumChain",
  "wallet_addEthereumChain",
  "wallet_getCapabilities",
  "wallet_sendCalls",
  "wallet_getCallsStatus",
];
const OPTIONAL_EVENTS = ["accountsChanged", "chainChanged"];

function setArcDefaultChain(universal: UniversalSessionProvider) {
  universal.setDefaultChain?.(ARC_CHAIN);
}

export async function createArcWalletConnectProvider(
  projectId: string,
  rpcUrl: string,
): Promise<WalletConnectProvider> {
  ignoreStaleWalletConnectRejections();
  const { UniversalProvider } =
    await import("@walletconnect/universal-provider");
  const universal = (await UniversalProvider.init({
    projectId,
    metadata: {
      name: "WRHSE",
      description: "Arc Testnet checkout",
      url: window.location.origin,
      icons: [],
    },
  })) as UniversalSessionProvider;
  if (universal.session) await disconnectWalletConnectSession(universal);

  let arcReady = false;
  let arcDefaultChainSet = false;
  const markArcReady = () => {
    arcReady = true;
    if (!arcDefaultChainSet) {
      arcDefaultChainSet = true;
      setArcDefaultChain(universal);
    }
  };
  const onChainChanged = (chainId: unknown) => {
    // setDefaultChain emits WalletConnect's own chainChanged event. Only update
    // routing state here; calling setDefaultChain again from this callback
    // recurses through UniversalProvider.onChainChanged until the stack overflows.
    if (Number(chainId) === ARC_TESTNET_CHAIN_ID) arcReady = true;
  };
  universal.on("chainChanged", onChainChanged);

  const namespaces = {
    eip155: {
      chains: [ETHEREUM_CHAIN, ARC_CHAIN],
      methods: OPTIONAL_METHODS,
      events: OPTIONAL_EVENTS,
      rpcMap: { [String(ARC_TESTNET_CHAIN_ID)]: rpcUrl },
    },
  };
  const disconnect = async () => {
    universal.off("chainChanged", onChainChanged);
    if (universal.session) await disconnectWalletConnectSession(universal);
  };
  const request = async ({
    method,
    params,
  }: {
    method: string;
    params?: unknown[];
  }) => {
    if (method === "eth_requestAccounts") return universal.enable();
    const input = params === undefined ? { method } : { method, params };
    if (SWITCH_METHODS.has(method)) {
      const result = await universal.request(input);
      if (requestedArcChainId(params)) markArcReady();
      return result;
    }
    if (sessionIncludesArc(universal.session) || arcReady)
      return sessionIncludesArc(universal.session)
        ? universal.request(input, ARC_CHAIN)
        : universal.request(input);
    return universal.request(input);
  };

  return {
    request,
    connect: async () => {
      await universal.connect({ optionalNamespaces: namespaces });
    },
    disconnect,
    on: (event, listener) =>
      universal.on(event, listener as (...args: unknown[]) => void),
    off: (event, listener) =>
      universal.off(event, listener as (...args: unknown[]) => void),
    get session() {
      return universal.session;
    },
  };
}
