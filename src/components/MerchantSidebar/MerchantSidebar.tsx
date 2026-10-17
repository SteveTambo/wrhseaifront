import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import QueryStatsOutlinedIcon from "@mui/icons-material/QueryStatsOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import MenuOpenOutlinedIcon from "@mui/icons-material/MenuOpenOutlined";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import { useSelector } from "react-redux";
import { selectCurrentUser } from "../../redux/authSlice";
import { fetchMyOrders, fetchMyTickets } from "../../api/storeApi";
import { fetchMerchantConversations } from "../../api/merchantMessageApi";
import { getLastSeenOrdersAt } from "../../lib/orderNotifications";
import {
  getLastSeenMerchantActivity,
  markMerchantActivitySeen,
} from "../../lib/merchantNotifications";
import { useQueryClient } from "@tanstack/react-query";
import type { RootState } from "../../redux/store";
import { prefetchRoute } from "../../lib/routePrefetch";
import "./MerchantSidebar.scss";

type SidebarKind = "orders" | "tickets" | "messages";
type SidebarCounts = Record<SidebarKind, number>;
type SidebarItem = {
  label: string;
  to: string;
  icon: typeof Inventory2OutlinedIcon;
  end?: boolean;
  kind?: SidebarKind;
};

const ITEMS: SidebarItem[] = [
  {
    label: "Products",
    to: "/account/store/products",
    icon: Inventory2OutlinedIcon,
    end: true,
  },
  {
    label: "Orders",
    to: "/account/store/orders",
    icon: ShoppingBagOutlinedIcon,
    kind: "orders",
  },
  {
    label: "Tickets",
    to: "/account/store/tickets",
    icon: ConfirmationNumberOutlinedIcon,
    kind: "tickets",
  },
  {
    label: "Categories",
    to: "/account/store/categories",
    icon: CategoryOutlinedIcon,
  },
  {
    label: "Store Profile",
    to: "/account/store/profile",
    icon: StorefrontOutlinedIcon,
  },
  {
    label: "My Team",
    to: "/account/profile?tab=team",
    icon: GroupsOutlinedIcon,
  },
  {
    label: "AI Agents",
    to: "/account/store/agents",
    icon: SmartToyOutlinedIcon,
  },
  {
    label: "Analytics",
    to: "/account/store/analytics",
    icon: QueryStatsOutlinedIcon,
  },
  {
    label: "Messages",
    to: "/account/store/messages",
    icon: ForumOutlinedIcon,
    kind: "messages",
  },
  {
    label: "Docs",
    to: "/account/store/docs",
    icon: MenuBookOutlinedIcon,
  },
];

function MerchantSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const currentUser = useSelector((state: RootState) =>
    selectCurrentUser(state),
  );
  const queryClient = useQueryClient();
  const [counts, setCounts] = useState<SidebarCounts>({
    orders: 0,
    tickets: 0,
    messages: 0,
  });

  useEffect(() => {
    let cancelled = false;
    // These three lists only feed the badge counts, so leaving and re-entering
    // the workspace shouldn't download them again within a few minutes.
    const cachedFetch = <T,>(name: SidebarKind, queryFn: () => Promise<T>) =>
      queryClient.fetchQuery({
        queryKey: ["merchantSidebar", currentUser?.id, name],
        queryFn,
        staleTime: 5 * 60 * 1000,
      });
    const refresh = async () => {
      // A hidden tab doesn't need fresh badges; the next tick catches up.
      if (typeof document !== "undefined" && document.hidden) return;
      const [ordersResult, ticketsResult, messagesResult] =
        await Promise.allSettled([
          cachedFetch("orders", () => fetchMyOrders()),
          cachedFetch("tickets", () =>
            fetchMyTickets({ page: 1, pageSize: 100 }),
          ),
          cachedFetch("messages", () =>
            fetchMerchantConversations({ page: 1, pageSize: 50 }),
          ),
        ]);
      if (cancelled) return;
      const orders =
        ordersResult.status === "fulfilled"
          ? ordersResult.value.orders || []
          : [];
      const tickets =
        ticketsResult.status === "fulfilled"
          ? ticketsResult.value.tickets || []
          : [];
      const conversations =
        messagesResult.status === "fulfilled"
          ? messagesResult.value.conversations || []
          : [];
      const userId = currentUser?.id;
      const orderSeen = getLastSeenOrdersAt(userId);
      const ticketSeen = getLastSeenMerchantActivity("tickets", userId);
      setCounts({
        orders: orders.filter(
          (item) =>
            item.status === "PLACED" &&
            new Date(item.createdAt ?? 0).getTime() > orderSeen,
        ).length,
        tickets: tickets.filter(
          (item) => new Date(item.createdAt ?? 0).getTime() > ticketSeen,
        ).length,
        messages:
          messagesResult.status === "fulfilled" &&
          typeof messagesResult.value.unreadCount === "number" &&
          Number.isFinite(messagesResult.value.unreadCount)
            ? messagesResult.value.unreadCount
            : conversations.filter((item) => item.unread).length,
      });
    };
    refresh();
    const interval = setInterval(refresh, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [currentUser?.id, queryClient]);

  const handleNavigation = (kind: SidebarKind | undefined) => {
    if (!kind) return;
    markMerchantActivitySeen(kind, currentUser?.id);
    setCounts((current) => ({ ...current, [kind]: 0 }));
  };

  return (
    <aside className={`merchantSidebar${collapsed ? " isCollapsed" : ""}`}>
      <div className="merchantSidebarTop">
        <span className="merchantSidebarBrand">
          <span className="merchantSidebarMark" aria-hidden="true" />
          <span className="merchantSidebarLabel">Workspace</span>
        </span>
        <button
          type="button"
          className="merchantSidebarToggle"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={
            collapsed
              ? "Expand merchant navigation"
              : "Collapse merchant navigation"
          }
          aria-expanded={!collapsed}
          title={collapsed ? "Expand navigation" : "Collapse navigation"}
        >
          {collapsed ? <MenuOutlinedIcon /> : <MenuOpenOutlinedIcon />}
        </button>
      </div>

      <nav className="merchantSidebarNav" aria-label="Merchant workspace">
        {ITEMS.map(({ label, to, icon: Icon, end, kind }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="merchantSidebarLink"
            onClick={() => handleNavigation(kind)}
            onMouseEnter={() => prefetchRoute(to)}
            onFocus={() => prefetchRoute(to)}
            onTouchStart={() => prefetchRoute(to)}
            title={collapsed ? label : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
            {kind && counts[kind] > 0 && (
              <b className="merchantSidebarBadge">{counts[kind]}</b>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export default MerchantSidebar;
