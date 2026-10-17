import type { ComponentType, ReactNode } from "react";
import { Outlet, useLocation, type NavigateFunction } from "react-router-dom";
import { Button } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import { StoreEnforcementDialog } from "./StoreSetupGates";
import StoreProfileForm from "./StoreProfileForm";
import CategoriesManager from "./CategoriesManager";
import OnboardingStepper, { STEPS } from "./OnboardingStepper";
import StoreReviewStatus from "./StoreReviewStatus";
import MerchantSidebar from "../../components/MerchantSidebar/MerchantSidebar";
import { StoreSessionProvider } from "./StoreSessionContext";
import type { StoreProfile } from "../../api/storeProfileApi";

interface StepCardProps {
  icon: ComponentType;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

function StepCard({
  icon: Icon,
  title,
  description,
  children,
  footer,
}: StepCardProps) {
  return (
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
}

function StoreSetupNotices() {
  return (
    <div className="storeSetupNoticeGrid">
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
            Sales settle straight to your treasury wallet on Solana. WRHSE never
            holds your funds, so that wallet must be one you control and it must
            be set in the IVANA wallet configuration. Do not use a wallet you
            also buy from: paying yourself nets to zero and the order will be
            rejected.
          </p>
          <p>
            Your treasury needs some USDC starting balance to receive (ATA
            account). Buyers pay Solana&apos;s network fee themselves, so they
            need a small amount of SOL alongside enough USDC to cover the item,
            VAT and the 1.6% fee — a wallet holding USDC and no SOL cannot check
            out.
          </p>
        </div>
      </div>
      <div className="storeSetupNoticeCard" role="note">
        <span className="storeSetupNoticeIcon">
          <LocalShippingOutlinedIcon fontSize="small" />
        </span>
        <div>
          <strong>You handle delivery yourself</strong>
          <p>
            WRHSE takes the payment and passes you the buyer&apos;s address — it
            does not ship anything. No couriers, labels, packaging, tracking or
            insurance are provided. Choosing the courier, covering the cost,
            meeting the timeline you advertised and sorting out anything lost or
            damaged are all yours.
          </p>
          <p>
            Say where you deliver to, what it costs and how long it takes in
            your listings and store description, because we can&apos;t answer
            that for you.
          </p>
        </div>
      </div>
    </div>
  );
}

interface StoreSetupOnboardingProps {
  activeStepIndex: number;
  hasCategories: boolean;
  onSkipCategories: () => void;
  onContinue: () => void;
  onCategoriesChange: (categories: unknown[]) => void;
  onStoreSaved: (store: StoreProfile) => void;
}

function StoreSetupOnboarding({
  activeStepIndex,
  hasCategories,
  onSkipCategories,
  onContinue,
  onCategoriesChange,
  onStoreSaved,
}: StoreSetupOnboardingProps) {
  return (
    <div className="onboardingWizard">
      <OnboardingStepper activeIndex={activeStepIndex} />
      {activeStepIndex === 0 && (
        <StepCard
          icon={STEPS[0].icon}
          title="Set up your store"
          description="This is how your store appears to buyers browsing the marketplace. Pick which area you belong in (Fashion Merch, Accessories, ...) and add a name and branding."
        >
          <StoreProfileForm hideIntro onSaved={onStoreSaved} />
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
                onClick={onSkipCategories}
              >
                Skip for now
              </button>
              <Button
                variant="contained"
                endIcon={<ArrowForwardIcon />}
                disabled={!hasCategories}
                onClick={onContinue}
              >
                Continue
              </Button>
            </>
          }
        >
          <CategoriesManager onCategoriesChange={onCategoriesChange} />
        </StepCard>
      )}
    </div>
  );
}

interface StoreSetupWorkspaceProps {
  myStore: StoreProfile | null;
  onProfileTab: boolean;
  onCategoriesChange: (categories: unknown[]) => void;
}

function StoreSetupWorkspace({
  myStore,
  onProfileTab,
  onCategoriesChange,
}: StoreSetupWorkspaceProps) {
  return (
    <>
      {!onProfileTab && <StoreReviewStatus store={myStore} compact />}
      <StoreSetupNotices />
      <div className="storeSetupWorkspace">
        <MerchantSidebar />
        <div className="storeSetupContent">
          <Outlet context={{ onCategoriesChange }} />
        </div>
      </div>
    </>
  );
}

interface StoreSetupLayoutViewProps {
  session: { tenantSlug: string };
  myStore: StoreProfile | null;
  activeStepIndex: number;
  fullyOnboarded: boolean;
  hasCategories: boolean;
  rejectedStore: boolean;
  blockedStore: boolean;
  switchPrivateError: string | null;
  switchingPrivate: boolean;
  onSwitchPrivate: () => void;
  onSkipCategories: () => void;
  onContinue: () => void;
  onCategoriesChange: (categories: unknown[]) => void;
  onStoreSaved: (store: StoreProfile) => void;
  navigate: NavigateFunction;
}

export default function StoreSetupLayoutView({
  session,
  myStore,
  activeStepIndex,
  fullyOnboarded,
  hasCategories,
  rejectedStore,
  blockedStore,
  switchPrivateError,
  switchingPrivate,
  onSwitchPrivate,
  onSkipCategories,
  onContinue,
  onCategoriesChange,
  onStoreSaved,
  navigate,
}: StoreSetupLayoutViewProps) {
  const location = useLocation();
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
          onSwitchPrivate={onSwitchPrivate}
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
          <StoreSetupOnboarding
            activeStepIndex={activeStepIndex}
            hasCategories={hasCategories}
            onSkipCategories={onSkipCategories}
            onContinue={onContinue}
            onCategoriesChange={onCategoriesChange}
            onStoreSaved={onStoreSaved}
          />
        ) : (
          <StoreSetupWorkspace
            myStore={myStore}
            onProfileTab={onProfileTab}
            onCategoriesChange={onCategoriesChange}
          />
        )}
      </div>
    </StoreSessionProvider>
  );
}
