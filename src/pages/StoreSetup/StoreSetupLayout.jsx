// @ts-nocheck
import React, { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useAccountScope } from "../../lib/accountQueryScope";
import { fetchShared } from "../../lib/sharedFetch";
import { Button } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { StoreEnforcementDialog, StoreSetupGate } from "./StoreSetupGates";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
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
import MerchantSidebar from "../../components/MerchantSidebar/MerchantSidebar";
import { localStore } from "../../lib/safeStorage";
import "../../components/ReportModal/ReportModal.scss";
import "./StoreSetup.scss";
import "./StoreOnboarding.scss";

const skipKey = (tenantSlug) => `wrhse_categories_skipped_${tenantSlug}`;

// Step card: icon, heading, description, content and optional footer.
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

// Store setup needs a saved tenant key, so this first checks the account
// for one. Only the tenantSlug is passed down (StoreSessionContext); the
// key itself is never needed here.
//
// It then enforces the setup order (details, categories, products) on
// every /account/store/* route. The API would accept a product without
// them, but it would never show up in the marketplace. Re-checked on
// every mount, so removing the last category brings the step back.
const StoreSetupLayout = () => {
  const accountScope = useAccountScope();
  const navigate = useNavigate();
  const [session, setSession] = useState(null); // { tenantSlug }
  const [checkingSaved, setCheckingSaved] = useState(true);
  // The saved-key check itself failed, as opposed to no key being saved.
  const [checkSavedFailed, setCheckSavedFailed] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  // null | "error". Fails closed so a new merchant can't skip the setup
  // steps on a dropped request.
  const [onboardingError, setOnboardingError] = useState(null);
  const [myStore, setMyStore] = useState(null);
  // categoriesDone moves past the step (Continue/Skip or categories from
  // the API); hasCategories only enables Continue. Kept separate so adding
  // a category doesn't jump ahead.
  const [categoriesDone, setCategoriesDone] = useState(false);
  const [hasCategories, setHasCategories] = useState(false);
  const [switchingPrivate, setSwitchingPrivate] = useState(false);
  const [switchPrivateError, setSwitchPrivateError] = useState(null);

  // Refresh the review status when the profile form saves, instead of
  // refetching on every tab.
  useEffect(() => {
    const onStoreSaved = (event) => setMyStore(event.detail);
    window.addEventListener(STORE_SAVED_EVENT, onStoreSaved);
    return () => window.removeEventListener(STORE_SAVED_EVENT, onStoreSaved);
  }, []);

  const loadSavedKey = () => {
    setCheckingSaved(true);
    setCheckSavedFailed(false);
    let cancelled = false;
    fetchShared(accountScope, "saved-tenant-key", () =>
      fetchMySavedTenantApiKey(),
    )
      .then(({ hasKey, tenantSlug }) => {
        if (cancelled) return;
        if (hasKey && tenantSlug) {
          setSession({ tenantSlug });
        }
      })
      .catch(() => {
        // Say the check failed rather than implying no key was saved.
        if (!cancelled) setCheckSavedFailed(true);
      })
      .finally(() => {
        if (!cancelled) setCheckingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadSavedKey, [accountScope]);

  const loadOnboardingState = () => {
    if (!session) return undefined;
    let cancelled = false;
    setCheckingOnboarding(true);
    setOnboardingError(null);
    Promise.all([
      fetchShared(accountScope, "my-store", () => fetchMyStoreProfile()),
      fetchMyCategories(),
    ])
      .then(([store, categories]) => {
        if (cancelled) return;
        setMyStore(store);
        setHasCategories(categories.length > 0);
        if (categories.length > 0) {
          // A real category exists, so clear any stale "skip" flag.
          localStore.remove(skipKey(session.tenantSlug));
          setCategoriesDone(true);
        } else {
          const skipped = localStore.get(skipKey(session.tenantSlug)) === "1";
          setCategoriesDone(skipped);
        }
      })
      .catch(() => {
        // Show a retryable error rather than assuming setup is complete.
        if (!cancelled) setOnboardingError("Could not check your store setup.");
      })
      .finally(() => {
        if (!cancelled) setCheckingOnboarding(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadOnboardingState, [session, accountScope]);

  const handleSkipCategories = () => {
    localStore.set(skipKey(session.tenantSlug), "1");
    setCategoriesDone(true);
  };

  const handleCategoriesChanged = (categories) => {
    const hasAnyCategory = categories.length > 0;
    setHasCategories(hasAnyCategory);
    if (hasAnyCategory) localStore.remove(skipKey(session.tenantSlug));
    if (
      !hasAnyCategory &&
      localStore.get(skipKey(session.tenantSlug)) !== "1"
    ) {
      setCategoriesDone(false);
    }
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
        locationCountry: myStore.locationCountry || "",
        locationCity: myStore.locationCity || "",
        locationRegion: myStore.locationRegion || "",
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

  if (checkingSaved || !session || checkingOnboarding || onboardingError) {
    return (
      <StoreSetupGate
        checkingSaved={checkingSaved}
        session={session}
        checkSavedFailed={checkSavedFailed}
        checkingOnboarding={checkingOnboarding}
        onboardingError={onboardingError}
        onRetrySaved={loadSavedKey}
        onRetryOnboarding={loadOnboardingState}
      />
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
        <StoreEnforcementDialog
          rejectedStore={rejectedStore}
          blockedStore={blockedStore}
          myStore={myStore}
          switchPrivateError={switchPrivateError}
          switchingPrivate={switchingPrivate}
          onSwitchPrivate={handleSwitchBackToPrivate}
          navigate={navigate}
        />
        <div className="storeSetupHeader">
          <div>
            <h1>My Profile</h1>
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
                description="This is how your store appears to buyers browsing the marketplace. Pick which area you belong in (Fashion Merch, Accessories, ...) and add a name and branding."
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
                description="Add at least one category so buyers can browse your store by type. If you skip, choose an area when adding each uncategorised product. You can add categories later."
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
                  onCategoriesChange={handleCategoriesChanged}
                />
              </StepCard>
            )}
          </div>
        ) : (
          <>
            {/* Review status on every tab, so hidden products have a visible
                reason. */}
            {!onProfileTab && <StoreReviewStatus store={myStore} compact />}

            {/* Above the tabs because both apply to every sale. */}
            <div className="storeSetupNoticeGrid">
              {/* Matches what the payment path enforces: the buyer needs enough
                  USDC and SOL, and the treasury must receive its share. */}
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

              {/* Stated up front: merchants deliver their own orders. */}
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
            <div className="storeSetupWorkspace">
              <MerchantSidebar />
              <div className="storeSetupContent">
                <Outlet
                  context={{ onCategoriesChange: handleCategoriesChanged }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </StoreSessionProvider>
  );
};

export default StoreSetupLayout;
