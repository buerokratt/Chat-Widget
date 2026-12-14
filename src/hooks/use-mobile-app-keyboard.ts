import { RefObject, useEffect } from "react";
import { useScroll } from "../contexts/ScrollContext";
import { isMobileApp } from "../utils/browser-utils";

const KEYBOARD_ANIMATION_DELAY = 300;
// The host app counts as resizing the WebView for the keyboard once the viewport shrinks by at least this much.
const HOST_RESIZE_THRESHOLD = 100;
const ESTIMATED_KEYBOARD_HEIGHT_RATIO = 0.55;

const isTextField = (element: EventTarget | null) =>
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement && !["checkbox", "radio", "file"].includes(element.type));

const useMobileAppKeyboard = (chatRef: RefObject<HTMLElement>, enabled: boolean): void => {
  const { scrollToBottom } = useScroll();

  useEffect(() => {
    const vv = window.visualViewport;
    const chat = chatRef.current;
    if (!vv || !chat || !enabled || !isMobileApp() || !/Android/i.test(navigator.userAgent)) return;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let hostInset: number | null = null;
    let fullWidth = vv.width;
    let fullHeight = vv.height;

    const setKeyboardOverlap = (value: number) => {
      const paddingBottom = value > 0 ? `${value}px` : "";
      if (chat.style.paddingBottom === paddingBottom) return;
      chat.style.boxSizing = paddingBottom ? "border-box" : "";
      chat.style.paddingBottom = paddingBottom;
      scrollToBottom();
    };

    const evaluate = () => {
      timeout = undefined;
      if (hostInset !== null) {
        setKeyboardOverlap(hostInset);
        return;
      }
      if (vv.width !== fullWidth) {
        fullWidth = vv.width;
        fullHeight = vv.height;
      }
      if (!isTextField(document.activeElement)) {
        fullHeight = Math.max(fullHeight, vv.height);
        setKeyboardOverlap(0);
        return;
      }
      const hostResizedForKeyboard = vv.height < fullHeight - HOST_RESIZE_THRESHOLD;
      setKeyboardOverlap(hostResizedForKeyboard ? 0 : Math.round(fullHeight * ESTIMATED_KEYBOARD_HEIGHT_RATIO));
    };

    const scheduleEvaluate = (delay: number) => {
      clearTimeout(timeout);
      timeout = setTimeout(evaluate, delay);
    };

    const handleTextFieldActivation = (event: Event) => {
      if (isTextField(event.target)) scheduleEvaluate(KEYBOARD_ANIMATION_DELAY);
    };
    const handleFocusOut = () => scheduleEvaluate(0);
    const handleViewportResize = () => scheduleEvaluate(KEYBOARD_ANIMATION_DELAY);

    const bridge = (window.BurokrattWidget ??= {});
    bridge.setKeyboardInset = (px: number) => {
      hostInset = Number.isFinite(px) ? Math.max(0, Math.round(px)) : null;
      clearTimeout(timeout);
      evaluate();
    };

    document.addEventListener("focusin", handleTextFieldActivation);
    document.addEventListener("click", handleTextFieldActivation);
    document.addEventListener("focusout", handleFocusOut);
    vv.addEventListener("resize", handleViewportResize);
    if (isTextField(document.activeElement)) scheduleEvaluate(KEYBOARD_ANIMATION_DELAY);

    return () => {
      clearTimeout(timeout);
      delete bridge.setKeyboardInset;
      document.removeEventListener("focusin", handleTextFieldActivation);
      document.removeEventListener("click", handleTextFieldActivation);
      document.removeEventListener("focusout", handleFocusOut);
      vv.removeEventListener("resize", handleViewportResize);
      chat.style.boxSizing = "";
      chat.style.paddingBottom = "";
    };
  }, [chatRef, enabled, scrollToBottom]);
};

export default useMobileAppKeyboard;
