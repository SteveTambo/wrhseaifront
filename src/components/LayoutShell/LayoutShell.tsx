import { Suspense, type MouseEvent, type RefObject } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Skeleton from "react-loading-skeleton";
import Footer from "../Footer/Footer";
import IdleMount from "../IdleMount/IdleMount";
import Navbar from "../Navbar/Navbar";
import StoreMap from "../StoreMap/StoreMap";
import Toast from "../Toast/Toast";
import ServerWakingNotice from "../ServerWakingNotice/ServerWakingNotice";
import { lazyRoute } from "../../lib/lazyRoute";

const RouteSkeleton = () => (
  <div className="routeFallback routeSkeleton" role="status" aria-live="polite">
    <div className="routeSkeletonCard" aria-busy="true">
      <Skeleton width="180px" height={24} />
      <Skeleton width="220px" height={18} />
      <Skeleton height={50} />
      <Skeleton height={50} />
      <div className="routeSkeletonActions">
        <Skeleton width="128px" height={42} />
        <Skeleton width="176px" height={42} />
      </div>
    </div>
  </div>
);

const NewsletterDialog = lazyRoute(
  () => import("../NewsletterDialog/NewsletterDialog"),
);
const AssistantWidget = lazyRoute(
  () => import("../AssistantWidget/AssistantWidget"),
);

const skipToContent = (event: MouseEvent<HTMLAnchorElement>) => {
  const main = document.getElementById("main-content");
  if (!main) return;
  event.preventDefault();
  main.focus();
  main.scrollIntoView();
};

export default function LayoutShell({
  routeViewRef,
}: {
  routeViewRef?: RefObject<HTMLElement>;
}) {
  const pathname = useLocation().pathname;
  const isEmbed = pathname.startsWith("/embed/");
  const isCustomerWorkspace =
    pathname.startsWith("/account/customer") ||
    pathname.startsWith("/customer-workspace-preview");
  return (
    <div className={isEmbed ? "app embedApp" : "app"}>
      {!isEmbed && (
        <>
          <a className="skipLink" href="#main-content" onClick={skipToContent}>
            Skip to main content
          </a>
          <Navbar />
        </>
      )}
      <Suspense fallback={<RouteSkeleton />}>
        <main
          className="routeView"
          id="main-content"
          tabIndex={-1}
          ref={routeViewRef}
        >
          <Outlet />
        </main>
        {!isEmbed && <Footer />}
      </Suspense>
      {!isEmbed && (
        <>
          <IdleMount>
            <NewsletterDialog />
            {!isCustomerWorkspace && <AssistantWidget />}
          </IdleMount>
          {!isCustomerWorkspace && <StoreMap />}
          <Toast />
          <ServerWakingNotice />
        </>
      )}
    </div>
  );
}
