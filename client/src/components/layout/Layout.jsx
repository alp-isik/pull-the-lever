import { useEffect, useRef, useState } from "react";
import { Link, matchPath, Outlet, useLocation } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { getAdminSession } from "../../api.js";
import { ALERT_REGION_ID, STATUS_REGION_ID } from "../../browser/announce.js";
import { showPageTop } from "../../browser/pageStart.js";
import useIsAppRunning from "../../browser/useIsAppRunning.js";
import { headerButton } from "../../styles/classes.js";
import AppLogo from "../AppLogo.jsx";
import PageErrorBoundary from "./PageErrorBoundary.jsx";
import TramButton from "./TramButton.jsx";
import SoundControl from "./SoundControl.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

// On a small phone, or with a big browser font, there is no room for the name next to the buttons. The logo stays.
function getNameClass(hasAdminLink, hasTramButton) {
  if (hasAdminLink) {
    return "max-[25.5rem]:sr-only";
  }
  return hasTramButton ? "max-[21.5rem]:sr-only" : "max-[15rem]:sr-only";
}

const SCENE_PAGES = [pagePaths.home, pagePaths.play, pagePaths.friend];

// The router and the server also take an address with a slash at its end or in capitals.
const isPage = (path, pathname) => matchPath(path, pathname) !== null;

// Firefox can count the wheel in rows of text.
const ROW_PX = 16;

export default function Layout() {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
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

  // Only <main> scrolls, so the wheel over the header scrolls it too. With Ctrl the wheel is the zoom.
  function scrollMain({ deltaY, deltaMode, ctrlKey }) {
    if (!ctrlKey) {
      mainRef.current.scrollTop +=
        deltaMode === WheelEvent.DOM_DELTA_LINE ? deltaY * ROW_PX : deltaY;
    }
  }

  // Players never see the link. The admin page itself needs no link to it.
  const showAdminLink = isAdmin && !isPage(pagePaths.admin, pathname);
  const hasScene = SCENE_PAGES.some((path) => isPage(path, pathname));

  return (
    // The page is exactly one screen high, and only <main> scrolls.
    // Then the Play page can share out the screen height and fit without scrolling.
    <div className="flex h-dvh flex-col">
      {/* The logo on the left. On the right the button of the trolley, the sound button and the day and night mode
          switch, with the Admin link next to them when the admin is logged in. The front page has the Play and
          Suggest buttons. */}
      <div onWheel={scrollMain} className="shrink-0">
        <header
          className={`mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-3 max-sm:gap-2 sm:py-4 short:py-2 ${showAdminLink ? "max-[21.5rem]:px-2" : ""}`}
        >
          <Link
            to={pagePaths.home}
            className="flex min-w-0 items-center gap-2 text-base font-extrabold tracking-tight whitespace-nowrap max-[24.375rem]:gap-1.5 max-[24.375rem]:text-[0.9375rem] sm:text-lg"
          >
            <AppLogo className="size-8 shrink-0" />
            <span className={`truncate ${getNameClass(showAdminLink, hasScene)}`}>
              Pull the Lever
            </span>
          </Link>
          {/* As high as its buttons, also before they are there. */}
          <div className="flex min-h-10 items-center gap-3 max-sm:gap-2">
            {showAdminLink && (
              <Link to={pagePaths.admin} className={headerButton}>
                Admin
              </Link>
            )}
            {isAppRunning && (
              <>
                {hasScene && <TramButton />}
                <SoundControl />
                <ThemeToggle />
              </>
            )}
          </div>
        </header>
      </div>

      {/* tabIndex -1: it can hold the focus while a page loads (pageStart.js). */}
      <main ref={mainRef} tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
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
