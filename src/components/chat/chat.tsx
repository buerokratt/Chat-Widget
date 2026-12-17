import { motion } from "framer-motion";
import { memo, MutableRefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import useFocusTrap from "../../hooks/useFocusTrap";
import useMobileAppKeyboard from "../../hooks/use-mobile-app-keyboard";
import { useTranslation } from "react-i18next";
import { Resizable, ResizeCallback } from "re-resizable";
import useChatSelector from "../../hooks/use-chat-selector";
import {
  AUTHOR_ROLES,
  CHAT_EVENTS,
  CHAT_MIN_WINDOW_HEIGHT,
  CHAT_MIN_WINDOW_WIDTH,
  CHAT_MODES,
  FEEDBACK_CONFIRMATION_TIMEOUT,
  IDLE_CHAT_CHOICES_INTERVAL,
} from "../../constants";
import ChatContent from "../chat-content/chat-content";
import ChatHeader from "../chat-header/chat-header";
import ChatKeyPad from "../chat-keypad/chat-keypad";
import ConfirmationModal from "../confirmation-modal/confirmation-modal";
import { useAppDispatch, useAppSelector } from "../../store";
import {
  closeFullScreen,
  endChat,
  getGreeting,
  resetChatState,
  sendNewMessage,
  setChatDimensions,
  setIdleChat,
  setIsChatOpen,
  setIsFeedbackConfirmationShown,
} from "../../slices/chat-slice";
import { showConfirmationModal } from "../../slices/widget-slice";
import WarningNotification from "../warning-notification/warning-notification";
import ChatFeedback from "../chat-feedback/chat-feedback";
import ChatFeedbackConfirmation from "../chat-feedback/chat-feedback-confirmation";
import EndUserContacts from "../end-user-contacts/end-user-contacts";
import WidgetDetails from "../chat-header/widget-details";
import useAuthenticationSelector from "../../hooks/use-authentication-selector";
import OnlineStatusNotification from "../online-status-notification/online-status-notification";
import IdleChatNotification from "../idle-chat-notification/idle-chat-notification";
import getIdleTime from "../../utils/getIdleTime";
import { Message } from "../../model/message-model";
import UnavailableEndUserContacts from "../unavailable-end-user-contacts/unavailable-end-user-contacts";
import useReloadChatEndEffect from "../../hooks/use-reload-chat-end-effect";
import useWindowDimensions from "../../hooks/useWindowDimensions";
import ResponseErrorNotification from "../response-error-notification/response-error-notification";
import useTabActive from "../../hooks/useTabActive";
import AskForwardToCsa from "../ask-forward-to-csa-modal/ask-forward-to-csa-modal";
import { ChatStyles } from "./ChatStyled";
import ResizeHandleIcon from "../../static/icons/resize-handle.svg";
import useWidgetSelector from "../../hooks/use-widget-selector";
import PostChatMessage from "../post-chat-message/post-chat-message";
import { format } from "date-fns";
import EmergencyNotice from "../emergency-notice/emergency-notice";
import { isMobileApp } from "../../utils/browser-utils";
import { useAvoidFixedOverlap } from "../../hooks/use-avoid-fixed-overlap";

const RESIZABLE_HANDLES = {
  topLeft: true,
  top: true,
  topRight: false,
  right: false,
  bottomRight: false,
  bottom: false,
  bottomLeft: false,
  left: true,
};

const CHAT_WINDOW_VERTICAL_SPACING = 50;

const getChatMinCandidateTop = () => window.innerHeight / 2;

const RESIZE_HANDLE_COMPONENTS = {
  topLeft: (
    <div className="chat-resize-handle chat-resize-handle-top-left">
      <img src={ResizeHandleIcon} alt="Resize chat window" />
    </div>
  ),
};

interface ChatProps {
  triggerRef?: MutableRefObject<HTMLButtonElement | null>;
}

const Chat = ({ triggerRef }: ChatProps): JSX.Element => {
  const dispatch = useAppDispatch();
  const [showWidgetDetails, setShowWidgetDetails] = useState(false);
  const [showFeedbackResult, setShowFeedbackResult] = useState(false);
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthenticationSelector();
  const mobileApp = isMobileApp();
  const { isFullScreen } = useChatSelector();
  const chatWrapperRef = useRef<HTMLDivElement>(null);
  const { height, width } = useWindowDimensions();
  const { widgetConfig } = useWidgetSelector();
  const {
    isChatEnded,
    chatId,
    messageQueue,
    idleChat,
    showContactForm,
    showUnavailableContactForm,
    showAskToForwardToCsaForm,
    feedback,
    messages,
    chatDimensions,
    chatMode,
    showResponseError,
    emergencyNotice,
    hasFetchedGreeting,
  } = useChatSelector();
  const [ idleTimerSelection, setIdleTimerSelection ] = useState<number>(IDLE_CHAT_CHOICES_INTERVAL)
  const [ displayEndMessage, setDisplayEndMessage ] = useState<boolean>(false)

  const showEmergencyNotice = useMemo(() => {
    if (!emergencyNotice?.isVisible) return false;
    const toDate = (d: Date) => new Date(format(d, "yyyy-MM-dd"));
    const now = toDate(new Date());
    return toDate(new Date(emergencyNotice.start)) <= now && toDate(new Date(emergencyNotice.end)) >= now;
  }, [emergencyNotice]);

  const isTabActive = useTabActive();

  const [isFocused, setIsFocused] = useState(true);

  const { burokrattOnlineStatus, showConfirmationModal: isConfirmationModalVisible } = useAppSelector(
    (state) => state.widget
  );

  const handleEscape = useCallback(() => {
    if (chatId && !isChatEnded) {
      dispatch(showConfirmationModal());
    } else if (isChatEnded) {
      dispatch(resetChatState({ event: null }));
    } else {
      dispatch(setIsChatOpen(false));
    }
  }, [chatId, isChatEnded, dispatch]);

  const chatRef = useRef<HTMLDivElement>(null);
  useFocusTrap(chatRef, { focusFirstOnMount: true, onEscape: handleEscape, returnFocusOnUnmount: false });

  useEffect(() => {
    return () => { triggerRef?.current?.focus(); };
  }, []);
  const dialogAnnouncementRef = useRef<HTMLDivElement>(null);
  const isMobileLayout = width < 480 || height < 480;
  const overlapOffset = useAvoidFixedOverlap(chatWrapperRef, !isFullScreen && !isMobileLayout && !mobileApp, {
    getMinCandidateTop: getChatMinCandidateTop,
  });
  const maxChatHeight = Math.max(CHAT_MIN_WINDOW_HEIGHT, height - CHAT_WINDOW_VERTICAL_SPACING - overlapOffset);
  const chatSize = isFullScreen
    ? { width, height }
    : { width: chatDimensions.width, height: Math.min(chatDimensions.height, maxChatHeight) };
  useEffect(() => {
    const vv = window.visualViewport;
    const currentRef = chatRef.current;
    if (!vv || !isMobileLayout) return;

    function setChatViewport() {
      if (!currentRef || !vv) return;
      currentRef.style.position = "fixed";
      currentRef.style.height = `${vv.height}px`;
      currentRef.style.width = `${vv.width}px`;
      currentRef.style.top = `${vv.offsetTop}px`;
      currentRef.style.left = `${vv.offsetLeft}px`;
      currentRef.style.bottom = "auto";
      currentRef.style.right = "auto";
    }

    setChatViewport();
    vv.addEventListener("resize", setChatViewport);
    vv.addEventListener("scroll", setChatViewport);

    return () => {
      vv.removeEventListener("resize", setChatViewport);
      vv.removeEventListener("scroll", setChatViewport);
      if (currentRef) {
        currentRef.style.position = "";
        currentRef.style.height = "";
        currentRef.style.width = "";
        currentRef.style.top = "";
        currentRef.style.left = "";
        currentRef.style.bottom = "";
        currentRef.style.right = "";
      }
    };
  }, [isMobileLayout]);
  useMobileAppKeyboard(chatRef, isMobileLayout);

  const isDialogShown =
    showWidgetDetails ||
    showContactForm ||
    showUnavailableContactForm ||
    showAskToForwardToCsaForm ||
    isConfirmationModalVisible ||
    displayEndMessage ||
    (idleChat.isIdle && widgetConfig.showIdleWarningMessage);
  useEffect(() => {
    const active = document.activeElement;
    if (mobileApp && isDialogShown && (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement)) {
      active.blur();
    }
  }, [mobileApp, isDialogShown]);

  useEffect(() => {
    if(!widgetConfig.showIdleWarningMessage) {
      setIdleTimerSelection(0);
    } else {
      setIdleTimerSelection(IDLE_CHAT_CHOICES_INTERVAL)
    }
  }, [widgetConfig]);

  useEffect(() => {
    if (
      feedback.isFeedbackMessageGiven &&
      !feedback.isFeedbackConfirmationShown
    ) {
      setShowFeedbackResult(true);
      const timeoutId = setTimeout(() => {
        dispatch(setIsFeedbackConfirmationShown(true));
        setShowFeedbackResult(false);
      }, FEEDBACK_CONFIRMATION_TIMEOUT);

      return () => clearTimeout(timeoutId);
    }
  }, [
    dispatch,
    feedback.isFeedbackConfirmationShown,
    feedback.isFeedbackMessageGiven,
  ]);

  useEffect(() => {
    if (
      !chatId &&
      !hasFetchedGreeting &&
      !feedback.isFeedbackConfirmationShown &&
      (!messages.length ||
        !messages.map((m) => m.event).includes(CHAT_EVENTS.GREETING))
    ) {
      dispatch(getGreeting());
    }
  }, [dispatch, chatId, hasFetchedGreeting, feedback.isFeedbackConfirmationShown, messages]);

  const handleResizeStart = () => {
    if (isFullScreen) {
      dispatch(closeFullScreen());
    }
  }

  const handleChatResize: ResizeCallback = (
    event,
    direction,
    elementRef,
    delta
  ) => {
    const newDimensions = {
      width: chatDimensions.width + delta.width,
      height: chatDimensions.height + delta.height,
    };
    dispatch(setChatDimensions(newDimensions));
  };

  const checkIdleWarning = useCallback(() => {
    if (isChatEnded || messages.length === 0) {
      return;
    }

    let lastActive;

    if (idleChat.lastActive === "") {
      lastActive = messages[messages.length - 1].authorTimestamp;
    } else {
      lastActive = idleChat.lastActive;
    }

    const differenceInSeconds = getIdleTime(lastActive);
    if (differenceInSeconds >= (widgetConfig.chatActiveDuration * 60)) {
      dispatch(setIdleChat({ isIdle: true }));
    }
  }, [
    isChatEnded,
    messages,
    idleChat.lastActive,
    widgetConfig.chatActiveDuration,
    dispatch
  ]);

  useLayoutEffect(() => {
    if (!isChatEnded) {
      if (messages.length > 0) {
        checkIdleWarning();
        
        const interval = setInterval(() => {
          checkIdleWarning();
        }, 1000);
        
        return () => {
          clearInterval(interval);
        };
      }
    } else if (feedback.isFeedbackConfirmationShown) {
      dispatch(resetChatState({ event: null }));
    }
  }, [
    idleChat.isIdle,
    messages,
    isConfirmationModalVisible,
    isChatEnded,
    feedback.isFeedbackConfirmationShown,
    checkIdleWarning,
  ]);

  const checkInactivityTermination = useCallback(() => {
    if (isChatEnded || displayEndMessage || messages.length === 0) {
      return;
    }

    let lastActive;

    if (idleChat.lastActive === "") {
      lastActive = messages[messages.length - 1].authorTimestamp;
    } else {
      lastActive = idleChat.lastActive;
    }
    
    const differenceInSeconds = getIdleTime(lastActive);
    const terminationThreshold = (widgetConfig.chatActiveDuration * 60) + idleTimerSelection;
    
    if (differenceInSeconds >= terminationThreshold) {
      if(widgetConfig.showAutoCloseText) {
        setDisplayEndMessage(true);
      }
      dispatch(setIdleChat({ isIdle: false }));
      dispatch(
        endChat({
          event: CHAT_EVENTS.CLIENT_LEFT_FOR_UNKNOWN_REASONS,
          isUpperCase: true,
          keepChatOpen: widgetConfig.showAutoCloseText ?? false
        })
      );
    }
  }, [
    isChatEnded,
    displayEndMessage,
    messages,
    idleChat.lastActive,
    widgetConfig.chatActiveDuration,
    widgetConfig.showAutoCloseText,
    idleTimerSelection,
    dispatch
  ]);

  useLayoutEffect(() => {
    if (!isChatEnded && !displayEndMessage && messages.length > 0) {
      checkInactivityTermination();
      
      const interval = setInterval(() => {
        checkInactivityTermination();
      }, 1000);
      
      return () => {
        clearInterval(interval);
      };
    }
  }, [
    isChatEnded,
    displayEndMessage,
    messages,
    checkInactivityTermination
  ]);

  useEffect(() => {
    if (isTabActive && !isChatEnded && !displayEndMessage && messages.length > 0) {
      checkInactivityTermination();
    }
  }, [isTabActive, isChatEnded, displayEndMessage, messages, checkInactivityTermination]);

  useEffect(() => {
    if (isTabActive && !isChatEnded && messages.length > 0) {
      checkIdleWarning();
    }
  }, [isTabActive, isChatEnded, messages, checkIdleWarning]);

  useReloadChatEndEffect();

  useEffect(() => {
    const ref = dialogAnnouncementRef.current;
    if (!ref) return;
    ref.textContent = '';
    const timeoutId = setTimeout(() => {
      if (dialogAnnouncementRef.current) {
        dialogAnnouncementRef.current.textContent = t('widget.dialog.label');
      }
    }, 100);
    return () => clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (
      isTabActive &&
      isFocused &&
      !isChatEnded &&
      messages.length > 0 &&
      !messages[messages.length - 1].event &&
      messages[messages.length - 1].authorRole === AUTHOR_ROLES.BACKOFFICE_USER
    ) {
      const message: Message = {
        chatId,
        authorRole: AUTHOR_ROLES.END_USER,
        authorTimestamp: new Date().toISOString(),
        event: CHAT_EVENTS.MESSAGE_READ,
      };
      dispatch(sendNewMessage(message));
    }
  }, [isTabActive, isFocused, messages]);

  window.onfocus = function () {
    setIsFocused(true);
  };
  window.onblur = function () {
    setIsFocused(false);
  };

  return (
    <ChatStyles as="aside" aria-label={t("chat.landmark.label")} isFullScreen={isFullScreen} className={mobileApp ? "mobile-app" : ""} style={{ transition: "none !important" }}>
      <div
        ref={dialogAnnouncementRef}
        aria-live="assertive"
        aria-atomic="true"
        style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
      />
      <div
        className="chatWrapper"
        ref={chatWrapperRef}
        style={overlapOffset > 0 ? { transform: `translateY(-${overlapOffset}px)` } : undefined}
      >
        <Resizable
          size={chatSize}
          minWidth={CHAT_MIN_WINDOW_WIDTH}
          minHeight={CHAT_MIN_WINDOW_HEIGHT}
          maxHeight={isFullScreen ? window.innerHeight : maxChatHeight}
          maxWidth={isFullScreen ? window.innerWidth : width - 50}
          enable={isFullScreen || mobileApp ? {} : RESIZABLE_HANDLES}
          handleComponent={RESIZE_HANDLE_COMPONENTS}
          onResizeStart={handleResizeStart}
          onResizeStop={handleChatResize}
        >
          <motion.div
            className={`chat ${isAuthenticated ? "authenticated" : ""}`}
            animate={{ y: 0 }}
            style={{ y: 400 }}
            ref={chatRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('widget.dialog.label')}
          >
            <ChatHeader
              isDetailSelected={showWidgetDetails}
              detailHandler={() => setShowWidgetDetails(!showWidgetDetails)}
            />
            {widgetConfig.showSubTitle === true && !!widgetConfig.subTitle?.trim() && <div className="sub-title">{widgetConfig.subTitle}</div>}
            {showEmergencyNotice && emergencyNotice && (
              <EmergencyNotice text={emergencyNotice.text} />
            )}
            {messageQueue.length >= 5 && <WarningNotification warningMessage={t("chat.error-message")} />}
            {burokrattOnlineStatus !== true && <OnlineStatusNotification />}
            {showWidgetDetails && <WidgetDetails />}
            {!showWidgetDetails && showContactForm && <EndUserContacts />}
            {!showWidgetDetails && showUnavailableContactForm && <UnavailableEndUserContacts />}
            {!showWidgetDetails && !showContactForm && !showUnavailableContactForm && showAskToForwardToCsaForm && (
              <AskForwardToCsa />
            )}
            {!showWidgetDetails && !showContactForm && !showUnavailableContactForm && !showAskToForwardToCsaForm && (
              <ChatContent />
            )}
            {idleChat.isIdle && !displayEndMessage && widgetConfig.showIdleWarningMessage && (
              <IdleChatNotification customMessage={widgetConfig.idleMessage} />
            )}
            {displayEndMessage && <PostChatMessage customMessage={widgetConfig.autoCloseText} />}
            {showResponseError && !isChatEnded && <ResponseErrorNotification />}
            {showFeedbackResult ? (
              <ChatFeedbackConfirmation />
            ) : (
              <>
                {!showWidgetDetails &&
                  !showContactForm &&
                  !showUnavailableContactForm &&
                  !feedback.isFeedbackConfirmationShown &&
                  isChatEnded &&
                  chatId && <ChatFeedback />}
                {!showWidgetDetails &&
                  !showContactForm &&
                  !showUnavailableContactForm &&
                  !feedback.isFeedbackConfirmationShown &&
                  !showAskToForwardToCsaForm &&
                  chatMode === CHAT_MODES.FREE && <ChatKeyPad />}
                <ConfirmationModal />
              </>
            )}
          </motion.div>
        </Resizable>
      </div>
    </ChatStyles>
  );
};

export default memo(Chat);
