import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Box,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import {
  fetchMySavedTenantApiKey,
  fetchMyCategories,
} from "../../api/storeApi";
import {
  fetchMyStoreProfile,
  setMyStoreProfile,
} from "../../api/storeProfileApi";
import { StoreSessionProvider } from "./StoreSessionContext";
import StoreProfileForm from "./StoreProfileForm";
import CategoriesManager from "./CategoriesManager";
import OnboardingStepper, { STEPS } from "./OnboardingStepper";
import StoreReviewStatus, { STORE_SAVED_EVENT } from "./StoreReviewStatus";
import "../../components/ReportModal/ReportModal.scss";
import "./StoreSetup.scss";
import "./StoreOnboarding.scss";

const skipKey = (tenantSlug) => `wrhse_categories_skipped_${tenantSlug}`;

// A step's content card — icon badge, heading, short description, then
// whatever the step actually needs (a form, a manager, etc), optionally
// a footer (used by the Categories step for its Continue/Skip actions).
const StepCard = ({ icon: Icon, title, description, children, footer }) => (
  <div className="onboardingCard">
    <div className="onboardingCardIcon">
      <Icon />
    </div>
    <h2>{title}</h2>
    <p className="onboardingCardDescription">{description}</p>
    <div className="onboardingCardBody">{children}</div>
    {footer && <div className="onboardingCardFooter">{footer}</div>}
  </div>
);

// Gate: nothing under /account/store renders until a tenant API key is
// on file. Most merchants reach here having already saved one via
// AccountPayments, so this checks for that automatically on load
// (fetchMySavedTenantApiKey, keyed off the apiwrhse login — no re-typing
// needed) before ever falling back to asking for one manually. That
// check only ever needs a yes/no + the tenantSlug, never the key's
// plaintext (nothing under Store Setup calls ivanaservertenant
// directly — every write here goes through wrhseapi's own cookie-scoped
// routes), so only tenantSlug is resolved and provided to every nested
// page via context (see StoreSessionContext).
//
// Past that gate, a SECOND gate runs: a guided, ordered setup wizard —
// Store Details, then Categories, then Products — enforced regardless of
// which /account/store/* URL is actually visited (a merchant typing
// /account/store/products/new directly still sees whichever onboarding
// step they haven't finished, not the product form). Products creation
// works fine technically without a store profile or categories (the
// backend doesn't require either), but a product created that way is
// effectively unreachable in the marketplace — no Area page or Store
// page would ever surface it — so this wizard exists purely to stop a
// merchant from unknowingly creating orphaned, undiscoverable listings.
// Re-evaluated fresh from the backend every time this layout mounts, not
// a one-time flag — if a merchant later removes their only category,
// they're correctly shown the Categories step again next visit.
const StoreSetupLayout = () => {
  const location = useLocation();
  const [session, setSession] = useState(null); // { tenantSlug }
  const [checkingSaved, setCheckingSaved] = useState(true);
  // Distinct from `error` below (a leftover field never actually set —
  // kept as the dialog's own error slot). This one specifically means
  // "the saved-key check itself failed," so the signpost can say so
  // instead of unconditionally implying no key has ever been saved.
  const [checkSavedFailed, setCheckSavedFailed] = useState(false);
  const [error] = useState(null);

  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  // null | "error" — a failed onboarding-state check used to fail open
  // (pretend the merchant was fully set up) rather than surface a real
  // error, which let a merchant hit Products/Orders/etc with no store
  // profile and no category at all, and no way back into the wizard.
  const [onboardingError, setOnboardingError] = useState(null);
  const [myStore, setMyStore] = useState(null);
  // categoriesDone gates the wizard (only flips on an explicit Continue/
  // Skip click, or on the backend actually reporting a category);
  // hasCategories just tracks whether the Continue button should be
  // enabled. Keeping them separate means adding a category doesn't yank
  // the merchant out of this step before they're ready.
  const [categoriesDone, setCategoriesDone] = useState(false);
  const [hasCategories, setHasCategories] = useState(false);
  const [switchingPrivate, setSwitchingPrivate] = useState(false);
  const [switchPrivateError, setSwitchPrivateError] = useState(null);

  // The Store Profile tab saves through its own form, below the Outlet.
  // Listening for its save keeps the review status above the tabs current —
  // switching to public starts a review — without refetching on every tab.
  useEffect(() => {
    const onStoreSaved = (event) => setMyStore(event.detail);
    window.addEventListener(STORE_SAVED_EVENT, onStoreSaved);
    return () => window.removeEventListener(STORE_SAVED_EVENT, onStoreSaved);
  }, []);

  const loadSavedKey = () => {
    setCheckingSaved(true);
    setCheckSavedFailed(false);
    let cancelled = false;
    fetchMySavedTenantApiKey()
      .then(({ hasKey, tenantSlug }) => {
        if (cancelled) return;
        if (hasKey && tenantSlug) {
          setSession({ tenantSlug });
        }
      })
      .catch(() => {
        // Previously failed open into the signpost below with no
        // indication anything had gone wrong, which read as "you never
        // saved a key" to a merchant who actually has one — a transient
        // failure of this one lookup, not a real "not configured" state.
        if (!cancelled) setCheckSavedFailed(true);
      })
      .finally(() => {
        if (!cancelled) setCheckingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadSavedKey, []);

  const loadOnboardingState = () => {
    if (!session) return undefined;
    let cancelled = false;
    setCheckingOnboarding(true);
    setOnboardingError(null);
    Promise.all([fetchMyStoreProfile(), fetchMyCategories(session.tenantSlug)])
      .then(([store, categories]) => {
        if (cancelled) return;
        setMyStore(store);
        setHasCategories(categories.length > 0);
        if (categories.length > 0) {
          // A real category now exists, so any earlier "skip for now"
          // flag is stale — leaving it set would keep satisfying this
          // step forever even after every category is later deleted
          // again, which is exactly the case this file's own comment
          // above claims is handled correctly.
          try {
            localStorage.removeItem(skipKey(session.tenantSlug));
          } catch {
            // Best-effort only.
          }
          setCategoriesDone(true);
        } else {
          const skipped =
            localStorage.getItem(skipKey(session.tenantSlug)) === "1";
          setCategoriesDone(skipped);
        }
      })
      .catch(() => {
        // Used to fail open (pretend fully onboarded) so a genuinely
        // set-up merchant wouldn't get trapped behind a broken loading
        // state — but that let a BRAND NEW merchant with no store and no
        // categories sail straight past the entire wizard on a single
        // dropped request, landing on Products with nothing set up and
        // no indication anything was wrong. A real, retriable error
        // state is the honest middle ground.
        if (!cancelled) setOnboardingError("Could not check your store setup.");
      })
      .finally(() => {
        if (!cancelled) setCheckingOnboarding(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadOnboardingState, [session]);

  const handleSkipCategories = () => {
    try {
      localStorage.setItem(skipKey(session.tenantSlug), "1");
    } catch {
      // The wizard can still advance when browser storage is unavailable.
    }
    setCategoriesDone(true);
  };

  const handleSwitchBackToPrivate = async () => {
    if (!myStore || switchingPrivate) return;
    setSwitchingPrivate(true);
    setSwitchPrivateError(null);
    try {
      const areaSlugs = myStore.areas?.length
        ? myStore.areas.map((area) => area.slug)
        : myStore.area?.slug
          ? [myStore.area.slug]
          : [];
      const saved = await setMyStoreProfile({
        name: myStore.name || "",
        description: myStore.description || "",
        logoUrl: myStore.logoUrl || "",
        bannerUrl: myStore.bannerUrl || "",
        areaSlugs,
        shippingScope: myStore.shippingScope || "LOCAL",
        country: myStore.country || "",
        isPublic: false,
        acceptsDonations: myStore.acceptsDonations || false,
        donationReason: myStore.donationReason || "",
      });
      if (saved?.isPublic !== false) {
        throw new Error("The server did not save the store as private.");
      }
      setMyStore(saved);
      window.dispatchEvent(
        new CustomEvent(STORE_SAVED_EVENT, { detail: saved }),
      );
    } catch (switchError) {
      setSwitchPrivateError(
        switchError?.response?.data?.message ||
          switchError.message ||
          "Could not switch the store to private. Please try again.",
      );
    } finally {
      setSwitchingPrivate(false);
    }
  };

  if (checkingSaved) {
    return (
      <Box className="authPage">
        <CircularProgress size={28} />
      </Box>
    );
  }

  // No key on the account. This used to be a "paste your tenant API key"
  // form with a matching lock button in the header, which asked a merchant
  // to re-enter a credential their own account already stores, every visit,
  // and let them lock themselves back out by accident. Nothing downstream
  // ever used the key either — every consumer of useStoreSession reads only
  // tenantSlug — so the form existed purely to obtain something the saved
  // key already provides. It is a signpost now, not a gate.
  if (!session) {
    return (
      <Box className="authPage">
        <Box className="authCard" sx={{ maxWidth: 480 }}>
          <Typography variant="h5" gutterBottom>
            Store setup
          </Typography>

          {checkSavedFailed ? (
            // Distinct from "you haven't saved a key yet" below — this
            // means the check itself failed, which previously showed the
            // exact same "save your key" signpost to a merchant who
            // already has one on file.
            <Alert severity="warning" sx={{ my: 2 }}>
              Couldn't check whether you already have a payments key saved.{" "}
              <button
                type="button"
                className="onboardingInlineRetry"
                onClick={loadSavedKey}
              >
                Try again
              </button>
              , or head to Payments setup below.
            </Alert>
          ) : (
            <Alert severity="info" sx={{ my: 2 }}>
              Save your tenant API key once on the{" "}
              <Link to="/account/payments">Payments setup</Link> page and Store
              Setup opens here automatically from then on.
            </Alert>
          )}

          {error && (
            <Alert severity="error" sx={{ my: 2 }}>
              {error}
            </Alert>
          )}

          <Button
            component={Link}
            to="/account/payments"
            variant="contained"
            sx={{ mt: 1 }}
          >
            Go to Payments setup
          </Button>
        </Box>
      </Box>
    );
  }

  if (checkingOnboarding) {
    return (
      <Box className="authPage">
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (onboardingError) {
    return (
      <Box className="authPage">
        <Box className="authCard" sx={{ maxWidth: 480 }}>
          <Typography variant="h5" gutterBottom>
            Store setup
          </Typography>
          <Alert severity="error" sx={{ my: 2 }}>
            {onboardingError} This determines whether you still need to finish
            setting up your store — showing your catalog before checking would
            risk skipping that.
          </Alert>
          <Button
            variant="contained"
            onClick={loadOnboardingState}
            sx={{ mt: 1 }}
          >
            Try again
          </Button>
        </Box>
      </Box>
    );
  }

  const storeDone = !!myStore;
  const activeStepIndex = !storeDone ? 0 : !categoriesDone ? 1 : 2;
  const fullyOnboarded = activeStepIndex === 2;
  const rejectedStore = myStore?.status === "REJECTED";
  const blockedStore = myStore?.status === "BLOCKED";
  // The Store Profile tab shows the full review card itself.
  const onProfileTab = location.pathname.startsWith("/account/store/profile");

  return (
    <StoreSessionProvider value={session}>
      <div className="storeSetup">
        <Dialog
          open={rejectedStore || blockedStore}
          disableEscapeKeyDown
          onClose={() => {}}
          PaperProps={{ className: "reportModal rejectedStoreDialog" }}
          aria-labelledby="store-enforcement-title"
        >
          <DialogTitle
            id="store-enforcement-title"
            className="reportModalHeader"
          >
            <div className="reportModalTitle">
              <span className="reportModalIcon">
                {blockedStore ? (
                  <BlockOutlinedIcon fontSize="small" />
                ) : (
                  <HighlightOffOutlinedIcon fontSize="small" />
                )}
              </span>
              <h3>{blockedStore ? "Store blocked" : "Store not approved"}</h3>
            </div>
          </DialogTitle>
          <DialogContent className="rejectedStoreDialogContent">
            <div className="rejectedStoreGraphic" aria-hidden="true">
              <StorefrontOutlinedIcon className="rejectedStoreGraphicStore" />
              <span className="rejectedStoreGraphicBadge">
                <LockOutlinedIcon />
              </span>
            </div>
            <Typography paragraph>
              {blockedStore
                ? "This store has been blocked by the WRHSE team. Kindly contact support."
                : "Your store was rejected and is not visible to buyers. You must switch it back to private before continuing."}
            </Typography>
            <div className="rejectedStoreReason">
              <strong>
                {blockedStore
                  ? "Reason from the WRHSE team"
                  : "Reason from the review team"}
              </strong>
              <span>
                {myStore.reviewNote ||
                  "No reason was provided. Please contact support."}
              </span>
            </div>
            {switchPrivateError && (
              <Alert
                severity="error"
                className="rejectedStoreError"
                sx={{ mt: 2 }}
              >
                {switchPrivateError}
              </Alert>
            )}
          </DialogContent>
          {!blockedStore && (
            <DialogActions className="reportModalButtons rejectedStoreDialogActions">
              <Button
                className="rejectedStoreDialogButton"
                onClick={handleSwitchBackToPrivate}
                disabled={switchingPrivate}
                startIcon={
                  switchingPrivate ? <CircularProgress size={16} /> : null
                }
              >
                Switch back to private
              </Button>
            </DialogActions>
          )}
        </Dialog>
        {/* No Lock button. It cleared the session so the merchant had to
            re-enter a key their account already stores — a way to lock
            yourself out of your own catalogue mid-task, protecting nothing
            that the account login does not already protect. */}
        <div className="storeSetupHeader">
          <div>
            <h1>Store setup</h1>
            <span className="storeSetupTenant">
              Tenant: {session.tenantSlug}
            </span>
          </div>
        </div>

        {!fullyOnboarded ? (
          <div className="onboardingWizard">
            <OnboardingStepper activeIndex={activeStepIndex} />

            {activeStepIndex === 0 && (
              <StepCard
                icon={STEPS[0].icon}
                title="Set up your store"
                description="This is how your store appears to buyers browsing the marketplace — pick which area you belong in (Fashion Merch, Accessories, ...) and add a name and branding."
              >
                <StoreProfileForm
                  hideIntro
                  onSaved={(store) => setMyStore(store)}
                />
              </StepCard>
            )}

            {activeStepIndex === 1 && (
              <StepCard
                icon={STEPS[1].icon}
                title="Organize your catalog"
                description="Add at least one category so buyers can browse your store by type. You can always add more later, or skip this for now."
                footer={
                  <>
                    <button
                      type="button"
                      className="onboardingSkip"
                      onClick={handleSkipCategories}
                    >
                      Skip for now
                    </button>
                    <Button
                      variant="contained"
                      endIcon={<ArrowForwardIcon />}
                      disabled={!hasCategories}
                      onClick={() => setCategoriesDone(true)}
                    >
                      Continue
                    </Button>
                  </>
                }
              >
                <CategoriesManager
                  onCategoriesChange={(cats) =>
                    setHasCategories(cats.length > 0)
                  }
                />
              </StepCard>
            )}
          </div>
        ) : (
          <>
            {/* Where the store stands with review, on every tab: waiting,
                live, private or not approved. A merchant still waiting can
                set everything up — saying so is the difference between "my
                products aren't showing, the app is broken" and a known state
                with a reason attached. */}
            {!onProfileTab && <StoreReviewStatus store={myStore} compact />}

            {/* Above the tabs, not inside one, because both are conditions
                on every sale rather than on any single screen. Two
                separate cards, not one block under a single heading — the
                delivery paragraph isn't really about "before you can take
                payments" at all, and burying it under that heading was as
                much a clarity problem as a visual one. */}
            <div className="storeSetupNoticeGrid">
              {/* Kept to what the payment path actually enforces:
                  buildPaymentTransaction rejects a buyer with too little
                  USDC or too little SOL, and verifyPayment rejects an
                  order whose treasury did not receive its share — which
                  is what makes the "not a wallet you buy from" line a
                  real requirement and not advice. */}
              <div
                className="storeSetupNoticeCard storeSetupNoticeCard--warn"
                role="note"
              >
                <span className="storeSetupNoticeIcon">
                  <AccountBalanceWalletOutlinedIcon fontSize="small" />
                </span>
                <div>
                  <strong>Before you can take payments</strong>
                  <p>
                    Sales settle straight to your treasury wallet on Solana.
                    WRHSE never holds your funds, so that wallet must be one you
                    control and it must be set in the IVANA wallet
                    configuration. Do not use a wallet you also buy from: paying
                    yourself nets to zero and the order will be rejected.
                  </p>
                  <p>
                    Your treasury needs some USDC starting balance to receive
                    (ATA account). Buyers pay Solana&apos;s network fee
                    themselves, so they need a small amount of SOL alongside
                    enough USDC to cover the item, VAT and the 1.6% fee — a
                    wallet holding USDC and no SOL cannot check out.
                  </p>
                </div>
              </div>

              {/* Stated here rather than only in the Terms because it is the
                  single most expensive thing for a merchant to assume
                  wrongly: someone who lists a product believing WRHSE ships
                  it has already sold something they have no plan to
                  deliver. */}
              <div className="storeSetupNoticeCard" role="note">
                <span className="storeSetupNoticeIcon">
                  <LocalShippingOutlinedIcon fontSize="small" />
                </span>
                <div>
                  <strong>You handle delivery yourself</strong>
                  <p>
                    WRHSE takes the payment and passes you the buyer&apos;s
                    address — it does not ship anything. No couriers, labels,
                    packaging, tracking or insurance are provided. Choosing the
                    courier, covering the cost, meeting the timeline you
                    advertised and sorting out anything lost or damaged are all
                    yours.
                  </p>
                  <p>
                    Say where you deliver to, what it costs and how long it
                    takes in your listings and store description, because we
                    can&apos;t answer that for you.
                  </p>
                </div>
              </div>
            </div>

            <nav className="storeSetupTabs">
              <NavLink to="/account/store/products" end>
                Products
              </NavLink>
              <NavLink to="/account/store/orders">Orders</NavLink>
              {/* Next to Orders rather than at the end: for an events
                  merchant this is the tab they live in on the night, and
                  it's the same list of sales seen from the door. */}
              <NavLink to="/account/store/tickets">Tickets</NavLink>
              <NavLink to="/account/store/categories">Categories</NavLink>
              <NavLink to="/account/store/profile">Store Profile</NavLink>
              <NavLink to="/account/store/analytics">Analytics</NavLink>
            </nav>
            <div className="storeSetupContent">
              <Outlet />
            </div>
          </>
        )}
      </div>
    </StoreSessionProvider>
  );
};

export default StoreSetupLayout;
