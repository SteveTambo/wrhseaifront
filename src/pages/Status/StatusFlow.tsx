import type { ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { linkState, type NodeState } from "./statusModel";

interface StatusFlowProps {
  wrhse: NodeState;
  ivana: NodeState;
}

const GLYPH_PROPS = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

const GLYPHS: Record<"buyer" | "wrhse" | "ivana" | "settlement", ReactNode> = {
  buyer: (
    <svg {...GLYPH_PROPS}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </svg>
  ),
  wrhse: (
    <svg {...GLYPH_PROPS}>
      <path d="M4 9l1.5-4.5h13L20 9" />
      <path d="M5 9v10.5h14V9" />
      <path d="M9.5 19.5v-5h5v5" />
    </svg>
  ),
  ivana: (
    <svg {...GLYPH_PROPS}>
      <path d="M13 3L5 13.5h6L10 21l9-11h-6.5L13 3z" />
    </svg>
  ),
  settlement: (
    <svg {...GLYPH_PROPS}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.2l2.5 2.5 4.5-5" />
    </svg>
  ),
};

function FlowNode({
  kind,
  name,
  state,
  stateLabel,
}: {
  kind: keyof typeof GLYPHS;
  name: string;
  state: NodeState | "neutral";
  stateLabel?: string;
}) {
  return (
    <li className="stsNode" data-state={state}>
      <span className="stsNodeDisc">
        <span className="stsNodePulse" aria-hidden="true" />
        {GLYPHS[kind]}
      </span>
      <span className="stsNodeName">{name}</span>
      {stateLabel ? <span className="stsNodeState">{stateLabel}</span> : null}
    </li>
  );
}

// A dashed line between two nodes. Two copies, one per layout (across on
// wide screens, down when the diagram stacks), so the dashes can animate as
// SVG strokes in both.
function FlowLink({ state }: { state: NodeState | "neutral" }) {
  return (
    <li className="stsLink" data-state={state} aria-hidden="true">
      <svg
        className="stsLinkAcross"
        viewBox="0 0 100 4"
        preserveAspectRatio="none"
      >
        <line x1="0" y1="2" x2="100" y2="2" className="stsDashLine" />
      </svg>
      <svg
        className="stsLinkDown"
        viewBox="0 0 4 100"
        preserveAspectRatio="none"
      >
        <line x1="2" y1="0" x2="2" y2="100" className="stsDashLine" />
      </svg>
    </li>
  );
}

/** Buyer -> WRHSE -> IVANA -> Settlement, coloured by service state. */
export default function StatusFlow({ wrhse, ivana }: StatusFlowProps) {
  const { t } = useTranslation();
  const label = (state: NodeState) => t(`status.state.${state}`);
  return (
    <ol className="stsFlow" aria-label={t("status.flow.label")}>
      <FlowNode kind="buyer" name={t("status.flow.buyer")} state="neutral" />
      <FlowLink state={wrhse} />
      <FlowNode
        kind="wrhse"
        name={t("status.flow.wrhse")}
        state={wrhse}
        stateLabel={label(wrhse)}
      />
      <FlowLink state={linkState(wrhse, ivana)} />
      <FlowNode
        kind="ivana"
        name={t("status.flow.ivana")}
        state={ivana}
        stateLabel={label(ivana)}
      />
      <FlowLink state={ivana} />
      <FlowNode
        kind="settlement"
        name={t("status.flow.settlement")}
        state="neutral"
      />
    </ol>
  );
}
