import { useEffect, useRef, useState } from "react";
import { fetchCheckoutChains, type EvmIntent } from "../../api/multichainApi";
import { config } from "../../config";
import i18n from "../../i18n";
import { bindArcScanIntent, settleArcIntent } from "../../lib/arcScanPay";
import {
  asInjectedProvider,
  beginArcWalletConnectPairing,
  createArcWalletConnectProvider,
  ARC_TESTNET_CHAIN_ID,
  type WalletConnectProvider,
} from "../../lib/arcWalletConnect";
import { disconnectWalletConnectSession } from "../../lib/walletConnectErrors";
import { canExecuteAtomicBatch, connectEvmProvider } from "../../lib/evmWallet";
import type { CartItem } from "../../redux/cartReducer";

type WalletFlow = {
  token: string;
  provider: WalletConnectProvider;
  rpc: ReturnType<typeof asInjectedProvider>;
  chain: Awaited<ReturnType<typeof fetchCheckoutChains>>[number];
  intent?: EvmIntent;
};

function messageFor(error: unknown) {
  return error instanceof Error
    ? error.message
    : i18n.t("checkout.arcPay.failed");
}

async function disconnectArcWalletConnect(
  provider: WalletConnectProvider,
  failureMessage: string,
) {
  try {
    await disconnectWalletConnectSession(provider);
  } catch (cause) {
    console.error(failureMessage, cause);
  }
}

export default function useArcWalletConnect(products: CartItem[]) {
  const flowRef = useRef<WalletFlow | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fail = (flow: WalletFlow, cause: unknown) => {
    if (flowRef.current !== flow) return;
    setError(messageFor(cause));
    setFailed(true);
    setBusy(false);
  };

  const assertConfigured = () => {
    if (!config.walletConnectProjectId.trim())
      throw new Error(i18n.t("checkout.arcPay.walletConnectUnavailable"));
  };

  const pay = async (flow: WalletFlow) => {
    if (flowRef.current !== flow) return;
    setBusy(true);
    setError(null);
    setFailed(false);
    try {
      const account = await connectEvmProvider(flow.chain, flow.rpc);
      if (
        flow.chain.chainId !== ARC_TESTNET_CHAIN_ID ||
        !(await canExecuteAtomicBatch(flow.rpc, account, ARC_TESTNET_CHAIN_ID))
      )
        throw new Error(i18n.t("ui.evmWallet.arcNeedsAtomicWallet"));
      if (flowRef.current !== flow) return;
      flow.intent ??= await bindArcScanIntent(flow.token, account);
      if (flowRef.current !== flow) return;
      await settleArcIntent(flow.intent, () => undefined, flow.rpc);
    } catch (cause) {
      fail(flow, cause);
    } finally {
      if (flowRef.current === flow) setBusy(false);
    }
  };

  const pair = async (flow: WalletFlow, onUri: (uri: string) => void) => {
    const pairing = beginArcWalletConnectPairing(flow.provider);
    void pairing.connected.then(
      () =>
        flowRef.current === flow
          ? pay(flow)
          : disconnectArcWalletConnect(
              flow.provider,
              "Could not disconnect cancelled Arc WalletConnect session.",
            ),
      (cause: unknown) => fail(flow, cause),
    );
    const uri = await pairing.uri;
    if (flowRef.current !== flow)
      throw new Error(i18n.t("checkout.arcPay.failed"));
    onUri(uri);
    return uri;
  };

  const start = async (token: string, onUri: (uri: string) => void) => {
    assertConfigured();
    const projectId = config.walletConnectProjectId.trim();

    setBusy(true);
    setError(null);
    setFailed(false);
    let flow: WalletFlow | null = null;
    try {
      const chains = await fetchCheckoutChains(products.map((item) => item.id));
      const chain = chains.find(
        (candidate) =>
          candidate.chainId === ARC_TESTNET_CHAIN_ID &&
          candidate.enabled &&
          candidate.ready,
      );
      if (!chain?.rpcUrl) throw new Error(i18n.t("checkout.arcPay.failed"));
      const provider = await createArcWalletConnectProvider(
        projectId,
        chain.rpcUrl,
      );
      flow = {
        token,
        provider,
        rpc: asInjectedProvider(provider),
        chain,
      };
      flowRef.current = flow;
      return await pair(flow, onUri);
    } catch (cause) {
      if (flow && flowRef.current === flow) {
        flowRef.current = null;
        await disconnectArcWalletConnect(
          flow.provider,
          "Could not disconnect Arc WalletConnect session.",
        );
      }
      throw cause;
    } finally {
      setBusy(false);
    }
  };

  const retry = async (token: string, onUri: (uri: string) => void) => {
    const flow = flowRef.current;
    if (!flow || flow.token !== token) return;
    setError(null);
    setFailed(false);
    if (flow.intent || flow.provider.session) {
      await pay(flow);
      return;
    }
    setBusy(true);
    try {
      await pair(flow, onUri);
    } catch (cause) {
      fail(flow, cause);
    } finally {
      if (flowRef.current === flow) setBusy(false);
    }
  };

  const cancel = async (token: string) => {
    const flow = flowRef.current;
    if (!flow || flow.token !== token) return;
    flowRef.current = null;
    setBusy(false);
    setFailed(false);
    setError(null);
    await disconnectArcWalletConnect(
      flow.provider,
      "Could not disconnect Arc WalletConnect session.",
    );
  };

  useEffect(
    () => () => {
      const flow = flowRef.current;
      flowRef.current = null;
      if (flow)
        void disconnectArcWalletConnect(
          flow.provider,
          "Could not disconnect Arc WalletConnect session.",
        );
    },
    [],
  );

  return {
    busy,
    failed,
    error,
    assertConfigured,
    hasFlow: (token: string) => flowRef.current?.token === token,
    start,
    retry,
    cancel,
  };
}
