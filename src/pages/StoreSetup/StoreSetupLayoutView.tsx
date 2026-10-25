import { Suspense, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Outlet, useLocation, type NavigateFunction } from "react-router-dom";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { StoreEnforcementDialog } from "./StoreSetupGates";
import StoreProfileForm from "./StoreProfileForm";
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
}

function StepCard({ icon: Icon, title, description, children }: StepCardProps) {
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
  onStoreSaved: (store: StoreProfile) => void;
}

function StoreSetupOnboarding({ onStoreSaved }: StoreSetupOnboardingProps) {
  const { t } = useTranslation();
  return (
    <div className="onboardingWizard">
      <StepCard
        icon={StorefrontOutlinedIcon}
        title={t("merchant.storeSetupLayoutView.setUpYourStore")}
        description={t("merchant.storeSetupLayoutView.quickSetupDescription")}
      >
        <StoreProfileForm hideIntro onSaved={onStoreSaved} />
      </StepCard>
    </div>
  );
}

interface StoreSetupWorkspaceProps {
  myStore: StoreProfile | null;
  onProfileTab: boolean;
}

function StoreSetupWorkspace({
  myStore,
  onProfileTab,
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
            <Outlet />
          </Suspense>
        </div>
      </div>
    </>
  );
}

interface StoreSetupLayoutViewProps {
  session: { tenantSlug: string };
  myStore: StoreProfile | null;
  storeCreated: boolean;
  rejectedStore: boolean;
  blockedStore: boolean;
  switchPrivateError: string | null;
  switchingPrivate: boolean;
  onSwitchPrivate: () => void;
  onStoreSaved: (store: StoreProfile) => void;
  navigate: NavigateFunction;
}

export default function StoreSetupLayoutView({
  session,
  myStore,
  storeCreated,
  rejectedStore,
  blockedStore,
  switchPrivateError,
  switchingPrivate,
  onSwitchPrivate,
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
        {!storeCreated ? (
          <StoreSetupOnboarding onStoreSaved={onStoreSaved} />
        ) : (
          <StoreSetupWorkspace myStore={myStore} onProfileTab={onProfileTab} />
        )}
      </div>
    </StoreSessionProvider>
  );
}
