import { lazy, Suspense, useEffect } from "react";
import { createBrowserRouter, Outlet, useLocation } from "react-router";
import CookieBanner from "@/components/CookieBanner";
import { AuroraLoader } from "@/components/ui";
import { GuestOnly, RequireAuth } from "@/context/AuthContext";
import { trackPageView } from "@/lib/analytics";
import Landing from "@/pages/Landing";

const AppLayout = lazy(() => import("@/layouts/AppLayout"));
const Auth = lazy(() => import("@/pages/Auth"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const NewFusion = lazy(() => import("@/pages/NewFusion"));
const Results = lazy(() => import("@/pages/Results"));
const History = lazy(() => import("@/pages/History"));
const Reports = lazy(() => import("@/pages/Reports"));
const Profile = lazy(() => import("@/pages/Profile"));
const Settings = lazy(() => import("@/pages/Settings"));
const Assistant = lazy(() => import("@/pages/Assistant"));
const Privacy = lazy(() => import("@/pages/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("@/pages/Legal").then((m) => ({ default: m.Terms })));
const NotFound = lazy(() => import("@/pages/NotFound"));

function PageFallback() {
  return (
    <div style={{ display: "grid", placeItems: "center", minHeight: "65vh" }}>
      <AuroraLoader />
    </div>
  );
}

function RootLayout() {
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
      <CookieBanner />
    </>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <Landing /> },
      { path: "/login", element: <GuestOnly><Auth /></GuestOnly> },
      { path: "/signup", element: <GuestOnly><Auth signup /></GuestOnly> },
      {
        path: "/app",
        element: <RequireAuth><AppLayout /></RequireAuth>,
        children: [
          { index: true, element: <Dashboard /> },
          { path: "new-fusion", element: <NewFusion /> },
          { path: "results", element: <Results /> },
          { path: "results/:id", element: <Results /> },
          { path: "history", element: <History /> },
          { path: "reports", element: <Reports /> },
          { path: "profile", element: <Profile /> },
          { path: "settings", element: <Settings /> },
          { path: "bot", element: <Assistant /> },
        ],
      },
      { path: "/privacy", element: <Privacy /> },
      { path: "/terms", element: <Terms /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
