import type { InjectedProvider } from "./evmWalletProvider";

export const ARC_TESTNET_CHAIN_ID = 5042002;
const ARC_CHAIN = `eip155:${ARC_TESTNET_CHAIN_ID}`;

export type WalletConnectProvider = {
  request(input: { method: string; params?: unknown[] }): Promise<unknown>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  on(event: "display_uri", listener: (uri: string) => void): unknown;
  off(event: "display_uri", listener: (uri: string) => void): unknown;
  readonly session?: unknown;
};

type PairingProvider = Pick<WalletConnectProvider, "connect" | "on" | "off">;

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

export async function createArcWalletConnectProvider(
  projectId: string,
  rpcUrl: string,
): Promise<WalletConnectProvider> {
  const { UniversalProvider } =
    await import("@walletconnect/universal-provider");
  const universal = await UniversalProvider.init({
    projectId,
    metadata: {
      name: "WRHSE",
      description: "Arc Testnet checkout",
      url: window.location.origin,
      icons: [],
    },
  });
  if (universal.session) await universal.disconnect();

  const namespaces = {
    eip155: {
      chains: [ARC_CHAIN],
      methods: OPTIONAL_METHODS,
      events: OPTIONAL_EVENTS,
      rpcMap: { [ARC_CHAIN]: rpcUrl },
      defaultChain: ARC_CHAIN,
    },
  };
  const disconnect = async () => {
    if (universal.session) await universal.disconnect();
  };

  return {
    request: ({ method, params }) =>
      method === "eth_requestAccounts"
        ? universal.enable()
        : universal.request({ method, params }, ARC_CHAIN),
    connect: async () => {
      await universal.connect({ optionalNamespaces: namespaces });
    },
    disconnect,
    on: (event, listener) => universal.on(event, listener),
    off: (event, listener) => universal.off(event, listener),
    get session() {
      return universal.session;
    },
  };
}
