import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";

// Stands in for a merchant page (or the whole workspace) while it loads. It
// uses the same panel frame the loaded pages draw, so content replacing it
// doesn't change the card's outline or push the footer.
export function StoreSetupPanelFallback({ rows = 6 }: { rows?: number }) {
  return (
    <div className="storeSetupPanel">
      <PanelSkeleton rows={rows} />
    </div>
  );
}

// Same outer frame as StoreSetupLayoutView (header spot + panel), for the
// saved-key and onboarding checks that run before the workspace can render.
export function StoreSetupShellFallback() {
  return (
    <div className="storeSetup" role="status" aria-busy="true">
      <div className="storeSetupHeader">
        <h1 aria-hidden="true">&nbsp;</h1>
      </div>
      <StoreSetupPanelFallback />
    </div>
  );
}
