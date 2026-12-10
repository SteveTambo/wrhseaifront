import React, { type ComponentProps } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Alert, Box, Tab, Tabs, Typography } from "@mui/material";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import ManageAccountsRounded from "@mui/icons-material/ManageAccountsRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import LocalShippingRounded from "@mui/icons-material/LocalShippingRounded";
import { getInitials } from "./profileAvatar";
import WalletPanel from "./WalletPanel";
import AdvertisingTab from "./Advertising/AdvertisingTab";
import AgentSubscriptionPanel from "./AgentSubscriptionPanel";
import ConsumerDeliverySettingsTab from "./ConsumerDeliverySettingsTab";
import { AccountSettingsTab, TeamManagementTab } from "./ProfilePanels";
import type { AccountSettingsTabProps } from "./ProfilePanelsAccount";
import type { ProfileFormHandlers } from "./profileFormHandlers";
import type { TeamManagementProps } from "./profileTeamProps";
import type { ProfileTab } from "./profileTabs";

export type { ProfileTab } from "./profileTabs";

interface ProfileNavigationTabsProps {
  activeTab: ProfileTab;
  isConsumer?: boolean;
  setActiveTab: (value: ProfileTab) => void;
  setSearchParams: (
    params: Record<string, string>,
    options: { replace: boolean },
  ) => void;
}

function ProfileNavigationTabs({
  activeTab,
  isConsumer = false,
  setActiveTab,
  setSearchParams,
}: ProfileNavigationTabsProps) {
  const { t } = useTranslation();
  return (
    <Tabs
      className="profileTabs"
      value={activeTab}
      variant="scrollable"
      scrollButtons={false}
      onChange={(_, value: ProfileTab) => {
        setActiveTab(value);
        setSearchParams({ tab: value }, { replace: true });
      }}
    >
      <Tab
        value="account"
        icon={<ManageAccountsRounded />}
        iconPosition="start"
        label={t("profile.tabs.account")}
      />
      {isConsumer && (
        <Tab
          value="delivery"
          icon={<LocalShippingRounded />}
          iconPosition="start"
          label={t("profile.tabs.delivery")}
        />
      )}
      {!isConsumer && (
        <Tab
          value="team"
          icon={<GroupsRounded />}
          iconPosition="start"
          label={t("profile.tabs.team")}
        />
      )}
      <Tab
        value="wallet"
        icon={<AccountBalanceWalletRounded />}
        iconPosition="start"
        label={t("profile.tabs.wallet")}
      />
      {!isConsumer && (
        <Tab
          value="advertising"
          icon={<CampaignRounded />}
          iconPosition="start"
          label={t("profile.tabs.advertising")}
        />
      )}
      <Tab
        value="subscriptions"
        icon={<CreditCardRounded />}
        iconPosition="start"
        label={t("profile.tabs.subscriptions")}
      />
    </Tabs>
  );
}

interface ProfilePageContentProps
  extends ProfileNavigationTabsProps, ProfileFormHandlers {
  profileForm: AccountSettingsTabProps["profileForm"];
  currentUser: {
    username?: string;
    email?: string;
    rewardPoints?: number;
    accountMode?: "CONSUMER" | "BUSINESS" | null;
  } | null;
  profileAction: AccountSettingsTabProps["profileAction"];
  onRewardsClaimed?: ComponentProps<typeof WalletPanel>["onRewardsClaimed"];
  emailChangeRequest: AccountSettingsTabProps["emailChangeRequest"];
  passwordAction: AccountSettingsTabProps["passwordAction"];
  passwordForm: AccountSettingsTabProps["passwordForm"];
  setDeleteOpen: AccountSettingsTabProps["setDeleteOpen"];
  teamProps: TeamManagementProps;
}

export default function ProfilePageContent(props: ProfilePageContentProps) {
  const {
    activeTab,
    isConsumer,
    setActiveTab,
    setSearchParams,
    profileForm,
    currentUser,
    profileAction,
    onRewardsClaimed,
    handleProfileSubmit,
    handleProfileChange,
    emailChangeRequest,
    passwordAction,
    passwordForm,
    handlePasswordSubmit,
    handlePasswordChange,
    setDeleteOpen,
    teamProps,
  } = props;
  const { t } = useTranslation();

  return (
    <Box className="authPage profilePage">
      <Box className="authCard profileGlassCard" sx={{ maxWidth: 720 }}>
        <Box className="profileHero">
          <Box className="profileAvatarOrb" aria-hidden="true">
            {getInitials(profileForm.username || currentUser?.username || "WR")}
          </Box>
          <Box className="profileHeroCopy">
            <Typography className="profileEyebrow">
              {t("profile.eyebrow")}
            </Typography>
            <Typography
              variant="h5"
              className="profileHeroTitle profileUndergroundHeading"
            >
              {profileForm.username ||
                currentUser?.username ||
                t("profile.yourAccount")}
            </Typography>
            <Typography className="profileHeroSubtitle">
              {t("profile.subtitle")}
            </Typography>
          </Box>
        </Box>
        <ProfileNavigationTabs
          activeTab={activeTab}
          isConsumer={isConsumer}
          setActiveTab={setActiveTab}
          setSearchParams={setSearchParams}
        />
        {profileAction.error && (
          <Alert severity="error" sx={{ my: 2 }}>
            {profileAction.error}
          </Alert>
        )}
        {profileAction.success && (
          <Alert severity="success" sx={{ my: 2 }}>
            {profileAction.success}
          </Alert>
        )}
        {activeTab === "account" ? (
          <AccountSettingsTab
            profileForm={profileForm}
            accountMode={currentUser?.accountMode}
            handleProfileSubmit={handleProfileSubmit}
            handleProfileChange={handleProfileChange}
            emailChangeRequest={emailChangeRequest}
            profileAction={profileAction}
            passwordAction={passwordAction}
            passwordForm={passwordForm}
            handlePasswordSubmit={handlePasswordSubmit}
            handlePasswordChange={handlePasswordChange}
            setDeleteOpen={setDeleteOpen}
          />
        ) : activeTab === "delivery" && isConsumer ? (
          <ConsumerDeliverySettingsTab defaultEmail={currentUser?.email} />
        ) : activeTab === "wallet" ? (
          <WalletPanel
            rewardPoints={currentUser?.rewardPoints ?? 0}
            onRewardsClaimed={onRewardsClaimed}
          />
        ) : activeTab === "advertising" ? (
          <AdvertisingTab />
        ) : activeTab === "subscriptions" ? (
          <AgentSubscriptionPanel />
        ) : activeTab === "team" ? (
          <TeamManagementTab {...teamProps} />
        ) : null}
      </Box>
    </Box>
  );
}
