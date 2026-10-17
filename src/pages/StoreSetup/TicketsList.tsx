import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useStoreSession } from "./StoreSessionContext";
import { markMerchantActivitySeen } from "../../lib/merchantNotifications";
import { selectCurrentUser } from "../../redux/authSlice";
import TicketCheckPanel from "./TicketCheckPanel";
import TicketsListResults from "./TicketsListResults";
import TicketsListDialogs from "./TicketsListDialogs";
import TicketsListControls from "./TicketsListControls";
import useTicketsListPage from "./useTicketsListPage";

const TicketsList = () => {
  const { tenantSlug, teamAccess = false } = useStoreSession();
  const teamTenantSlug = teamAccess ? tenantSlug : undefined;
  const currentUser = useSelector(selectCurrentUser);

  useEffect(() => {
    markMerchantActivitySeen("tickets", currentUser?.id);
  }, [currentUser?.id]);

  const page = useTicketsListPage({
    tenantSlug,
    teamTenantSlug,
    teamAccess,
  });

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>Tickets</h2>
      </div>

      <TicketCheckPanel {...page.checkPanelProps} />
      <TicketsListControls {...page.controlsProps} />
      <TicketsListResults {...page.resultsProps} />
      <TicketsListDialogs {...page.dialogsProps} />
    </div>
  );
};

export default TicketsList;
