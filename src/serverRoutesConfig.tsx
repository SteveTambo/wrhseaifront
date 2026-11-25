import Area from "./pages/Area/Area";
import EmbedProductPage from "./pages/Embed/EmbedProductPage";
import EmbedStorePage from "./pages/Embed/EmbedStorePage";
import Contact from "./pages/Contact/Contact";
import Eula from "./pages/Legal/Eula";
import Home from "./pages/Home/Home";
import Privacy from "./pages/Legal/Privacy";
import Product from "./pages/Product/Product";
import Status from "./pages/Status/Status";
import Store from "./pages/Store/Store";
import Terms from "./pages/Legal/Terms";
import Verify from "./pages/Verify/Verify";
import ArcPayPage from "./pages/ArcPay/ArcPayPage";
import WhatIsAgenticAi from "./pages/WhatIsAgenticAi/WhatIsAgenticAi";
import WhatIsIvana from "./pages/WhatIsIvana/WhatIsIvana";
import WhatIsWrhse from "./pages/WhatIsWrhse/WhatIsWrhse";
import { createSharedChildren, ServerLayout } from "./routesConfig";
import RouteError from "./components/RouteError/RouteError";

const serverChildren = createSharedChildren({
  HomePage: Home,
  AreaPage: Area,
  StorePage: Store,
  ProductPage: Product,
  WhatIsWrhsePage: WhatIsWrhse,
  WhatIsIvanaPage: WhatIsIvana,
  WhatIsAgenticAiPage: WhatIsAgenticAi,
  StatusPage: Status,
  ContactPage: Contact,
  TermsPage: Terms,
  PrivacyPage: Privacy,
  EulaPage: Eula,
  VerifyPage: Verify,
  ArcPayPage,
  EmbedStorePage,
  EmbedProductPage,
});

export const serverRoutes = [
  {
    path: "/",
    element: <ServerLayout />,
    errorElement: <RouteError />,
    children: serverChildren,
  },
];
