import { useEffect } from "react";
import {
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { CircularProgress } from "@mui/material";
import { ErrorNotice } from "../components/ui";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import FormatListBulletedOutlined from "@mui/icons-material/FormatListBulletedOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ApartmentOutlined from "@mui/icons-material/ApartmentOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import { FieldAuthProvider, useFieldAuth } from "./auth";
import { FieldLogin, FieldSignup } from "./pages/Auth";
import { Home } from "./pages/Home";
import { VisitForm } from "./pages/VisitForm";
import { VisitDetail, Visits } from "./pages/Visits";
import { PlaceDetail, Places } from "./pages/Places";
import { PerformanceScreen } from "./pages/Performance";
import { ExportScreen } from "./pages/Export";
import { AuditLog, More, People, TeamDetail, Teams } from "./pages/Manage";
import "./field.css";

const NAV = [
  { to: "/field", label: "Home", icon: <HomeOutlined />, end: true },
  {
    to: "/field/visits",
    label: "Visits",
    icon: <FormatListBulletedOutlined />,
  },
  {
    to: "/field/log",
    label: "Log visit",
    icon: <AddOutlined />,
    primary: true,
  },
  { to: "/field/places", label: "Places", icon: <ApartmentOutlined /> },
  { to: "/field/more", label: "Team", icon: <InsightsOutlined /> },
];

function Shell() {
  const { me, loading, problem, reload, logout } = useFieldAuth();
  const location = useLocation();
  if (loading)
    return (
      <div className="fv-center">
        <CircularProgress aria-label="Loading" />
      </div>
    );
  if (!me && problem)
    return (
      <div className="fv-blocked">
        <ErrorNotice error={problem} retry={() => void reload()} />
        <button type="button" className="fv-link-button" onClick={logout}>
          Sign out instead
        </button>
      </div>
    );
  if (!me)
    return (
      <Navigate to="/field/login" replace state={{ from: location.pathname }} />
    );
  return (
    <div className="fv-app">
      <main className="fv-main">
        <Outlet />
      </main>
      <nav className="fv-nav" aria-label="Field navigation">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `fv-nav-item${item.primary ? " fv-nav-primary" : ""}${isActive ? " active" : ""}`
            }
          >
            <span className="fv-nav-icon" aria-hidden>
              {item.icon}
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function ManagerOnly() {
  const { me } = useFieldAuth();
  return me?.is_manager ? <Outlet /> : <Navigate to="/field" replace />;
}

/** Home-screen install settings, added only while the field app is open. */
const HEAD_TAGS: [string, Record<string, string>][] = [
  ["link", { rel: "manifest", href: "/field.webmanifest" }],
  ["link", { rel: "apple-touch-icon", href: "/apple-touch-icon.png" }],
  ["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
  ["meta", { name: "mobile-web-app-capable", content: "yes" }],
  ["meta", { name: "apple-mobile-web-app-title", content: "GH Field" }],
  [
    "meta",
    { name: "apple-mobile-web-app-status-bar-style", content: "default" },
  ],
];

function useInstallable() {
  useEffect(() => {
    const added = HEAD_TAGS.map(([tag, attributes]) => {
      const element = document.createElement(tag);
      Object.entries(attributes).forEach(([key, value]) =>
        element.setAttribute(key, value),
      );
      document.head.appendChild(element);
      return element;
    });
    const theme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    const previous = theme?.content;
    if (theme) theme.content = "#f3f5f7";
    return () => {
      added.forEach((element) => element.remove());
      if (theme && previous) theme.content = previous;
    };
  }, []);
}

export default function FieldApp() {
  useInstallable();
  return (
    <FieldAuthProvider>
      <Routes>
        <Route path="login" element={<FieldLogin />} />
        <Route path="signup" element={<FieldSignup />} />
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="log" element={<VisitForm />} />
          <Route path="visits" element={<Visits />} />
          <Route path="visits/:id" element={<VisitDetail />} />
          <Route path="visits/:id/edit" element={<VisitForm />} />
          <Route path="places" element={<Places />} />
          <Route path="places/:id" element={<PlaceDetail />} />
          <Route path="performance" element={<PerformanceScreen />} />
          <Route path="export" element={<ExportScreen />} />
          <Route path="more" element={<More />} />
          <Route element={<ManagerOnly />}>
            <Route path="people" element={<People />} />
            <Route path="teams" element={<Teams />} />
            <Route path="teams/:id" element={<TeamDetail />} />
            <Route path="audit" element={<AuditLog />} />
          </Route>
          <Route path="*" element={<Navigate to="/field" replace />} />
        </Route>
      </Routes>
    </FieldAuthProvider>
  );
}
