import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AuthAndUsageProvider } from "./planAccess";
import WhatsAppFloat from "./WhatsAppFloat";
import "./index.css";
import "./account.css";
import "./admin.css";
import "./responsive.css";
import "./site-polish.css";
import "./more-apps-tools.css";
import "./mobile-first.css";
import "./accessibility-fixes.css";
import "./home-tools.css";
import "./reference-ui.css";
import "./tool-pages-theme.css";
import "./premium-home.css";
/* Keep this last so the shared tool-workspace rules normalize every tool page. */
import "./unified-tool-polish.css";
import "./homepage-spatial-refresh.css";

const isAdminRoute = window.location.pathname === "/admin" || window.location.pathname === "/admin/";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><AuthAndUsageProvider><App />{!isAdminRoute && <WhatsAppFloat />}</AuthAndUsageProvider></React.StrictMode>
);
