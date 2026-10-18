import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAccountScope } from "../../lib/accountQueryScope";
import { fetchShared } from "../../lib/sharedFetch";
import { StoreSetupGate } from "./StoreSetupGates";
import {
  fetchMySavedTenantApiKey,
  fetchMyCategories,
} from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import type { StoreProfile } from "../../api/storeProfileApi";
import { STORE_SAVED_EVENT } from "./StoreReviewStatus";
import StoreSetupLayoutView from "./StoreSetupLayoutView";
import { localStore } from "../../lib/safeStorage";
import useSwitchStorePrivacy from "./useSwitchStorePrivacy";
import "../../components/ReportModal/ReportModal.scss";
import "./StoreSetup.scss";
import "./StoreOnboarding.scss";

const skipKey = (tenantSlug: string) =>
  `wrhse_categories_skipped_${tenantSlug}`;

function syncCategoryProgress(
  categories: unknown[],
  session: { tenantSlug: string } | null,
  setHasCategories: (hasCategories: boolean) => void,
  setCategoriesDone: (categoriesDone: boolean) => void,
) {
  const hasAnyCategory = categories.length > 0;
  setHasCategories(hasAnyCategory);
  if (!session) return;
  const key = skipKey(session.tenantSlug);
  if (hasAnyCategory) localStore.remove(key);
  else if (localStore.get(key) !== "1") setCategoriesDone(false);
}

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
  const [session, setSession] = useState<{ tenantSlug: string } | null>(null);
  const [checkingSaved, setCheckingSaved] = useState(true);
  // The saved-key check itself failed, as opposed to no key being saved.
  const [checkSavedFailed, setCheckSavedFailed] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  // null | "error". Fails closed so a new merchant can't skip the setup
  // steps on a dropped request.
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [myStore, setMyStore] = useState<StoreProfile | null>(null);
  // categoriesDone moves past the step (Continue/Skip or categories from
  // the API); hasCategories only enables Continue. Kept separate so adding
  // a category doesn't jump ahead.
  const [categoriesDone, setCategoriesDone] = useState(false);
  const [hasCategories, setHasCategories] = useState(false);
  const [switchingPrivate, setSwitchingPrivate] = useState(false);
  const [switchPrivateError, setSwitchPrivateError] = useState<string | null>(
    null,
  );
  const savedKeyRequest = useRef(0);
  const onboardingRequest = useRef(0);

  // Refresh the review status when the profile form saves, instead of
  // refetching on every tab.
  useEffect(() => {
    const onStoreSaved = (event: Event) => {
      const store = (event as CustomEvent<StoreProfile>).detail;
      if (store) setMyStore(store);
    };
    window.addEventListener(STORE_SAVED_EVENT, onStoreSaved);
    return () => window.removeEventListener(STORE_SAVED_EVENT, onStoreSaved);
  }, []);

  const loadSavedKey = () => {
    const request = ++savedKeyRequest.current;
    let cancelled = false;
    setCheckingSaved(true);
    setCheckSavedFailed(false);
    setSession(null);
    setMyStore(null);
    setHasCategories(false);
    setCategoriesDone(false);
    setOnboardingError(null);
    fetchShared(accountScope, "saved-tenant-key", () =>
      fetchMySavedTenantApiKey(),
    )
      .then(({ hasKey, tenantSlug }) => {
        if (cancelled || request !== savedKeyRequest.current) return;
        if (hasKey && tenantSlug) {
          setSession({ tenantSlug });
        }
      })
      .catch(() => {
        // Say the check failed rather than implying no key was saved.
        if (!cancelled && request === savedKeyRequest.current)
          setCheckSavedFailed(true);
      })
      .finally(() => {
        if (!cancelled && request === savedKeyRequest.current)
          setCheckingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadSavedKey, [accountScope]);

  const loadOnboardingState = () => {
    if (!session) return undefined;
    const request = ++onboardingRequest.current;
    let cancelled = false;
    setCheckingOnboarding(true);
    setOnboardingError(null);
    Promise.all([
      fetchShared(accountScope, "my-store", () => fetchMyStoreProfile()),
      fetchMyCategories(),
    ])
      .then(([store, categories]) => {
        if (cancelled || request !== onboardingRequest.current) return;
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
        if (!cancelled && request === onboardingRequest.current)
          setOnboardingError("Could not check your store setup.");
      })
      .finally(() => {
        if (!cancelled && request === onboardingRequest.current)
          setCheckingOnboarding(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadOnboardingState, [session, accountScope]);

  const handleSkipCategories = () => {
    if (!session) return;
    localStore.set(skipKey(session.tenantSlug), "1");
    setCategoriesDone(true);
  };

  const handleCategoriesChanged = (categories: unknown[]) =>
    syncCategoryProgress(
      categories,
      session,
      setHasCategories,
      setCategoriesDone,
    );

  const handleSwitchBackToPrivate = useSwitchStorePrivacy({
    myStore,
    setMyStore,
    switchingPrivate,
    setSwitchingPrivate,
    setSwitchPrivateError,
  });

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

  return (
    <StoreSetupLayoutView
      session={session}
      myStore={myStore}
      activeStepIndex={activeStepIndex}
      fullyOnboarded={fullyOnboarded}
      hasCategories={hasCategories}
      rejectedStore={rejectedStore}
      blockedStore={blockedStore}
      switchPrivateError={switchPrivateError}
      switchingPrivate={switchingPrivate}
      onSwitchPrivate={handleSwitchBackToPrivate}
      onSkipCategories={handleSkipCategories}
      onContinue={() => setCategoriesDone(true)}
      onCategoriesChange={handleCategoriesChanged}
      onStoreSaved={setMyStore}
      navigate={navigate}
    />
  );
};

export default StoreSetupLayout;
