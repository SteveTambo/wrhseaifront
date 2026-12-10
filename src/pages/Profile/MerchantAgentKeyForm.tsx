import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  TextField,
  Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import useMerchantAgentAccess, {
  isFreeAgentScope,
  scopeOptions,
} from "./useMerchantAgentAccess";

type AgentAccess = ReturnType<typeof useMerchantAgentAccess>;
type AgentScope = AgentAccess["scopes"][number];
type PermissionGroupTitle =
  | "agentAccess.permissionGroups.catalog"
  | "agentAccess.permissionGroups.store"
  | "agentAccess.permissionGroups.orders"
  | "agentAccess.permissionGroups.buyers"
  | "agentAccess.permissionGroups.agent";

const permissionGroups: {
  id: string;
  title: PermissionGroupTitle;
  scopes: AgentScope[];
}[] = [
  {
    id: "catalog",
    title: "agentAccess.permissionGroups.catalog",
    scopes: [
      "catalog:read",
      "catalog:draft",
      "catalog:write",
      "catalog:direct_publish",
      "catalog:publish",
      "catalog:manage",
    ],
  },
  {
    id: "store",
    title: "agentAccess.permissionGroups.store",
    scopes: ["store:write"],
  },
  {
    id: "orders",
    title: "agentAccess.permissionGroups.orders",
    scopes: ["orders:read", "checkout:purchase", "orders:manage"],
  },
  {
    id: "buyers",
    title: "agentAccess.permissionGroups.buyers",
    scopes: [
      "wishlist:read",
      "wishlist:track",
      "messages:read",
      "messages:write",
    ],
  },
  {
    id: "agent",
    title: "agentAccess.permissionGroups.agent",
    scopes: ["agent-chat:worker"],
  },
];

const BUYER_SCOPES: AgentScope[] = [
  "checkout:purchase",
  "wishlist:read",
  "wishlist:track",
  "messages:read",
  "messages:write",
];

export default function MerchantAgentKeyForm({
  access,
  buyerMode,
}: {
  access: AgentAccess;
  buyerMode: boolean;
}) {
  const { t } = useTranslation();
  const isPro = access.subscription?.tier === "PRO";
  const [expandedGroups, setExpandedGroups] = React.useState<string[]>([]);
  const visibleScopes = scopeOptions.filter(
    (scope) =>
      (!buyerMode || BUYER_SCOPES.includes(scope.id)) &&
      (isPro || isFreeAgentScope(scope.id)),
  );

  return (
    <Box
      component="form"
      onSubmit={access.createKey}
      className="merchantAgentForm"
    >
      <TextField
        fullWidth
        label={t("agentAccess.integrationName")}
        className="merchantAgentName"
        value={access.name}
        onChange={(event) => access.setName(event.target.value)}
        inputProps={{ maxLength: 80 }}
        required
      />
      <TextField
        fullWidth
        type="password"
        label={t("agentAccess.currentPassword")}
        autoComplete="current-password"
        value={access.currentPassword}
        inputProps={{ "aria-label": t("agentAccess.currentPassword") }}
        onChange={(event) => access.setCurrentPassword(event.target.value)}
        required
      />
      <Typography variant="subtitle2" className="merchantAgentPermissionsTitle">
        {t("agentAccess.permissions")}
      </Typography>
      <Typography variant="body2" className="merchantAgentPermissionsIntro">
        {t("agentAccess.permissionsIntro")}
      </Typography>
      <div className="merchantAgentPermissionGroups">
        {permissionGroups.map((group) => {
          const groupScopes = visibleScopes.filter((scope) =>
            group.scopes.includes(scope.id),
          );
          if (!groupScopes.length) return null;
          const selectedCount = groupScopes.filter((scope) =>
            access.scopes.includes(scope.id),
          ).length;
          return (
            <Accordion
              key={group.id}
              className="merchantAgentPermissionGroup"
              expanded={expandedGroups.includes(group.id)}
              onChange={(_, expanded) =>
                setExpandedGroups((current) =>
                  expanded
                    ? current.includes(group.id)
                      ? current
                      : [...current, group.id]
                    : current.filter((id) => id !== group.id),
                )
              }
            >
              <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                <div className="merchantAgentPermissionGroupHeading">
                  <Typography variant="body2" fontWeight={700}>
                    {t(group.title)}
                  </Typography>
                  <Typography
                    variant="caption"
                    className="merchantAgentPermissionGroupCount"
                  >
                    {t("agentAccess.permissionSelectionCount", {
                      selected: selectedCount,
                      total: groupScopes.length,
                    })}
                  </Typography>
                </div>
              </AccordionSummary>
              <AccordionDetails className="merchantAgentPermissionGroupDetails">
                {groupScopes.map((scope) => (
                  <FormControlLabel
                    key={scope.id}
                    className="merchantAgentPermission"
                    control={
                      <Checkbox
                        checked={access.scopes.includes(scope.id)}
                        onChange={() => access.toggleScope(scope.id)}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2" fontWeight={700}>
                          {scope.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {scope.description}
                        </Typography>
                      </Box>
                    }
                  />
                ))}
              </AccordionDetails>
            </Accordion>
          );
        })}
      </div>
      <Button
        type="submit"
        variant="contained"
        className="merchantAgentCreateButton"
        disabled={
          access.saving ||
          !access.name.trim() ||
          !access.scopes.length ||
          !access.currentPassword
        }
      >
        {access.saving ? (
          <CircularProgress size={20} color="inherit" />
        ) : (
          t("agentAccess.create")
        )}
      </Button>
    </Box>
  );
}
