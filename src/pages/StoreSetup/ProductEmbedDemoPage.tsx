import { ProductsTable } from "./ProductsListViews";
import type { ProductItem } from "./productListTypes";
import "./StoreSetup.scss";
import "./ProductsList.scss";

const mockProducts: ProductItem[] = [
  {
    id: "sample-ceramic-mug",
    title: "Hand-thrown ceramic mug",
    price: "28.00",
    quantity: 18,
    type: "normal",
  },
  {
    id: "sample-market-tote",
    title: "Everyday market tote",
    price: "34.50",
    quantity: 9,
    type: "featured",
    isPinned: true,
  },
];

export default function ProductEmbedDemoPage() {
  return (
    <div className="storeSetup">
      <header className="storeSetupHeader">
        <div>
          <h1>Store Setup</h1>
          <span className="storeSetupTenant">@sample-store</span>
        </div>
      </header>
      <nav className="storeSetupTabs" aria-label="Store setup sections">
        <a className="active" href="#products">
          Products
        </a>
        <a href="#orders">Orders</a>
        <a href="#categories">Categories</a>
        <a href="#profile">Profile</a>
      </nav>
      <main className="storeSetupWorkspace">
        <div className="storeSetupContent">
          <section className="storeSetupPanel storeSetupProducts">
            <div className="storeSetupPanelHeader">
              <h2>Products</h2>
            </div>
            <ProductsTable items={mockProducts} tab="owned" />
          </section>
        </div>
      </main>
    </div>
  );
}
