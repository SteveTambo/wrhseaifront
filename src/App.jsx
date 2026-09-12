import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { routes } from "./routesConfig";
import "./app.scss";

const router = createBrowserRouter(routes);

function App() {
  return (
    <div>
      <RouterProvider router={router} />
    </div>
  );
}

export default App;
