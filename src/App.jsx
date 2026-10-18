import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { routes } from "./routesConfig";
import ErrorBoundary from "./components/ErrorBoundary";
import { AccountQueryProvider } from "./lib/accountQueryScope";
import "./app.scss";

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
