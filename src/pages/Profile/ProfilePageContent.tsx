import React, { type ComponentProps } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Alert, Box, Tab, Tabs, Typography } from "@mui/material";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import ManageAccountsRounded from "@mui/icons-material/ManageAccountsRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import { getInitials } from "./profileAvatar";
import WalletPanel from "./WalletPanel";
import AdvertisingTab from "./Advertising/AdvertisingTab";
import AgentSubscriptionPanel from "./AgentSubscriptionPanel";
import { AccountSettingsTab, TeamManagementTab } from "./ProfilePanels";
import type { AccountSettingsTabProps } from "./ProfilePanelsAccount";
import type { ProfileFormHandlers } from "./profileFormHandlers";
import type { TeamManagementProps } from "./profileTeamProps";

export type ProfileTab =
  "account" | "team" | "wallet" | "advertising" | "subscriptions";

interface ProfileNavigationTabsProps {
  activeTab: ProfileTab;
  setActiveTab: (value: ProfileTab) => void;
  setSearchParams: (
    params: Record<string, string>,
    options: { replace: boolean },
  ) => void;
}

function ProfileNavigationTabs({
  activeTab,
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
      sx={{
        mb: 3,
        borderBottom: "1px solid rgba(0,0,0,0.06)",
        minHeight: 0,
        ".MuiTabs-flexContainer": { gap: 1 },
        ".MuiTab-root": {
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          fontSize: "0.78rem",
          minHeight: 42,
          color: "rgba(17,17,17,0.56)",
          padding: "10px 0 12px",
          transition: "color 180ms ease",
          "&.Mui-selected": { color: "var(--color-primary)" },
        },
        ".MuiTabs-indicator": {
          backgroundColor: "var(--color-primary)",
          height: 3,
          borderRadius: "99px",
        },
      }}
    >
      <Tab
        value="account"
        icon={<ManageAccountsRounded />}
        iconPosition="start"
        label={t("profile.tabs.account")}
      />
      <Tab
        value="team"
        icon={<GroupsRounded />}
        iconPosition="start"
        label={t("profile.tabs.team")}
      />
      <Tab
        value="wallet"
        icon={<AccountBalanceWalletRounded />}
        iconPosition="start"
        label={t("profile.tabs.wallet")}
      />
      <Tab
        value="advertising"
        icon={<CampaignRounded />}
        iconPosition="start"
        label={t("profile.tabs.advertising")}
      />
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
  currentUser: { username?: string; rewardPoints?: number } | null;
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
          <Box className="profileHeroGlow profileHeroGlowOne" />
          <Box className="profileHeroGlow profileHeroGlowTwo" />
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
          <Box className="profileHeroMark" aria-hidden="true">
            W
          </Box>
        </Box>
        <ProfileNavigationTabs
          activeTab={activeTab}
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
        ) : activeTab === "wallet" ? (
          <WalletPanel
            rewardPoints={currentUser?.rewardPoints ?? 0}
            onRewardsClaimed={onRewardsClaimed}
          />
        ) : activeTab === "advertising" ? (
          <AdvertisingTab />
        ) : activeTab === "subscriptions" ? (
          <AgentSubscriptionPanel />
        ) : (
          <TeamManagementTab {...teamProps} />
        )}
      </Box>
    </Box>
  );
}
