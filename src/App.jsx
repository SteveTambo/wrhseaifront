import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { routes } from "./routesConfig";
import ErrorBoundary from "./components/ErrorBoundary";
import ToastHost from "./components/Toast/ToastHost";
import "./app.scss";

const router = createBrowserRouter(routes);

function App() {
  return (
    <div>
      <ErrorBoundary>
        <RouterProvider router={router} />
        <ToastHost />
      </ErrorBoundary>
    </div>
  );
}

export default App;
