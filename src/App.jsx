import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { routes } from "./routesConfig";
import ErrorBoundary from "./components/ErrorBoundary";
import { AccountQueryProvider } from "./lib/accountQueryScope";
import "./app.scss";
// The home page is prerendered, so its markup is in the HTML before any JS
// runs. Its stylesheets must load with the entry CSS (render-blocking). In its
// lazy route chunk they arrive after the first paint, which shows the page
// unstyled for a moment.
import "./pages/Home/Home.scss";
import "./components/Card/Card.scss";
import "./components/Slider/Slider.scss";
import "./components/AreaTiles/AreaTiles.scss";
import "./components/FeaturedProducts/FeaturedProducts.scss";
import "./components/Contact/Contact.scss";

const router = createBrowserRouter(routes);

function App() {
  return (
    <div>
      <ErrorBoundary>
        <AccountQueryProvider>
          <RouterProvider router={router} />
        </AccountQueryProvider>
      </ErrorBoundary>
    </div>
  );
}

export default App;
