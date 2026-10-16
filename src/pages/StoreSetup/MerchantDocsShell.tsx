import React from "react";
import MerchantSidebar from "../../components/MerchantSidebar/MerchantSidebar";

function MerchantDocsShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="storeSetup storeSetupDocsShell">
      <div className="storeSetupWorkspace">
        <MerchantSidebar />
        <div className="storeSetupContent">{children}</div>
      </div>
    </div>
  );
}

export default MerchantDocsShell;
