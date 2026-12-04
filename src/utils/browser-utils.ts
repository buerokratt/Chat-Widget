import {CHAT_SESSIONS, LOCAL_STORAGE_TARA_LOGIN_REDIRECT} from "../constants";
import { namespacedKey } from "./widget-instance-utils";

export const isLastSession = (): boolean => {
  const currentState = JSON.parse(
    localStorage.getItem(namespacedKey(CHAT_SESSIONS.SESSION_STATE_KEY)) as string
  ) || { ids: [], count: 0 };
  return currentState.count <= 1;
};

export const isWentToTim = () : boolean => {
  return localStorage.getItem(namespacedKey(LOCAL_STORAGE_TARA_LOGIN_REDIRECT)) === 'true'
}

export const wasPageReloaded = () => {
  return window.performance
    .getEntriesByType("navigation")
    .map((nav) => (nav as PerformanceNavigationTiming).type)
    .includes("reload");
};

export const wasPageReloadedNavigate = () => {
  return window.performance.getEntriesByType("navigation").some((nav) => {
    const type = (nav as PerformanceNavigationTiming).type;
    return type === "reload" || type === "navigate";
  });
};

export const isChatAboutToBeTerminated = () => {
  const terminationTime = sessionStorage.getItem(namespacedKey("terminationTime"));

  if (!terminationTime) return false;
  const terminationTimeout = window._env_.TERMINATION_TIMEOUT;
  const preTerminationTime = (terminationTimeout - 1) * 1000;

  return preTerminationTime > Date.now() - parseInt(terminationTime);
};

export const isMobileWidth = () => {
  return window.innerWidth < 480;
};

export const isIphone = () => {
  return /iPhone|iPad|iPod/.test(window.navigator.userAgent) && isMobileWidth();
};

export const isMobile = () => {
  return (
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile/i.test(window.navigator.userAgent) &&
    isMobileWidth()
  );
};

export const isMobileApp = (): boolean => {
  return /BurokrattApp/i.test(window.navigator.userAgent);
};

declare global {
  interface Window {
    BurokrattApp?: {
      postMessage: (message: string) => void;
    };
    BurokrattWidget?: {
      setKeyboardInset?: (px: number) => void;
    };
  }
}

export type MobileAppAction = "minimize" | "close";

export const notifyMobileApp = (action: MobileAppAction): void => {
  window.BurokrattApp?.postMessage(JSON.stringify({ action }));
};

export type MobileAppTheme = "light" | "dark";

export const getMobileAppTheme = (): MobileAppTheme | null => {
  if (!isMobileApp()) return null;
  const theme = new URLSearchParams(window.location.search).get("theme");
  return theme === "light" || theme === "dark" ? theme : null;
};
