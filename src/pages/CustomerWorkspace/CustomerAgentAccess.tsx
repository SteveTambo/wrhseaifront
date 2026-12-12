import { Alert, Box, Divider, Typography } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import "../StoreSetup/MerchantDocs.scss";
import "../Profile/MerchantAgentAccess.scss";
import "./CustomerAgentAccess.scss";
import BuyerAgentActionDialog from "./BuyerAgentActionDialog";
import {
  BuyerAgentAccessIntro,
  BuyerAgentKeyForm,
  BuyerAgentKeyList,
} from "./CustomerAgentAccessSections";
import CustomerAgentAccessHeader from "./CustomerAgentAccessHeader";
import { useCustomerAgentAccess } from "./useCustomerAgentAccess";
import BuyerAgentSubscriptionPanel from "./BuyerAgentSubscriptionPanel";

export default function CustomerAgentAccess() {
  const { t } = useTranslation();
  const access = useCustomerAgentAccess();

  const selectAction = (
    key: (typeof access.keys)[number],
    action: "delete" | "revoke" | "rotate",
  ) => access.setConfirmation({ key, action });

  const closeDialog = () => {
    access.setConfirmation(null);
    access.setActionPassword("");
  };

  return (
    <main
      className="merchantDocs merchantAgentPage customerAgentAccessPage"
      aria-labelledby="buyer-agent-access-title"
    >
      <div className="customerAgentAccessTop">
        <CustomerAgentAccessHeader subscription={access.subscription} />
        <BuyerAgentSubscriptionPanel
          subscription={access.subscription}
          onSubscriptionChange={access.setSubscription}
        />
      </div>
      <section
        className="merchantAgentSetup"
        aria-label={t("customerWorkspace.connectAgent")}
      >
        <BuyerAgentAccessIntro />
        {access.error && (
          <Alert severity="error" className="merchantAgentAlert" role="alert">
            {access.error}
          </Alert>
        )}
        <BuyerAgentKeyForm
          name={access.name}
          setName={access.setName}
          currentPassword={access.currentPassword}
          setCurrentPassword={access.setCurrentPassword}
          scopes={access.scopes}
          onToggleScope={access.toggleScope}
          saving={access.saving}
          onSubmit={access.createKey}
          newKey={access.newKey}
          copied={access.copied}
          onCopy={access.copy}
        />
        <Divider className="merchantAgentDivider" />
        <Typography variant="subtitle1" className="merchantAgentSectionTitle">
          {t("agentAccess.yourIntegrations")}
        </Typography>
        <Box>
          <BuyerAgentKeyList
            keys={access.keys}
            loading={access.loading}
            actionKey={access.actionKey}
            onSelectAction={selectAction}
          />
        </Box>
      </section>
      <BuyerAgentActionDialog
        confirmation={access.confirmation}
        actionPassword={access.actionPassword}
        setActionPassword={access.setActionPassword}
        busy={Boolean(access.actionKey)}
        onConfirm={access.runConfirmedAction}
        onClose={closeDialog}
      />
    </main>
  );
}
