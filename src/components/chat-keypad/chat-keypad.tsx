import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { useAppDispatch } from "../../store";
import {
  addMessage,
  clearMessageQueue,
  initChat,
  queueMessage,
  resetState,
  sendChatNpmRating,
  sendFeedbackMessage,
  sendMessagePreview,
  sendNewMessage,
  setFeedbackMessageGiven,
  setFeedbackWarning,
  setStopTypingStream,
  setTypingStream,
  stopStream,
} from "../../slices/chat-slice";
import Send from "../../static/icons/send.svg";
import StopStream from "../../static/icons/stop-stream.svg";
import SendCircle from "../../static/icons/send-circle.svg";
import StopStreamCircle from "../../static/icons/stop-stream-circle.svg";
import File from "../../static/icons/file.svg";
import useChatSelector from "../../hooks/use-chat-selector";
import KeypadErrorMessage from "./keypad-error-message";
import ChatKeypadCharCounter from "./chat-keypad-char-counter";
import {
  AUTHOR_ROLES,
  CHAT_STATUS,
  FEEDBACK_MESSAGE_MAX_CHAR_LIMIT,
  isHiddenFeatureEnabled,
  MESSAGE_FILE_SIZE_LIMIT,
  MESSAGE_MAX_CHAR_LIMIT,
  MESSAGE_QUE_MAX_LENGTH,
  StyledButtonType,
} from "../../constants";
import { Attachment, AttachmentTypes, Message } from "../../model/message-model";
import StyledButton from "../styled-components/styled-button";
import Close from "../../static/icons/close.svg";
import formatBytes from "../../utils/format-bytes";
import debounce from "../../utils/debounce";
import { ChatKeypadStyled } from "./ChatKeypadStyled";
import { Subject } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { isIphone, isMobileApp } from "../../utils/browser-utils";
import classNames from "classnames";
import useWidgetSelector from "../../hooks/use-widget-selector";
import sanitizeHtml from "sanitize-html";

// Hacky workaround for iOS bug
// Prevents unnecessary window scrolling when the on-screen keyboard is open
const preventWindowScrolling = (e: TouchEvent, direction: "up" | "down") => {
  const target = e.target as HTMLElement;

  const textarea = target.closest("textarea");
  if (textarea) {
    const canScrollUp = textarea.scrollTop > 0;
    const canScrollDown = textarea.scrollTop + textarea.clientHeight < textarea.scrollHeight;
    if ((direction === "down" && canScrollUp) || (direction === "up" && canScrollDown)) {
      return;
    }
  }

  const contentElement = document.getElementsByClassName("os-content")[0] as HTMLElement;
  const top = contentElement.getBoundingClientRect().top;

  if (
    // Allow scrolling if the target is inside ChatContent
    target.closest(".os-host-flexbox") &&
    // AND the hack to prevent glitchy iOS scrolling
    // 54 is the height of header
    ((direction === "up" && top > 0) || (direction === "down" && top < 54))
  ) {
    return;
  }

  e.preventDefault();
};

const ChatKeyPad = (): JSX.Element => {
  const [userInput, setUserInput] = useState<string>("");
  const [userInputFile, setUserInputFile] = useState<Attachment>();
  const [errorMessage, setErrorMessage] = useState("");
  const [isKeypadDisabled, setIsKeypadDisabled] = useState(false);
  const {
    feedback,
    chatId,
    loading,
    messageQueue,
    chatStatus,
    showResponseError,
    isTypingStream,
    isChatOpen,
    showLoadingMessage,
  } = useChatSelector();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [dynamicStyle, setdynamicStyle] = useState("");
  const touchStartYRef = useRef<number>(0);
  const { widgetConfig } = useWidgetSelector();
  const keypadDisableCheck = userInputFile ? true : isKeypadDisabled;
  const isFeedbackEnabled = !!widgetConfig.feedbackActive || !!widgetConfig.feedbackNoticeActive;
  const isFeedbackTextLocked = chatStatus === CHAT_STATUS.ENDED && !!chatId && !widgetConfig.feedbackNoticeActive;
  const isInputLocked = showLoadingMessage || keypadDisableCheck || isFeedbackTextLocked;

  const handleUploadClick = () => {
    hiddenFileInputRef.current?.click();
  };
  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) {
      return;
    }
    const base64 = await handleFileRead(e.target.files[0]);

    if (!base64) return;

    setUserInput(sanitizeHtml(e.target.files[0].name));
    setUserInputFile({
      chatId: chatId!,
      name: e.target.files[0].name,
      type: e.target.files[0].type as AttachmentTypes,
      size: e.target.files[0].size,
      base64: base64,
    });
  };

  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "1em";
      textarea.style.height = `${textarea.scrollHeight}px`;

      const newHeight = textarea.scrollHeight;

      setdynamicStyle(() => {
        if (newHeight >= 70 && newHeight <= 85) {
          return "threeLines";
        } else if (newHeight > 85) {
          return "fourLines";
        } else {
          return "";
        }
      });
    }
  };

  useEffect(() => {
    setIsKeypadDisabled(isTypingStream);
  }, [isTypingStream]);

  useEffect(() => {
    adjustHeight();
  }, []);

  useEffect(() => {
    if (isMobileApp()) return;
    if (isChatOpen && textareaRef.current && !isKeypadDisabled && !userInputFile && !isFeedbackTextLocked) {
      const timeoutId = setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [isChatOpen, isKeypadDisabled, userInputFile, isFeedbackTextLocked]);

  useEffect(() => {
    if (chatStatus === CHAT_STATUS.ENDED) {
      handleUploadClear();
    }
  }, [chatStatus]);

  useEffect(() => {
    if (isFeedbackTextLocked) {
      setUserInput("");
      textareaRef.current?.blur();
    }
  }, [isFeedbackTextLocked]);

  const handleTextFeedback = () => {
    const feedbackText = sanitizeHtml(userInput);
    const hasFeedbackText = widgetConfig.feedbackNoticeActive && !!feedbackText.trim();
    if (widgetConfig.feedbackActive && !feedback.isFeedbackRatingGiven && !hasFeedbackText) {
      dispatch(setFeedbackWarning(true));
      return;
    }
    if (!isFeedbackEnabled) {
      dispatch(setFeedbackMessageGiven(true));
      setIsKeypadDisabled(true);
      return;
    }
    dispatch(setFeedbackWarning(false));
    if (widgetConfig.feedbackActive && feedback.draftRating !== null) {
      dispatch(sendChatNpmRating({ NpmRating: feedback.draftRating }));
    }
    if (hasFeedbackText) dispatch(sendFeedbackMessage({ userInput: feedbackText }));
    dispatch(setFeedbackMessageGiven(true));
    setIsKeypadDisabled(true);
    if (!widgetConfig.feedbackActive) {
      dispatch(resetState());
    }
  };
  useEffect(() => {
    if (messageQueue.length >= MESSAGE_QUE_MAX_LENGTH) {
      setIsKeypadDisabled(true);
    }
  }, [messageQueue]);

  useEffect(() => {
    if (chatId && !loading && messageQueue.length > 0) {
      messageQueue.forEach((message) => {
        setTimeout(() => {
          dispatch(sendNewMessage({ ...message, chatId }));
        }, 250);
      });
      dispatch(clearMessageQueue());
      setIsKeypadDisabled(false);
    }
  }, [chatId, dispatch, loading, messageQueue]);

  const isInputValid = () => {
    if (!sanitizeHtml(userInput).trim()) return false;

    if (sanitizeHtml(userInput).length > MESSAGE_MAX_CHAR_LIMIT - 1) {
      setErrorMessage(t("keypad.long-message-warning", { limit: MESSAGE_MAX_CHAR_LIMIT }));
      return false;
    }
    return true;
  };

  useEffect(() => {
    if (userInput.length > MESSAGE_MAX_CHAR_LIMIT - 1) {
      setErrorMessage(t("keypad.long-message-warning", { limit: MESSAGE_MAX_CHAR_LIMIT }));
    } else {
      setErrorMessage("");
    }
  }, [userInput, t]);

  const handleSendStopButtonClick = () => {
    if (isTypingStream && chatId) {
      dispatch(setTypingStream(false));
      dispatch(setStopTypingStream(true));
      dispatch(stopStream(chatId));
    } else {
      addNewMessageToState();
    }
  };

  const addNewMessageToState = (): void => {
    if (!isInputValid()) return;
    const message: Message = {
      chatId: chatId ?? "",
      content: sanitizeHtml(userInput),
      file: userInputFile,
      authorTimestamp: new Date().toISOString(),
      authorRole: AUTHOR_ROLES.END_USER,
    };

    dispatch(addMessage(message));
    // dispatch(sendAttachment(userInputFile!)); // To be done: Send attachment
    handleUploadClear();

    if (!chatId && !loading) {
      dispatch(initChat(message));
    }
    if (loading) {
      dispatch(queueMessage(message));
    }
    if (chatId) {
      dispatch(sendNewMessage(message));
    }
  };

  const [previewSubject] = useState(() => new Subject<Message>());
  useEffect(() => {
    const subscription = previewSubject
      .pipe(
        distinctUntilChanged(),
        debounceTime(1000),
        switchMap((message: Message) => {
          return dispatch(sendMessagePreview(message));
        })
      )
      .subscribe((_) => {});

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (showResponseError && chatId) {
      const message: Message = {
        chatId,
        content: "",
        authorTimestamp: new Date().toISOString(),
      };
      dispatch(sendMessagePreview(message));
    }
  }, [showResponseError, chatId, dispatch]);

  const handleKeyUp = useCallback(
    debounce(() => {
      const message: Message = {
        chatId,
        content: sanitizeHtml(userInput),
        authorTimestamp: new Date().toISOString(),
      };

      if (chatId) {
        previewSubject.next(message);
      }
    }),
    [chatId, userInput]
  );

  const mobileApp = isMobileApp();
  const keypadClasses = classNames("keypad", {
    three_lines: dynamicStyle === "threeLines",
    four_lines: dynamicStyle === "fourLines",
    "mobile-app": mobileApp,
  });
  const paddingTopCheck = dynamicStyle === "fourLines" ? "30px" : "20px";

  // Create stable references to the event handlers
  // So that we can remove them later with window.removeEventListener
  const touchStartHandler = useCallback((e: TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
  }, []);

  const touchMoveHandler = useCallback((e: TouchEvent) => {
    const touchEndY = e.touches[0].clientY;
    preventWindowScrolling(e, touchEndY > touchStartYRef.current ? "down" : "up");
  }, []);

  const disableIosWindowScroll = useCallback(() => {
    if (isIphone()) {
      window.addEventListener("touchstart", touchStartHandler);
      // Passive is true by default in modern browsers
      // Passive listeners do not allow event.preventDefault()
      // So we need to set it to false to prevent the default behavior in preventWindowScrolling
      // https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#using_passive_listeners
      window.addEventListener("touchmove", touchMoveHandler, {
        passive: false,
      });
    }
  }, [touchStartHandler, touchMoveHandler]);

  const enableIosWindowScroll = useCallback(() => {
    if (isIphone()) {
      window.removeEventListener("touchstart", touchStartHandler);
      window.removeEventListener("touchmove", touchMoveHandler, false);
    }
  }, [touchStartHandler, touchMoveHandler]);

  return (
    <ChatKeypadStyled className={mobileApp ? "mobile-app" : ""}>
      <KeypadErrorMessage>{errorMessage}</KeypadErrorMessage>
      <div className={`${keypadClasses}`} style={{ paddingTop: mobileApp || errorMessage ? undefined : paddingTopCheck }}>
        <textarea
          ref={textareaRef}
          readOnly={isInputLocked}
          aria-disabled={isInputLocked}
          aria-label={t("keypad.input.label")}
          className="input"
          value={userInputFile ? userInputFile.name : userInput}
          placeholder={isFeedbackTextLocked ? "" : t("keypad.input.placeholder")}
          onChange={(e) => {
            setUserInput(e.target.value);
            adjustHeight();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              if (chatStatus === CHAT_STATUS.ENDED && !!chatId) {
                if (userInput.trim().length > FEEDBACK_MESSAGE_MAX_CHAR_LIMIT) {
                  event.preventDefault();
                  return;
                }
                handleTextFeedback();
              } else {
                event.preventDefault();
                addNewMessageToState();
              }
            }
          }}
          onKeyUp={(e) => {
            handleKeyUp();
            adjustHeight();
          }}
          onFocus={disableIosWindowScroll}
          onBlur={enableIosWindowScroll}
        />
        <input type="file" ref={hiddenFileInputRef} onChange={handleFileChange} style={{ display: "none" }} />

        {chatStatus === CHAT_STATUS.ENDED && !!chatId ? (
          <FeedbackButtonStyle
            onClick={() => handleTextFeedback()}
            styleType={StyledButtonType.GRAY}
            disabled={userInput.trim().length > FEEDBACK_MESSAGE_MAX_CHAR_LIMIT}
          >
            {isFeedbackEnabled ? t("chat.feedback.button.label") : t("widget.action.close")}
          </FeedbackButtonStyle>
        ) : (
          <>
            {(!mobileApp || isTypingStream || userInput.trim().length > 0 || !!userInputFile) && (
              <button
                key={isTypingStream ? "stop" : "send"}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSendStopButtonClick();
                  }
                }}
                onClick={handleSendStopButtonClick}
                className="button"
                title={t(isTypingStream ? "keypad.button.stop-stream" : "keypad.button.label")}
                aria-label={t(isTypingStream ? "keypad.button.stop-stream" : "keypad.button.label")}
                tabIndex={0}
              >
                <img
                  src={mobileApp ? (isTypingStream ? StopStreamCircle : SendCircle) : (isTypingStream ? StopStream : Send)}
                  alt={isTypingStream ? "Stop stream icon" : "Send message icon"}
                />
              </button>
            )}

            {!mobileApp && isHiddenFeatureEnabled && renderSendFileButton()}
          </>
        )}
      </div>
      <ChatKeypadCharCounter userInput={userInput} />
    </ChatKeypadStyled>
  );

  function renderSendFileButton() {
    if (userInputFile) {
      return (
        <ChatKeypadStyled>
          <button
            onKeyDown={() => null}
            onClick={handleUploadClear}
            className="button_cancelUpload"
            title={t("keypad.button.label")}
            aria-label={t("keypad.button.label")}
            tabIndex={0}
          >
            <img src={Close} alt="Close icon" />
          </button>
        </ChatKeypadStyled>
      );
    }

    return (
      <ChatKeypadStyled>
        <button
          onKeyDown={() => null}
          onClick={handleUploadClick}
          className="button"
          title={t("keypad.button.label")}
          aria-label={t("keypad.button.label")}
          tabIndex={0}
        >
          <img src={File} alt="Send file icon" />
        </button>
      </ChatKeypadStyled>
    );
  }

  async function handleFileRead(file: File): Promise<string | null> {
    if (!Object.values(AttachmentTypes).some((v) => v === file.type)) {
      setErrorMessage(`${file.type} file type is not supported`);
      return null;
    }

    if (file.size > MESSAGE_FILE_SIZE_LIMIT) {
      setErrorMessage(`Max allowed file size is ${formatBytes(MESSAGE_FILE_SIZE_LIMIT)}`);
      return null;
    } else {
      return await convertBase64(file);
    }
  }

  async function convertBase64(file: File): Promise<any> {
    return await new Promise((resolve, reject) => {
      const fileReader = new FileReader();
      fileReader.readAsDataURL(file);
      fileReader.onload = () => {
        resolve(fileReader.result);
      };
      fileReader.onerror = (error) => {
        reject(new Error("Error reading file"));
      };
    });
  }

  function handleUploadClear() {
    setUserInputFile(undefined);
    setUserInput("");
    setErrorMessage("");
  }
};

const FeedbackButtonStyle = styled(StyledButton)`
  padding: 0.5rem 1rem;
`;

export default ChatKeyPad;
