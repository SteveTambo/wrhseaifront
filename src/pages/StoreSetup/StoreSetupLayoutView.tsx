import { Suspense, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
import { StoreSetupPanelFallback } from "./StoreSetupFallback";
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
      <div className="onboardingCardHeading">
        <div className="onboardingCardIcon" aria-hidden="true">
          <Icon />
        </div>
        <div>
          <h2>{title}</h2>
          <p className="onboardingCardDescription">{description}</p>
        </div>
      </div>
      <div className="onboardingCardBody">{children}</div>
      {footer && <div className="onboardingCardFooter">{footer}</div>}
    </div>
  );
}

function StoreSetupNotices() {
  const { t } = useTranslation();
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
          <strong>
            {t("merchant.storeSetupLayoutView.beforeYouCanTakePayments")}
          </strong>
          <p>{t("merchant.storeSetupLayoutView.salesSettleStraightToYour")}</p>
          <p>{t("merchant.storeSetupLayoutView.yourTreasuryNeedsSomeUsdc")}</p>
        </div>
      </div>
      <div className="storeSetupNoticeCard" role="note">
        <span className="storeSetupNoticeIcon">
          <LocalShippingOutlinedIcon fontSize="small" />
        </span>
        <div>
          <strong>
            {t("merchant.storeSetupLayoutView.youHandleDeliveryYourself")}
          </strong>
          <p>{t("merchant.storeSetupLayoutView.wrhseTakesThePaymentAnd")}</p>
          <p>{t("merchant.storeSetupLayoutView.sayWhereYouDeliverTo")}</p>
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
  const { t } = useTranslation();
  return (
    <div className="onboardingWizard">
      <OnboardingStepper activeIndex={activeStepIndex} />
      {activeStepIndex === 0 && (
        <StepCard
          icon={STEPS[0].icon}
          title={t("merchant.storeSetupLayoutView.setUpYourStore")}
          description={t("merchant.storeSetupLayoutView.thisIsHowYourStore")}
        >
          <StoreProfileForm hideIntro onSaved={onStoreSaved} />
        </StepCard>
      )}
      {activeStepIndex === 1 && (
        <StepCard
          icon={STEPS[1].icon}
          title={t("merchant.storeSetupLayoutView.organizeYourCatalog")}
          description={t("merchant.storeSetupLayoutView.addAtLeastOneCategory")}
          footer={
            <>
              <button
                type="button"
                className="onboardingSkip"
                onClick={onSkipCategories}
              >
                {t("merchant.storeSetupLayoutView.skipForNow")}
              </button>
              <Button
                variant="contained"
                endIcon={<ArrowForwardIcon />}
                disabled={!hasCategories}
                onClick={onContinue}
              >
                {t("merchant.storeSetupLayoutView.continue")}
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
          {/* Without its own boundary a tab's lazy chunk would blank the
              sidebar and header behind the app-wide route skeleton. */}
          <Suspense fallback={<StoreSetupPanelFallback />}>
            <Outlet context={{ onCategoriesChange }} />
          </Suspense>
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
  const { t } = useTranslation();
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
            <h1>{t("merchant.storeSetupLayoutView.myProfile")}</h1>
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
