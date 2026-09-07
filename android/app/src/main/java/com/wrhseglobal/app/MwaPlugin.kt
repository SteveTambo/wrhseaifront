package com.wrhseglobal.app

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender
import com.solana.mobilewalletadapter.clientlib.ConnectionIdentity
import com.solana.mobilewalletadapter.clientlib.MobileWalletAdapter
import com.solana.mobilewalletadapter.clientlib.Solana
import com.solana.mobilewalletadapter.clientlib.TransactionResult
// successPayload is a top-level Kotlin extension property (see the
// library's DataModels.kt), not a member of TransactionResult — it has to
// be imported explicitly or it won't resolve.
import com.solana.mobilewalletadapter.clientlib.successPayload
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

private const val BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
private const val PREF_AUTH_TOKEN = "auth_token"
private const val PREF_CLUSTER = "auth_token_cluster"
private const val CLUSTER_MAINNET = "mainnet-beta"

// Solana public keys need to cross to JS as base58 (the standard Solana
// address format). Implemented locally rather than pulled in as a
// dependency (e.g. com.funkatronics.encoders.Base58) — that package is a
// transitive dependency of the MWA client library that isn't reliably
// exposed on the compile classpath, and this is a small, well-understood
// algorithm on its own.
private fun base58Encode(input: ByteArray): String {
    if (input.isEmpty()) return ""

    var zeros = 0
    while (zeros < input.size && input[zeros].toInt() == 0) zeros++

    val digits = input.copyOf()
    val encoded = CharArray(input.size * 2)
    var outputStart = encoded.size

    var inputStart = zeros
    while (inputStart < digits.size) {
        var remainder = 0
        for (i in inputStart until digits.size) {
            val value = (digits[i].toInt() and 0xFF) + remainder * 256
            digits[i] = (value / 58).toByte()
            remainder = value % 58
        }
        encoded[--outputStart] = BASE58_ALPHABET[remainder]
        if (digits[inputStart].toInt() == 0) inputStart++
    }

    repeat(zeros) { encoded[--outputStart] = BASE58_ALPHABET[0] }

    return String(encoded, outputStart, encoded.size - outputStart)
}

/**
 * Exposes Solana Mobile's Mobile Wallet Adapter (MWA) protocol to the JS
 * layer as three methods: connect, disconnect, signTransaction.
 *
 * This exists because MWA requires launching an Android Activity to
 * associate with an installed wallet app (Phantom, Solflare, etc.) — that's
 * not something plain JS running inside a WebView can do by itself. This
 * plugin does the Activity part; src/lib/mwaBridge.js is the JS-side client
 * for it, shaped to match the existing Phantom/Solflare provider interface
 * used throughout the app (see src/walletProviders.js). Ported from
 * cradleaifront's identical plugin — see that file's history for the
 * reauthorize/persisted-token behavior this carries over unchanged.
 *
 * One MobileWalletAdapter instance is kept per plugin lifetime so a
 * successful mainnet authToken can be reused for signing within a single
 * app session. That in-memory instance doesn't survive the process being
 * killed, though — which Android does readily to a backgrounded app while
 * the user is over in the wallet app approving something — so a successful
 * authToken is also persisted in SharedPreferences (native-side only,
 * never exposed to JS), tagged with the cluster it was issued for. On the
 * next connect(), that token is tried via MWA's lightweight reauthorize
 * path (skips the approval screen) before ever falling back to a full
 * authorize.
 */
@CapacitorPlugin(name = "Mwa")
class MwaPlugin : Plugin() {

    private var walletAdapter: MobileWalletAdapter? = null

    // Must be created here, in load() — which Capacitor calls while the
    // Activity is still being set up, before it reaches STARTED — rather
    // than lazily inside connect()/disconnect()/signTransaction(). Those
    // methods only run in response to a button tap, by which point the
    // Activity is already RESUMED, and AndroidX's registerForActivityResult
    // (which ActivityResultSender wraps) throws IllegalStateException if
    // you register after STARTED. Creating one sender here and reusing it
    // avoids that crash.
    private lateinit var activityResultSender: ActivityResultSender

    private val prefs: SharedPreferences
        get() = activity.getSharedPreferences("wrhse_mwa", Context.MODE_PRIVATE)

    private fun loadPersistedAuthToken(): String? {
        if (prefs.getString(PREF_CLUSTER, null) != CLUSTER_MAINNET) return null
        return prefs.getString(PREF_AUTH_TOKEN, null)
    }

    private fun persistAuthToken(authToken: String?) {
        if (authToken == null) {
            prefs.edit().remove(PREF_AUTH_TOKEN).remove(PREF_CLUSTER).apply()
        } else {
            prefs.edit()
                .putString(PREF_AUTH_TOKEN, authToken)
                .putString(PREF_CLUSTER, CLUSTER_MAINNET)
                .apply()
        }
    }

    override fun load() {
        super.load()
        activityResultSender = ActivityResultSender(activity)
    }

    // Reuses the plugin-lifetime adapter instance if one already exists in
    // this process. A brand-new instance is seeded with whatever mainnet
    // authToken was last persisted (see connect()) so that signTransaction()
    // also benefits from silent reauthorization if it's ever the first MWA
    // call of a fresh process — not just connect().
    private fun adapter(): MobileWalletAdapter {
        val existing = walletAdapter
        val adapter = existing ?: MobileWalletAdapter(
            connectionIdentity = ConnectionIdentity(
                // Must be a domain WRHSE actually controls and that hosts
                // /.well-known/assetlinks.json declaring this app's package
                // + signing cert fingerprint (see that file for details).
                // Wallets that verify app identity (Phantom in particular)
                // reject authorization outright if this URI can't be
                // associated with the requesting app.
                //
                // www, not the bare apex: Vercel 308-redirects every request
                // on wrhse.top (assetlinks.json included) to www.wrhse.top,
                // and Phantom's identity/asset-link check does not follow
                // that redirect -- it was fetching a 308 and silently
                // failing verification, which is what put Phantom's own
                // fallback "unverified app" icon on the connect/approve
                // screens instead of WRHSE's. www.wrhse.top serves the same
                // file with a direct 200. If the apex ever stops redirecting
                // (canonicalization changes), this can move back.
                identityUri = Uri.parse("https://www.wrhse.top/"),
                // Relative icon URI is resolved against the verified identity
                // domain. Was img/logo.png -- a wide promotional banner
                // ("wrhse / Innovative Fashion", ~2000x1200), never meant to
                // be squeezed into a wallet's small icon slot. icon-512.png
                // is the actual square app icon (also what Android/the dApp
                // store use), and is the only thing that should ever appear
                // in the connect/approve screen and the app-switch transition
                // back from the wallet.
                iconUri = Uri.parse("icons/icon-512.png"),
                identityName = "WRHSE",
            ),
        ).also {
            // MobileWalletAdapter defaults to Devnet. transact() performs its
            // own authorization *before* its lambda runs, so supplying a
            // mainnet chain inside that lambda is too late: the wallet has
            // already received a Devnet request. Set the library's actual
            // network selector before every transaction is started.
            it.blockchain = Solana.Mainnet
            it.authToken = loadPersistedAuthToken()
            walletAdapter = it
        }
        return adapter
    }

    @PluginMethod
    fun connect(call: PluginCall) {
        val adapter = adapter()
        // connect(sender) is the MWA API intended for a connection-only flow.
        // It returns the library-owned TransactionResult; do not construct a
        // TransactionResult.Failure ourselves.
        val persistedToken = adapter.authToken

        CoroutineScope(Dispatchers.Main).launch {
            val result = try {
                adapter.connect(activityResultSender)
            } catch (e: Exception) {
                call.reject(
                    e.message
                        ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "MWA_EXCEPTION",
                )
                return@launch
            }

            if (result is TransactionResult.Failure && persistedToken != null) {
                // A persisted auth token may have been revoked by the wallet.
                // Clear it and retry with a fresh connection. The Failure is
                // produced by MWA itself and is only pattern-matched here.
                persistAuthToken(null)
                adapter.authToken = null

                val retryResult = try {
                    adapter.connect(activityResultSender)
                } catch (e: Exception) {
                    call.reject(
                        e.message
                            ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                        "MWA_EXCEPTION",
                    )
                    return@launch
                }

                resolveConnectResult(call, retryResult)
                return@launch
            }

            resolveConnectResult(call, result)
        }
    }

    private fun resolveConnectResult(call: PluginCall, result: TransactionResult<Unit>) {
        when (result) {
            is TransactionResult.Success -> {
                val account = result.authResult.accounts.firstOrNull()
                if (account == null) {
                    call.reject("Wallet returned no account")
                    return
                }
                persistAuthToken(result.authResult.authToken)
                val ret = JSObject()
                ret.put("publicKey", base58Encode(account.publicKey))
                ret.put("authToken", result.authResult.authToken)
                call.resolve(ret)
            }
            is TransactionResult.NoWalletFound -> call.reject(
                "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                "NO_WALLET_FOUND",
            )
            is TransactionResult.Failure -> call.reject(
                result.e.message ?: "Wallet connection failed",
            )
        }
    }

    @PluginMethod
    fun disconnect(call: PluginCall) {
        val adapter = walletAdapter
        if (adapter == null) {
            call.resolve()
            return
        }
        // MWA sessions are ended client-side by discarding the auth token;
        // the next connect() will authorize again if needed.
        // Keep the Capacitor disconnect method so the JS bridge can clear its
        // local wallet state without trying to call a non-existent MWA API.
        // Also clear the persisted token (see connect()) — otherwise a
        // user who explicitly disconnects would find the very next
        // connect() silently reauthorizing the wallet they just disconnected.
        walletAdapter = null
        persistAuthToken(null)
        call.resolve()
    }

    @PluginMethod
    fun signTransaction(call: PluginCall) {
        val base64Tx = call.getString("transaction")
        if (base64Tx.isNullOrEmpty()) {
            call.reject("Missing 'transaction' parameter")
            return
        }

        val adapter = adapter()
        val txBytes = Base64.decode(base64Tx, Base64.NO_WRAP)
        // Same rationale as connect(): a persisted mainnet authToken may
        // have been revoked wallet-side (disconnected from the wallet app,
        // wallet reinstalled, etc.) since it was last used. Without this,
        // that surfaces here as a bare TransactionResult.Failure wrapping
        // the wallet's raw JsonRpc20 "authorization request failed"
        // exception, straight to call.reject() and out to the user as-is,
        // instead of quietly clearing the stale token and retrying with a
        // full authorize.
        val persistedToken = adapter.authToken

        CoroutineScope(Dispatchers.Main).launch {
            // transact() authorizes/reauthorizes on Mainnet before this
            // lambda. Do not call authorize() here: that previous pattern
            // let transact's default-Devnet authorization run first.
            suspend fun attemptSign() = adapter.transact(activityResultSender) {
                // NOTE: signTransactions() is marked deprecated under the
                // MWA 2.0 spec, which recommends signAndSendTransactions()
                // instead. This is a deliberate, retained exception, not an
                // oversight: ivanaservertenant is the broadcaster and
                // fee-payer signer, and it needs the signed-but-unsent
                // transaction back to control broadcast/confirmation/
                // settlement. Do not switch this to signAndSendTransactions()
                // without redesigning that server-side contract.
                signTransactions(arrayOf(txBytes))
            }

            // Same reasoning as connect(): guard against transact() throwing
            // instead of returning TransactionResult.NoWalletFound, so a
            // missing/misbehaving wallet app rejects the JS call rather than
            // crashing the app.
            var result = try {
                attemptSign()
            } catch (e: Exception) {
                call.reject(
                    e.message ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "MWA_EXCEPTION",
                )
                return@launch
            }

            if (result is TransactionResult.Failure && persistedToken != null) {
                // Clear the stale token and retry with a full authorize,
                // exactly as connect() does. The Failure is produced by
                // MWA itself and is only pattern-matched here.
                persistAuthToken(null)
                adapter.authToken = null

                result = try {
                    attemptSign()
                } catch (e: Exception) {
                    call.reject(
                        e.message ?: "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                        "MWA_EXCEPTION",
                    )
                    return@launch
                }
            }

            when (val finalResult = result) {
                is TransactionResult.Success -> {
                    val signed = finalResult.successPayload?.signedPayloads?.firstOrNull()
                    if (signed == null) {
                        call.reject("Wallet returned no signed transaction")
                        return@launch
                    }
                    // The wallet may rotate the authToken as part of the
                    // reauthorize this transact() call performed; keep the
                    // persisted copy in sync so the next cold-start connect()
                    // reauthorizes with a token the wallet still recognizes.
                    persistAuthToken(adapter.authToken)
                    val ret = JSObject()
                    ret.put("signedTransaction", Base64.encodeToString(signed, Base64.NO_WRAP))
                    ret.put("authToken", adapter.authToken)
                    call.resolve(ret)
                }
                is TransactionResult.NoWalletFound -> call.reject(
                    "No Solana wallet app (Phantom, Solflare, etc.) was found on this device.",
                    "NO_WALLET_FOUND",
                )
                is TransactionResult.Failure -> call.reject(
                    finalResult.e.message ?: "Wallet signing failed",
                )
            }
        }
    }
}
