import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { getAdminSession } from "../../api.js";
import { ALERT_REGION_ID, STATUS_REGION_ID } from "../../browser/announce.js";
import { showPageTop } from "../../browser/pageStart.js";
import useIsAppRunning from "../../browser/useIsAppRunning.js";
import { headerButton } from "../../styles/classes.js";
import AppLogo from "../AppLogo.jsx";
import PageErrorBoundary from "./PageErrorBoundary.jsx";
import SoundControl from "./SoundControl.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

export default function Layout() {
  const { pathname } = useLocation();
  const [isAdmin, setIsAdmin] = useState(false);
  const shownPath = useRef(pathname);
  const isAppRunning = useIsAppRunning();

  // A link to another page starts that page at its top, with the focus on its heading. The first page
  // of a visit needs no help: the browser starts it at its top.
  useEffect(() => {
    if (pathname !== shownPath.current) {
      shownPath.current = pathname;
      showPageTop();
    }
  }, [pathname]);

  // Check the admin session on every page change, so the link shows after a login on the admin
  // page and goes away after a logout.
  useEffect(() => {
    // A slow answer from an earlier page must not overwrite the answer for this page.
    let isCurrentPage = true;
    getAdminSession()
      .then((session) => {
        if (isCurrentPage) {
          setIsAdmin(session.isAdmin);
        }
      })
      .catch(() => {
        // The link is only a shortcut. Without an answer, hide it.
        if (isCurrentPage) {
          setIsAdmin(false);
        }
      });
    return () => {
      isCurrentPage = false;
    };
  }, [pathname]);

  // Players never see the link. The admin page itself needs no link to it.
  const showAdminLink = isAdmin && pathname !== pagePaths.admin;

  return (
    // The page is exactly one screen high, and only <main> scrolls.
    // Then the Play page can share out the screen height and fit without scrolling.
    <div className="flex h-dvh flex-col">
      {/* The logo on the left, the sound button and the light and dark mode switch on the right,
          with the Admin link next to them when the admin is logged in. The front page has the Play
          and Suggest buttons. */}
      <header className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between gap-4 px-4 py-3 sm:py-4 short:py-2">
        <Link
          to={pagePaths.home}
          className="flex min-w-0 items-center gap-2 text-base font-extrabold tracking-tight whitespace-nowrap sm:text-lg"
        >
          <AppLogo className="size-8 shrink-0" />
          {/* On a phone, there is no room for the name next to the Admin link, or with a big browser
              font. */}
          <span
            className={`truncate ${showAdminLink ? "max-[25.5rem]:sr-only" : "max-[15rem]:sr-only"}`}
          >
            Pull the Lever
          </span>
        </Link>
        {/* As high as its buttons, also before they are there. */}
        <div className="flex min-h-10 items-center gap-3">
          {showAdminLink && (
            <Link to={pagePaths.admin} className={headerButton}>
              Admin
            </Link>
          )}
          {isAppRunning && (
            <>
              <SoundControl />
              <ThemeToggle />
            </>
          )}
        </div>
      </header>

      {/* tabIndex -1: it can hold the focus while a page loads (pageStart.js). */}
      <main tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
        <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-4 pb-6 short-wide:pb-2">
          {/* key: a new page gets a new boundary, so a broken one does not stay. */}
          <PageErrorBoundary key={pathname}>
            <Outlet />
          </PageErrorBoundary>
        </div>
      </main>

      {/* Screen readers read these out when their text changes (see announce.js).
          They stay on the page, so the reader knows them before a message comes. */}
      <div id={STATUS_REGION_ID} role="status" className="sr-only" />
      <div id={ALERT_REGION_ID} role="alert" className="sr-only" />
    </div>
  );
}
