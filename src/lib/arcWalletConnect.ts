import type { InjectedProvider } from "./evmWalletProvider";

export const ARC_TESTNET_CHAIN_ID = 5042002;
export type WalletConnectProvider = InstanceType<
  typeof import("@walletconnect/ethereum-provider").EthereumProvider
>;
type PairingProvider = {
  connect: () => Promise<void>;
  on: (event: "display_uri", listener: (uri: string) => void) => unknown;
  off: (event: "display_uri", listener: (uri: string) => void) => unknown;
};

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

export async function createArcWalletConnectProvider(
  projectId: string,
  rpcUrl: string,
): Promise<WalletConnectProvider> {
  const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
  const provider = await EthereumProvider.init({
    projectId,
    optionalChains: [ARC_TESTNET_CHAIN_ID],
    optionalMethods: OPTIONAL_METHODS,
    optionalEvents: ["accountsChanged", "chainChanged"],
    rpcMap: { [ARC_TESTNET_CHAIN_ID]: rpcUrl },
    showQrModal: false,
    metadata: {
      name: "WRHSE",
      description: "Arc Testnet checkout",
      url: window.location.origin,
      icons: [],
    },
  });
  if (provider.session) await provider.disconnect();
  return provider;
}
