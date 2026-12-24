import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../../stores/authStore";
import { HomePage } from "../../home";

interface AuthGuardProps {
  children?: React.ReactNode;
}

/**
 * AuthGuard - Protects routes from unauthenticated access by checking the Zustand store.
 * Visitors who are not signed in get the public home page at "/" and the login page elsewhere.
 */
export default function AuthGuard({ children }: AuthGuardProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { pathname } = useLocation();

  if (!isAuthenticated) {
    if (pathname === "/") return <HomePage />;
    return <Navigate to="/login" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export function GuestGuard({ children }: AuthGuardProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (isAuthenticated) {
    // Route through "/" so MenuRouteGuard + LastVisitedRouteRedirect pick an authorized page.
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
