import { useEffect } from "react";
import { BrowserRouter as Router } from "react-router-dom";
import GlobalShortcuts from "./components/GlobalShortcuts";
import Layout from "./app/Layout";
import AppRoutes from "./app/routes";
import { startRouteWarmup } from "./app/routeWarmup";

function App() {
  useEffect(() => startRouteWarmup(), []);
  return (
    <Router>
      <GlobalShortcuts />
      <Layout>
        <AppRoutes />
      </Layout>
    </Router>
  );
}

export default App;
