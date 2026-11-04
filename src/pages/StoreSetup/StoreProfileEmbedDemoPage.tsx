import { TextField } from "@mui/material";
import type { StoreEmbedOrigin } from "../../api/storeEmbedApi";
import MerchantEmbedsPanel from "./MerchantEmbedsPanel";
import type { StoreProfile } from "../../api/storeProfileApi";
import "./StoreSetup.scss";
import "./StoreOnboarding.scss";
import "./StoreProfileEmbedDemoPage.scss";

const mockStore: Pick<StoreProfile, "tenantSlug" | "isPublic" | "status"> = {
  tenantSlug: "sample-store",
  isPublic: true,
  status: "APPROVED",
};

const mockOrigins: StoreEmbedOrigin[] = [
  {
    id: "mock-verified",
    origin: "https://shop.example.com",
    hostname: "shop.example.com",
    challenge: "verified-example-token",
    expiresAt: "2026-11-05T00:00:00.000Z",
    verifiedAt: "2026-11-04T08:00:00.000Z",
  },
  {
    id: "mock-pending",
    origin: "https://store.example.org",
    hostname: "store.example.org",
    challenge: "sample-dns-token",
    expiresAt: "2026-11-05T00:00:00.000Z",
    verifiedAt: null,
  },
];

export default function StoreProfileEmbedDemoPage() {
  return (
    <div className="storeSetup storeProfileEmbedDemo">
      <header className="storeSetupHeader">
        <div>
          <h1>Store Setup</h1>
          <span className="storeSetupTenant">@sample-store</span>
        </div>
      </header>
      <nav className="storeSetupTabs" aria-label="Store setup sections">
        <a href="#products">Products</a>
        <a href="#orders">Orders</a>
        <a href="#categories">Categories</a>
        <a className="active" href="#profile">
          Profile
        </a>
      </nav>
      <div className="storeSetupWorkspace">
        <main className="storeSetupContent">
          <section className="storeSetupPanel storeProfileEditor">
            <h2 className="storeProfileTitle">store profile</h2>
            <p>This is how your store appears to buyers.</p>
            <div className="storeProfileTabs" role="tablist">
              <button type="button" className="isActive" role="tab">
                Store details
              </button>
              <button type="button" role="tab">
                Areas
              </button>
            </div>
            <section className="storeProfileCard">
              <div className="storeProfileCardHeading">
                <h3>Store information</h3>
                <p>Update your public name and a short description.</p>
              </div>
              <div className="storeProfileMockFields">
                <TextField
                  label="Store name"
                  value="Sample Goods"
                  fullWidth
                  InputProps={{ readOnly: true }}
                />
                <TextField
                  label="Description"
                  value="Thoughtful everyday objects, made to last."
                  fullWidth
                  multiline
                  minRows={2}
                  InputProps={{ readOnly: true }}
                />
              </div>
            </section>
          </section>
          <MerchantEmbedsPanel store={mockStore} demoOrigins={mockOrigins} />
        </main>
      </div>
    </div>
  );
}
