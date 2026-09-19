import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import QueryStatsOutlinedIcon from "@mui/icons-material/QueryStatsOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import MenuOpenOutlinedIcon from "@mui/icons-material/MenuOpenOutlined";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import "./MerchantSidebar.scss";

const ITEMS = [
  { label: "Products", to: "/account/store/products", icon: Inventory2OutlinedIcon, end: true },
  { label: "Orders", to: "/account/store/orders", icon: ShoppingBagOutlinedIcon },
  { label: "Tickets", to: "/account/store/tickets", icon: ConfirmationNumberOutlinedIcon },
  { label: "Categories", to: "/account/store/categories", icon: CategoryOutlinedIcon },
  { label: "Store Profile", to: "/account/store/profile", icon: StorefrontOutlinedIcon },
  { label: "Analytics", to: "/account/store/analytics", icon: QueryStatsOutlinedIcon },
  { label: "Messages", to: "/account/store/messages", icon: ForumOutlinedIcon },
];

function MerchantSidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={`merchantSidebar${collapsed ? " isCollapsed" : ""}`}>
      <div className="merchantSidebarTop">
        <span className="merchantSidebarLabel">Workspace</span>
        <button
          type="button"
          className="merchantSidebarToggle"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand merchant navigation" : "Collapse merchant navigation"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand navigation" : "Collapse navigation"}
        >
          {collapsed ? <MenuOutlinedIcon /> : <MenuOpenOutlinedIcon />}
        </button>
      </div>

      <nav className="merchantSidebarNav" aria-label="Merchant workspace">
        {ITEMS.map(({ label, to, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="merchantSidebarLink"
            title={collapsed ? label : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export default MerchantSidebar;