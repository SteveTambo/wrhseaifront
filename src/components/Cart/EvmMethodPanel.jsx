// @ts-nocheck
import React from "react";
import {
  Alert,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";

/**
 * The network picker and EVM wallet buttons for checkout. Rendered only when the
 * merchant accepts at least one EVM chain; Solana checkout never depends on it.
 */
export default function EvmMethodPanel({
  options,
  paymentChain,
  onChangeChain,
  isEvm,
  evmChain,
  wallets,
  walletAddress,
  onConnect,
}) {
  const feeSymbol = evmChain?.nativeCurrency?.symbol || "ETH";
  return (
    <>
      <FormControl fullWidth margin="dense" size="small">
        <InputLabel id="payment-chain-label">Payment network</InputLabel>
        <Select
          labelId="payment-chain-label"
          label="Payment network"
          value={paymentChain}
          onChange={(event) => onChangeChain(event.target.value)}
        >
          {options.map((chain) => (
            <MenuItem key={chain.chain} value={chain.chain}>
              {chain.name}
              {chain.testnet ? " (test funds)" : ""}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {isEvm && (
        <Alert severity="info" sx={{ my: 2 }}>
          Pay in USDC on {evmChain?.name || "this network"}. You pay a small{" "}
          {feeSymbol} network fee, and your wallet asks you to confirm each
          transfer.
          {wallets.length === 0 ? (
            <>
              <Button onClick={() => onConnect()}>Connect wallet</Button>
              <div>
                No wallet detected. On mobile, open this page in{" "}
                <a
                  href={`https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`}
                >
                  Phantom
                </a>
                .
              </div>
            </>
          ) : (
            wallets.map((wallet) => (
              <Button key={wallet.id} onClick={() => onConnect(wallet)}>
                {wallet.icon && (
                  <img
                    src={wallet.icon}
                    alt=""
                    width={20}
                    height={20}
                    style={{ marginRight: 8 }}
                  />
                )}
                {walletAddress ? "Reconnect" : "Connect"} {wallet.name}
                {wallet.recommended ? " (recommended)" : ""}
              </Button>
            ))
          )}
        </Alert>
      )}
    </>
  );
}
