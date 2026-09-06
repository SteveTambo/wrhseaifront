import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Box, Button, TextField, Typography, Alert, CircularProgress } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { resolveMyTenantSlug, fetchMySavedTenantApiKey, fetchMyCategories } from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { StoreSessionProvider } from "./StoreSessionContext";
import StoreProfileForm from "./StoreProfileForm";
import CategoriesManager from "./CategoriesManager";
import OnboardingStepper, { STEPS } from "./OnboardingStepper";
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
// available. Most merchants reach here having already saved one via
// AccountPayments, so this tries that saved key automatically on load
// (fetchMySavedTenantApiKey, keyed off the apiwrhse login — no re-typing
// needed) before ever falling back to asking for one manually. Once
// resolved, the key + tenantSlug are provided to every nested page via
// context (see StoreSessionContext).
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
  const [tenantApiKeyInput, setTenantApiKeyInput] = useState("");
  const [session, setSession] = useState(null); // { tenantApiKey, tenantSlug }
  const [checkingSaved, setCheckingSaved] = useState(true);
  const [noSavedKey, setNoSavedKey] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState(null);

  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [myStore, setMyStore] = useState(null);
  // categoriesDone gates the wizard (only flips on an explicit Continue/
  // Skip click); hasCategories just tracks whether the Continue button
  // should be enabled. Keeping them separate means adding a category
  // doesn't yank the merchant out of this step before they're ready.
  const [categoriesDone, setCategoriesDone] = useState(false);
  const [hasCategories, setHasCategories] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMySavedTenantApiKey()
      .then(({ tenantApiKey, tenantSlug }) => {
        if (cancelled) return;
        if (tenantApiKey && tenantSlug) {
          setSession({ tenantApiKey, tenantSlug });
        } else {
          setNoSavedKey(true);
        }
      })
      .catch(() => {
        // Fails open into the manual-entry form below, not an error state
        // of its own — this is a convenience lookup, not a requirement.
        if (!cancelled) setNoSavedKey(true);
      })
      .finally(() => {
        if (!cancelled) setCheckingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setCheckingOnboarding(true);
    Promise.all([fetchMyStoreProfile(), fetchMyCategories(session.tenantSlug)])
      .then(([store, categories]) => {
        if (cancelled) return;
        setMyStore(store);
        setHasCategories(categories.length > 0);
        const skipped = localStorage.getItem(skipKey(session.tenantSlug)) === "1";
        setCategoriesDone(categories.length > 0 || skipped);
      })
      .catch(() => {
        // Fails open — if this check itself fails, don't trap a merchant
        // who may already be fully set up behind a broken loading state.
        if (!cancelled) {
          setMyStore({});
          setCategoriesDone(true);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingOnboarding(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    const trimmedKey = tenantApiKeyInput.trim();
    if (!trimmedKey) return;

    setUnlocking(true);
    setError(null);
    try {
      const tenantSlug = await resolveMyTenantSlug(trimmedKey);
      setSession({ tenantApiKey: trimmedKey, tenantSlug });
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not verify that tenant API key. Check it's correct and try again.";
      setError(message);
    } finally {
      setUnlocking(false);
    }
  };

  const handleSkipCategories = () => {
    localStorage.setItem(skipKey(session.tenantSlug), "1");
    setCategoriesDone(true);
  };

  if (checkingSaved) {
    return (
      <Box className="authPage">
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (!session) {
    return (
      <Box className="authPage">
        <Box className="authCard" sx={{ maxWidth: 480 }}>
          <Typography variant="h5" gutterBottom>
            Store setup
          </Typography>

          {noSavedKey && (
            <Alert severity="info" sx={{ my: 2 }}>
              You haven't saved a tenant API key yet — save one once on the{" "}
              <Link to="/account/payments">Payments setup</Link> page and
              Store Setup will open automatically after that. Or paste it
              below just for this visit.
            </Alert>
          )}

          <Typography variant="body2" color="text.secondary" gutterBottom>
            Paste your tenant API key to manage your product catalog.
          </Typography>

          {error && (
            <Alert severity="error" sx={{ my: 2 }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleUnlock}>
            <TextField
              fullWidth
              margin="normal"
              label="Tenant API key"
              type="password"
              value={tenantApiKeyInput}
              onChange={(e) => setTenantApiKeyInput(e.target.value)}
              required
            />
            <Button
              type="submit"
              variant="contained"
              sx={{ mt: 2 }}
              disabled={unlocking || !tenantApiKeyInput}
            >
              {unlocking ? <CircularProgress size={22} /> : "Continue"}
            </Button>
          </form>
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

  const storeDone = !!myStore;
  const activeStepIndex = !storeDone ? 0 : !categoriesDone ? 1 : 2;
  const fullyOnboarded = activeStepIndex === 2;

  return (
    <StoreSessionProvider value={session}>
      <div className="storeSetup">
        <div className="storeSetupHeader">
          <div>
            <h1>Store setup</h1>
            <span className="storeSetupTenant">Tenant: {session.tenantSlug}</span>
          </div>
          <button type="button" className="storeSetupLock" onClick={() => setSession(null)}>
            Lock
          </button>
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
                <StoreProfileForm hideIntro onSaved={(store) => setMyStore(store)} />
              </StepCard>
            )}

            {activeStepIndex === 1 && (
              <StepCard
                icon={STEPS[1].icon}
                title="Organize your catalog"
                description="Add at least one category so buyers can browse your store by type. You can always add more later, or skip this for now."
                footer={
                  <>
                    <button type="button" className="onboardingSkip" onClick={handleSkipCategories}>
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
                <CategoriesManager onCategoriesChange={(cats) => setHasCategories(cats.length > 0)} />
              </StepCard>
            )}
          </div>
        ) : (
          <>
            {/* A merchant whose store is waiting on review can still set
                everything up — they just aren't listed yet. Saying so
                here is the difference between "my products aren't
                showing, the app is broken" and a known state with a
                reason attached. */}
            {myStore?.status && myStore.status !== "APPROVED" && (
              <div
                className={`storeReviewBanner storeReviewBanner--${myStore.status.toLowerCase()}`}
              >
                <strong>
                  {myStore.status === "PENDING"
                    ? "Your store is waiting to be reviewed"
                    : "Your store isn't listed"}
                </strong>
                <span>
                  {myStore.status === "PENDING"
                    ? "You can add products and set everything up now. Nothing is visible to buyers until it's approved."
                    : myStore.reviewNote ||
                      "Get in touch if you think this is a mistake."}
                </span>
              </div>
            )}

            {/* Above the tabs, not inside one, because it is a condition on
                every sale rather than on any single screen. Kept to what
                the payment path actually enforces: buildPaymentTransaction
                rejects a buyer with too little USDC or too little SOL, and
                verifyPayment rejects an order whose treasury did not
                receive its share — which is what makes the "not a wallet
                you buy from" line a real requirement and not advice. */}
            <div className="storeSetupNotice" role="note">
              <strong>Before you can take payments</strong>
              <p>
                Sales settle straight to your treasury wallet on Solana — WRHSE
                never holds your funds, so that wallet must be one you control
                and it must be set in the IVANA dashboard. Do not use a wallet
                you also buy from: paying yourself nets to zero and the order
                will be rejected.
              </p>
              <p>
                Your treasury needs no starting balance to receive. Buyers pay
                Solana&apos;s network fee themselves, so they need a small
                amount of SOL alongside enough USDC to cover the item, VAT and
                the 1% fee — a wallet holding USDC and no SOL cannot check out.
              </p>
              {/* Stated here rather than only in the Terms because it is the
                  single most expensive thing for a merchant to assume wrongly:
                  someone who lists a product believing WRHSE ships it has
                  already sold something they have no plan to deliver. */}
              <p>
                <strong>You handle delivery yourself.</strong> WRHSE takes the
                payment and passes you the buyer&apos;s address — it does not
                ship anything. No couriers, labels, packaging, tracking or
                insurance are provided. Choosing the courier, covering the
                cost, meeting the timeline you advertised and sorting out
                anything lost or damaged are all yours. Say where you deliver
                to, what it costs and how long it takes in your listings and
                store description, because we can&apos;t answer that for you.
              </p>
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
