import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { BrowserRouter as Router } from "react-router-dom";
import GlobalShortcuts from "./components/GlobalShortcuts";
import Layout from "./app/Layout";
import AppRoutes from "./app/routes";
import { startRouteWarmup } from "./app/routeWarmup";

function App() {
  useEffect(() => startRouteWarmup(), []);
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <GlobalShortcuts />
        <Layout>
          <AppRoutes />
        </Layout>
      </Router>
    </MotionConfig>
  );
}

export default App;
