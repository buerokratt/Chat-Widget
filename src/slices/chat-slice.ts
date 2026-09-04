import { UserContacts } from "./../model/user-contacts-model";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Attachment, Message, SendLLMMessagePayload } from "../model/message-model";
import ChatService from "../services/chat-service";
import { getCurrentPageUrl } from "../utils/page-url-utils";
import {
  AUTHOR_ROLES,
  CHAT_EVENTS,
  CHAT_STATUS,
  ERROR_MESSAGE,
  SESSION_STORAGE_CHAT_ID_KEY,
  LOCAL_STORAGE_CHAT_DIMENSIONS_KEY,
  TERMINATE_STATUS,
  CHAT_MODES,
  LOCAL_STORAGE_IS_FULL_SCREEN_KEY,
} from "../constants";
import { Chat } from "../model/chat-model";
import {
  clearStateVariablesFromLocalStorage,
  findMatchingMessageFromMessageList,
  getInitialChatDimensions,
  getInitialIsFullScreen,
} from "../utils/state-management-utils";
import {
  getFromLocalStorage,
  setToLocalStorage,
} from "../utils/local-storage-utils";
import getHolidays from "../utils/holidays-estonia";
import {
  filterDuplicatMessages,
  getChatModeBasedOnLastMessage,
} from "../utils/chat-utils";
import {
  isChatAboutToBeTerminated,
} from "../utils/browser-utils";
import { namespacedKey } from "../utils/widget-instance-utils";
import { isMobileApp, notifyMobileApp } from "../utils/browser-utils";
import {
  browserName,
  fullBrowserVersion,
  osName,
  osVersion,
  parseUserAgent,
} from "react-device-detect";
import { getUserinfo } from "./authentication-slice";

export interface EstimatedWaiting {
  positionInUnassignedChats: string;
  durationInSeconds: string;
}

export interface EndUserContacts {
  idCode: string;
  mailAddress: string;
  phoneNr: string;
  comment: string;
}

export interface ChatState {
  chatId: string | null;
  verifiedChatId: string | null;
  isChatOpen: boolean;
  chatStatus: CHAT_STATUS | null;
  chatDimensions: {
    width: number;
    height: number;
  };
  isFullScreen: boolean;
  customerSupportId: string;
  lastReadMessageTimestamp: string | null;
  messages: Message[];
  messageQueue: Message[];
  newMessagesAmount: number;
  eventMessagesToHandle: Message[];
  errorMessage: string;
  estimatedWaiting: EstimatedWaiting;
  idleChat: {
    isIdle: boolean;
    lastActive: string;
  };
  loading: boolean;
  showContactForm: boolean;
  showUnavailableContactForm: boolean;
  showAskToForwardToCsaForm: boolean;
  askForContacts: boolean;
  contactMsgId: string;
  handledContactMessageIds: string[];
  forwardToCsaMessage: string;
  forwardToCsaMessageId: string;
  handledForwardToCsaMessageIds: string[];
  contactContentMessage: string;
  isChatRedirected: boolean;
  feedback: {
    isFeedbackConfirmationShown: boolean;
    isFeedbackMessageGiven: boolean;
    isFeedbackRatingGiven: boolean;
    showFeedbackWarning: boolean;
    draftRating: number | null;
  };
  endUserContacts: EndUserContacts;
  downloadChat: {
    isLoading: boolean;
    error: any;
    data: any;
  };
  emergencyNotice: {
    start: string;
    end: string;
    text: string;
    isVisible: boolean;
  } | null;
  contactForm: {
    data: UserContacts;
    state: {
      isLoading: boolean;
      isSubmitted: boolean;
      isFailed: boolean;
    };
  };
  chatMode: CHAT_MODES;
  nameVisibility: boolean;
  titleVisibility: boolean;
  showLoadingMessage: boolean;
  showResponseError: boolean;
  responseErrorMessage: string;
  failedMessages: Message[];
  isTypingStream: boolean;
  stopTypingStream: boolean;
  hasFetchedGreeting: boolean;
}

const initialEstimatedTime = {
  positionInUnassignedChats: "",
  durationInSeconds: "",
};

const initialState: ChatState = {
  chatId: null,
  verifiedChatId: null,
  isChatOpen: false,
  chatStatus: null,
  chatDimensions: getInitialChatDimensions(),
  isFullScreen: getInitialIsFullScreen(),
  customerSupportId: "",
  lastReadMessageTimestamp: null,
  messages: [],
  messageQueue: [],
  newMessagesAmount: 0,
  eventMessagesToHandle: [],
  errorMessage: "",
  showContactForm: false,
  showUnavailableContactForm: false,
  showAskToForwardToCsaForm: false,
  forwardToCsaMessageId: "",
  handledForwardToCsaMessageIds: [],
  askForContacts: true,
  forwardToCsaMessage: "",
  contactContentMessage: "",
  isChatRedirected: false,
  estimatedWaiting: initialEstimatedTime,
  idleChat: {
    isIdle: false,
    lastActive: "",
  },
  loading: false,
  endUserContacts: {
    idCode: "",
    mailAddress: "",
    phoneNr: "",
    comment: "",
  },
  contactMsgId: "",
  handledContactMessageIds: [],
  feedback: {
    isFeedbackConfirmationShown: false,
    isFeedbackMessageGiven: false,
    isFeedbackRatingGiven: false,
    showFeedbackWarning: false,
    draftRating: null,
  },
  downloadChat: {
    isLoading: false,
    error: false,
    data: null,
  },
  emergencyNotice: null,
  contactForm: {
    data: {
      chatId: null,
      endUserEmail: null,
      endUserPhone: null,
    },
    state: {
      isLoading: false,
      isSubmitted: false,
      isFailed: false,
    },
  },
  chatMode: CHAT_MODES.FREE,
  nameVisibility: false,
  titleVisibility: false,
  showLoadingMessage: false,
  showResponseError: false,
  responseErrorMessage: "",
  failedMessages: [],
  isTypingStream: false,
  stopTypingStream: false,
  hasFetchedGreeting: false,
};

const initialStateOpen: ChatState = {
    chatId: null,
    verifiedChatId: null,
    isChatOpen: true,
    chatStatus: null,
    chatDimensions: getInitialChatDimensions(),
    isFullScreen: getInitialIsFullScreen(),
    customerSupportId: "",
    lastReadMessageTimestamp: null,
    messages: [],
    messageQueue: [],
    newMessagesAmount: 0,
    eventMessagesToHandle: [],
    errorMessage: "",
    showContactForm: false,
    showUnavailableContactForm: false,
    showAskToForwardToCsaForm: false,
    forwardToCsaMessageId: "",
    handledForwardToCsaMessageIds: [],
    askForContacts: true,
    forwardToCsaMessage: "",
    contactContentMessage: "",
    isChatRedirected: false,
    estimatedWaiting: initialEstimatedTime,
    idleChat: {
        isIdle: false,
        lastActive: "",
    },
    loading: false,
    endUserContacts: {
        idCode: "",
        mailAddress: "",
        phoneNr: "",
        comment: "",
    },
    contactMsgId: "",
    handledContactMessageIds: [],
    feedback: {
        isFeedbackConfirmationShown: false,
        isFeedbackMessageGiven: false,
        isFeedbackRatingGiven: false,
        showFeedbackWarning: false,
        draftRating: null,
    },
    downloadChat: {
        isLoading: false,
        error: false,
        data: null,
    },
    emergencyNotice: null,
    contactForm: {
        data: {
            chatId: null,
            endUserEmail: null,
            endUserPhone: null,
        },
        state: {
            isLoading: false,
            isSubmitted: false,
            isFailed: false,
        },
    },
    chatMode: CHAT_MODES.FREE,
    nameVisibility: false,
    titleVisibility: false,
    showLoadingMessage: false,
    showResponseError: false,
    responseErrorMessage: "",
    failedMessages: [],
    isTypingStream: false,
    stopTypingStream: false,
    hasFetchedGreeting: false,
};

export const initChat = createAsyncThunk(
  "chat/init",
  async (message: Message) => {
    const { holidays, holidayNames } = getHolidays();
    const userAgent = parseUserAgent(navigator.userAgent);
    const userDevice = userAgent.device.vendor ?? 'unknown';
    const userDeviceModel = userAgent.device.model != undefined ? ` (${userAgent.device.model})` : '';
    const agentInfo = `Agent: ${browserName} (v${fullBrowserVersion}), OS: ${osName} (v${osVersion}), device: ${userDevice}${userDeviceModel}`;
    const chat = await ChatService.init(
      message,
      {
        endUserUrl: getCurrentPageUrl(),
        endUserOs: agentInfo,
      },
      holidays,
      holidayNames
    );
    // Fetch messages explicitly because SSE requires cookies set during initialization;
    // otherwise, a race condition can cause the first message to be missed.
    const messages = await ChatService.getMessages(chat.id);
    return { ...chat, messages };
  }
);

export const getChat = createAsyncThunk<
  Chat | null,
  void,
  { rejectValue: { chatId: string; isInvalidChatId: boolean } }
>(
  "chat/getChat",
  async (_args, thunkApi) => {
    const {
      chat: { chatId },
    } = thunkApi.getState() as { chat: ChatState };
    if (!chatId) return null;
    try {
      const chat = await ChatService.getChatById(chatId);
      if (!chat?.id) return thunkApi.rejectWithValue({ chatId, isInvalidChatId: true });
      return chat;
    } catch (error: any) {
      const status = error?.response?.status;
      return thunkApi.rejectWithValue({ chatId, isInvalidChatId: status >= 400 && status < 500 });
    }
  }
);

export const getChatMessages = createAsyncThunk(
  "chat/getChatMessages",
  async (args, thunkApi) => {
    const {
      chat: { chatId },
    } = thunkApi.getState() as { chat: ChatState };
    return chatId ? ChatService.getMessages(chatId) : null;
  }
);

export const getNewMessages = createAsyncThunk(
  "chat/getNewMessages",
  async (args: { timeRangeBegin: string }, _) => {
    return ChatService.getNewMessages(args.timeRangeBegin);
  }
);

export const sendChatNpmRating = createAsyncThunk(
  "chat/sendChatNpmRating",
  (args: { NpmRating: number }, thunkApi) => {
    const {
      chat: { chatId },
    } = (thunkApi.getState() as { chat: ChatState }) || "";
    if (chatId === null) return;
    ChatService.sendNpmRating({ chatId, npmRating: args.NpmRating });
  }
);

export const sendFeedbackMessage = createAsyncThunk(
  "chat/sendFeedbackMessage",
  (args: { userInput: string }, thunkApi) => {
    const {
      chat: { chatId },
    } = (thunkApi.getState() as { chat: ChatState }) || "";
    if (chatId === null) return;
    ChatService.sendFeedbackMessage({ chatId, userFeedback: args.userInput });
  }
);

export const endChat = createAsyncThunk(
  "chat/endChat",
  async (
    args: { event: CHAT_EVENTS | null; isUpperCase: boolean; keepChatOpen?: boolean },
    thunkApi
  ) => {
    const {
      chat: { chatStatus, chatId },
    } = thunkApi.getState() as { chat: ChatState };
    thunkApi.dispatch(args.keepChatOpen ? resetStateOpen() : resetState());
    if (!args.keepChatOpen && isMobileApp()) {
      notifyMobileApp("close");
    }

    const endEvent = args.isUpperCase
      ? args.event?.toUpperCase()
      : args.event ?? "";
    let chatServiceStatus = null;
    if (endEvent === CHAT_EVENTS.UNAVAILABLE_CONTACT_INFORMATION_FULFILLED) {
      chatServiceStatus = "IDLE";
    }

    if (chatStatus === CHAT_STATUS.ENDED) {
      return null;
    }

    const result = await ChatService.endChat(
      {
        chatId,
        authorTimestamp: new Date().toISOString(),
        authorRole: AUTHOR_ROLES.END_USER,
        event: endEvent,
      },
      chatServiceStatus ?? "ENDED"
    );

    thunkApi.dispatch(getUserinfo());

    return result;
  }
);

export const addChatToTerminationQueue = createAsyncThunk(
  "addChatToTerminationQueue",
  async (args, thunkApi) => {
    const { chat } = thunkApi.getState() as { chat: ChatState };

    sessionStorage.setItem(namespacedKey("terminationTime"), Date.now().toString());
    localStorage.setItem(namespacedKey("previousChatId"), chat.chatId ?? "");

    thunkApi.dispatch(resetState());

    if (chat.chatId) {
      ChatService.addChatToTerminationQueue(chat.chatId);
      return { success: true };
    }
  }
);

export const removeChatFromTerminationQueue = createAsyncThunk(
  "chat/removeChatFromTerminationQueue",
  async (args, thunkApi) => {
    const chatId = localStorage.getItem(namespacedKey("previousChatId"));

    if (!chatId || !isChatAboutToBeTerminated()) {
      return null;
    }

    setToLocalStorage(SESSION_STORAGE_CHAT_ID_KEY, chatId);

    thunkApi.dispatch(resetStateWithValue(chatId));
    try {
      await ChatService.removeChatFromTerminationQueue(chatId);
      sessionStorage.removeItem(namespacedKey("terminationTime"));
      return { success: true };
    } catch (error) {
      console.error(error);
      throw error;
    }
  }
);

export const resetChatState = createAsyncThunk(
  "",
  async (args: { event: CHAT_EVENTS | null }, thunkApi) => {
    const {
      chat: { chatStatus, chatId },
    } = thunkApi.getState() as { chat: ChatState };
    thunkApi.dispatch(resetState());

    const resetEvent = args.event?.toUpperCase();
    let chatServiceStatus = null;
    if (resetEvent === CHAT_EVENTS.UNAVAILABLE_CONTACT_INFORMATION_FULFILLED) {
      chatServiceStatus = "IDLE";
    }

    return chatStatus === CHAT_STATUS.ENDED
      ? null
      : ChatService.endChat(
          {
            chatId,
            authorTimestamp: new Date().toISOString(),
            authorRole: AUTHOR_ROLES.END_USER,
            event: resetEvent,
          },
          chatServiceStatus ?? "ENDED"
        );
  }
);

export const sendMessageWithRating = createAsyncThunk(
  "chat/sendMessageWithRating",
  async (message: Message) => ChatService.sendMessageWithRating(message)
);

export const sendMessageWithNewEvent = createAsyncThunk(
  "chat/sendMessageWithNewEvent",
  (message: Message) => ChatService.sendMessageWithNewEvent(message)
);

export const sendUserContacts = createAsyncThunk(
  "chat/sendUserContacts",
  (args: UserContacts) => {
    ChatService.sendUserContacts(args);
  }
);

export const getGreeting = createAsyncThunk(
  "chat/getGreeting",
  async (_args, thunkApi) => {
    const response = await ChatService.getGreeting();
    if (response.isActive && response.type === "service") {
      thunkApi.dispatch(initGreetingService());
      return { ...response, isActive: false };
    }
    return response;
  }
);

export const initGreetingService = createAsyncThunk(
  "chat/initGreetingService",
  async () => {
    const userAgent = parseUserAgent(navigator.userAgent);
    const userDevice = userAgent.device.vendor ?? 'unknown';
    const userDeviceModel = userAgent.device.model != undefined ? ` (${userAgent.device.model})` : '';
    const agentInfo = `Agent: ${browserName} (v${fullBrowserVersion}), OS: ${osName} (v${osVersion}), device: ${userDevice}${userDeviceModel}`;
    return ChatService.initGreetingService({
      endUserUrl: getCurrentPageUrl(),
      endUserOs: agentInfo,
    });
  }
);

export const getEmergencyNotice = createAsyncThunk(
  "chat/getEmergencyNotice",
  async () => ChatService.getEmergencyNotice()
);

export const sendNewMessage = createAsyncThunk(
  "chat/sendNewMessage",
  (message: Message) => {
    const { holidays, holidayNames } = getHolidays();
    return ChatService.sendNewMessage(message, holidays, holidayNames);
  }
);

export const sendNewLlmMessage = createAsyncThunk("chat/sendNewLlmMessage", (payload: SendLLMMessagePayload) => {
  const { holidays, holidayNames } = getHolidays();
  return ChatService.sendNewLlmMessage(payload.message, holidays, holidayNames, payload.context, payload.uuid);
});

export const stopStream = createAsyncThunk("chat/stopStream", async (channelId: string) => {
  await ChatService.stopStream(channelId);
});

export const sendNewSilentMessage = createAsyncThunk(
  "chat/sendNewSilentMessage",
  (message: Message) => {
    const { holidays, holidayNames } = getHolidays();
    return ChatService.sendNewSilentMessage(message, holidays, holidayNames);
  }
);

export const redirectToBackoffice = createAsyncThunk(
  "chat/forwards/forward-to-backoffice",
  (message: Message) => {
    const { holidays, holidayNames } = getHolidays();
    return ChatService.redirectToBackoffice(message, holidays, holidayNames);
  }
);

export const sendMessagePreview = createAsyncThunk(
  "chat/postMessagePreview",
  (message: Message) => ChatService.sendMessagePreview(message)
);

export const getEstimatedWaitingTime = createAsyncThunk(
  "chat/getEstimatedWaitingTime",
  async (_args, thunkApi) => {
    const {
      chat: { chatId },
    } = (thunkApi.getState() as { chat: ChatState }) || "";

    return chatId
      ? ChatService.getEstimatedWaitingTime(chatId)
      : initialEstimatedTime;
  }
);

export const removeChatForwardingValue = createAsyncThunk(
  "chat/removeChatForwardingValue",
  async () => ChatService.removeChatForwardingValue()
);

export const generateForwardingRequest = createAsyncThunk(
  "chat/generateForwardingRequest",
  async () => ChatService.generateForwardingRequest()
);
export const sendAttachment = createAsyncThunk(
  "chat/sendAttachment",
  async (attachment: Attachment) => ChatService.sendAttachment(attachment)
);
export const downloadChat = createAsyncThunk(
  "chat/downloadChat",
  async (isForwardToEmail: boolean, thunkApi) => {
    const {
      chat: { chatId, endUserContacts },
    } = thunkApi.getState() as { chat: ChatState };
    const isForwardToEmailAddress = isForwardToEmail
      ? endUserContacts.mailAddress
      : null;
    return chatId
      ? ChatService.generateDownloadChatRequest(chatId, isForwardToEmailAddress)
      : null;
  }
);
export const getNameVisibility = createAsyncThunk(
  "chat/getNameVisibility",
  async () => ChatService.getNameVisibility()
);
export const getTitleVisibility = createAsyncThunk(
  "chat/getTitleVisibility",
  async () => ChatService.getTitleVisibility()
);

export const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    resetState: () => initialState,
    resetStateOpen: () => initialStateOpen,
    resetStateWithValue: (state, action: PayloadAction<string>) => {
      state.chatId = action.payload;
    },
    setChatId: (state, action: PayloadAction<string>) => {
      state.chatId = action.payload;
    },
    addMessage: (state, action: PayloadAction<Message>) => {
      state.messages = filterDuplicatMessages([...state.messages, action.payload]);
    },
    addMessageToTop: (state, action: PayloadAction<Message>) => {
      state.messages = [action.payload, ...state.messages];
    },
    setIsChatOpen: (state, action: PayloadAction<boolean>) => {
      state.chatId = getFromLocalStorage(SESSION_STORAGE_CHAT_ID_KEY);
      state.isChatOpen = action.payload;
      state.newMessagesAmount = 0;
    },
    setChatDimensions: (state, action: PayloadAction<{ width: number; height: number }>) => {
      state.chatDimensions = action.payload;
      setToLocalStorage(LOCAL_STORAGE_CHAT_DIMENSIONS_KEY, action.payload);
    },
    setIsFullScreen: (state, action: PayloadAction<boolean>) => {
      state.isFullScreen = action.payload;
      setToLocalStorage(LOCAL_STORAGE_IS_FULL_SCREEN_KEY, action.payload);
      if (action.payload) {
        state.chatDimensions = {
          width: window.innerWidth,
          height: window.innerHeight,
        };
      } else {
        state.chatDimensions = getInitialChatDimensions();
      }
    },
    closeFullScreen: (state) => {
      state.isFullScreen = false;
      setToLocalStorage(LOCAL_STORAGE_IS_FULL_SCREEN_KEY, false);
      state.chatDimensions = getInitialChatDimensions();
    },
    clearMessageQueue: (state) => {
      state.messageQueue = [];
    },
    setFeedbackMessageGiven: (state, action: PayloadAction<boolean>) => {
      state.feedback.isFeedbackMessageGiven = action.payload;
    },
    setFeedbackRatingGiven: (state, action: PayloadAction<boolean>) => {
      state.feedback.isFeedbackRatingGiven = action.payload;
      state.feedback.showFeedbackWarning = false;
    },
    setFeedbackWarning: (state, action: PayloadAction<boolean>) => {
      state.feedback.showFeedbackWarning = action.payload;
    },
    setFeedbackDraftRating: (state, action: PayloadAction<number | null>) => {
      state.feedback.draftRating = action.payload;
    },
    setShowContactForm: (state, action: PayloadAction<boolean>) => {
      state.showContactForm = action.payload;
      if (!action.payload && state.contactMsgId && !state.handledContactMessageIds.includes(state.contactMsgId)) {
        state.handledContactMessageIds.push(state.contactMsgId);
      }
    },
    setShowUnavailableContactForm: (state, action: PayloadAction<boolean>) => {
      state.showUnavailableContactForm = action.payload;
      if (!action.payload && state.contactMsgId && !state.handledContactMessageIds.includes(state.contactMsgId)) {
        state.handledContactMessageIds.push(state.contactMsgId);
      }
    },
    setShowAskToForwardToCsaForm: (state, action: PayloadAction<boolean>) => {
      state.showAskToForwardToCsaForm = action.payload;
      if (!action.payload && state.forwardToCsaMessageId && !state.handledForwardToCsaMessageIds.includes(state.forwardToCsaMessageId)) {
        state.handledForwardToCsaMessageIds.push(state.forwardToCsaMessageId);
      }
    },
    setShowLoadingMessage: (state, action: PayloadAction<boolean>) => {
      state.showLoadingMessage = action.payload;
    },
    queueMessage: (state, action: PayloadAction<Message>) => {
      state.messageQueue.push(action.payload);
    },
    resetNewMessagesAmount: (state) => {
      state.newMessagesAmount = 0;
    },
    setResponseErrorMessage: (state, action: PayloadAction<string>) => {
      state.responseErrorMessage = action.payload;
    },
    setShowErrorMessage: (state, action: PayloadAction<boolean>) => {
      state.showResponseError = action.payload;
      if (!action.payload) {
        state.responseErrorMessage = "";
      }
    },
    updateMessage: (state, action: PayloadAction<Message>) => {
      state.messages = state.messages.map((message) => (message.id === action.payload.id ? action.payload : message));
    },
    setIsFeedbackConfirmationShown: (state, action: PayloadAction<boolean>) => {
      state.feedback.isFeedbackConfirmationShown = action.payload;
    },
    setEstimatedWaitingTimeToZero: (state) => {
      state.estimatedWaiting.durationInSeconds = "";
      state.estimatedWaiting.positionInUnassignedChats = "";
    },
    setIdleChat: (state, action) => {
      state.idleChat = {
        ...state.idleChat,
        ...action.payload,
      };
    },
    setEmailAdress: (state, action) => {
      state.endUserContacts.mailAddress = action.payload;
    },
    setContactFormComment: (state, action) => {
      state.endUserContacts.comment = action.payload;
    },
    setPhoneNumber: (state, action) => {
      state.endUserContacts.phoneNr = action.payload;
    },
    setTypingStream: (state, action: PayloadAction<boolean>) => {
      state.isTypingStream = action.payload;
    },
    setStopTypingStream: (state, action: PayloadAction<boolean>) => {
      state.stopTypingStream = action.payload;
    },
    setChat: (state, action: PayloadAction<Chat>) => {
      if (action.payload) {
        state.chatStatus = action.payload.status as CHAT_STATUS;
        state.customerSupportId = action.payload.customerSupportId;
      }
    },
    removeMessageFromDisplay: (state, action: PayloadAction<Message>) => {
      state.failedMessages = state.failedMessages.filter(
        (failedMessage) => failedMessage.authorTimestamp !== action.payload.authorTimestamp
      );
      state.messages = state.messages.filter((message) => message.authorTimestamp !== action.payload.authorTimestamp);
    },
    addMessagesToDisplay: (state, action: PayloadAction<Message[]>) => {
      let receivedMessages = action.payload || [];

      const answeredForwardToCsaIds = new Set(
        state.messages
          .filter(
            (message) =>
              message.event === CHAT_EVENTS.CONTINUE_CHATTING_WITH_BOT ||
              message.event === CHAT_EVENTS.FORWARDED_TO_BACKOFFICE
          )
          .map((message) => message.id)
      );
      receivedMessages = receivedMessages.filter(
        (message) => !(message.event === CHAT_EVENTS.ASK_TO_FORWARD_TO_CSA && answeredForwardToCsaIds.has(message.id))
      );
      
      const idsWithEvent = new Set(
        [...state.messages, ...receivedMessages].filter((message) => message.id && message.event).map((message) => message.id)
      );
      receivedMessages = receivedMessages.filter(
        (message) => message.event || !message.content?.trimStart().startsWith("$") || !idsWithEvent.has(message.id)
      );

      if (!receivedMessages.length) return;

      let messageEdited = false;
      let messageUpdated = false;

      const newMessagesList = state.messages.map((existingMessage) => {
        const matchingMessage = findMatchingMessageFromMessageList(existingMessage, receivedMessages);
        if (!matchingMessage) return existingMessage;
        receivedMessages = receivedMessages.filter((rMsg) => rMsg.id !== matchingMessage.id);
        const hasChanges = (Object.keys(matchingMessage) as (keyof Message)[]).some(
          (key) => matchingMessage[key] !== existingMessage[key]
        );
        if (hasChanges) messageUpdated = true;
        return { ...existingMessage, ...matchingMessage };
      });

      // Handle edited messages
      receivedMessages.forEach((receivedMessage) => {
        if (receivedMessage.originalBaseId) {
          const indexToReplace = state.messages.findIndex((message) => message.id === receivedMessage.originalBaseId);

          if (indexToReplace !== -1) {
            newMessagesList[indexToReplace] = {
              ...state.messages[indexToReplace],
              ...receivedMessage,
            };

            messageEdited = true;

            receivedMessages = receivedMessages.filter((msg) => msg.id !== receivedMessage.id);
          }
        }
      });

      const hasNewMessages = newMessagesList.length + receivedMessages.length !== state.messages.length;

      if (!messageEdited && !hasNewMessages) {
        // Existing messages can receive a new version with the same id (e.g. a hidden "$backoffice"
        // LLM response becoming an ask_to_forward_to_csa / continue_chatting_with_bot event),
        // so apply those updates without treating them as new incoming messages.
        if (messageUpdated) {
          state.messages = filterDuplicatMessages(newMessagesList);
          state.chatMode = getChatModeBasedOnLastMessage(state.messages);
        }
        return;
      }

      state.showLoadingMessage = false;
      state.lastReadMessageTimestamp = new Date().toISOString();
      state.newMessagesAmount += receivedMessages.length;
      state.messages = filterDuplicatMessages([...newMessagesList, ...receivedMessages]);
      setToLocalStorage("newMessagesAmount", state.newMessagesAmount);

      state.chatMode = getChatModeBasedOnLastMessage(state.messages);
    },
    handleStateChangingEventMessages: (state, action: PayloadAction<Message[]>) => {
      action.payload.forEach((msg) => {
        switch (msg.event) {
          case CHAT_EVENTS.ASK_PERMISSION_IGNORED:
            state.messages = state.messages.map((message) => (message.id === msg.id ? msg : message));
            break;
          case CHAT_EVENTS.CONTACT_INFORMATION:
            if (msg.id && state.handledContactMessageIds.includes(msg.id)) break;
            state.showContactForm = true;
            state.contactMsgId = msg.id ?? "";
            break;
          case CHAT_EVENTS.UNAVAILABLE_HOLIDAY_ASK_CONTACTS:
          case CHAT_EVENTS.UNAVAILABLE_CSAS_ASK_CONTACTS:
          case CHAT_EVENTS.UNAVAILABLE_ORGANIZATION_ASK_CONTACTS:
            if (msg.id && state.handledContactMessageIds.includes(msg.id)) break;
            state.askForContacts = true;
            state.showUnavailableContactForm = true;
            state.contactMsgId = msg.id ?? "";
            state.contactContentMessage = msg.content ?? "";
            break;
          case CHAT_EVENTS.UNAVAILABLE_HOLIDAY:
          case CHAT_EVENTS.UNAVAILABLE_CSAS:
          case CHAT_EVENTS.UNAVAILABLE_ORGANIZATION:
            if (msg.id && state.handledContactMessageIds.includes(msg.id)) break;
            state.askForContacts = false;
            state.showUnavailableContactForm = true;
            state.contactMsgId = msg.id ?? "";
            state.contactContentMessage = msg.content ?? "";
            break;
          case CHAT_EVENTS.ASK_TO_FORWARD_TO_CSA:
            if (msg.id && state.handledForwardToCsaMessageIds.includes(msg.id)) break;
            state.showAskToForwardToCsaForm = true;
            state.forwardToCsaMessageId = msg.id ?? "";
            state.forwardToCsaMessage = msg.content ?? "";
            break;
          case CHAT_EVENTS.APPROVED_VALIDATION:
            state.messages = state.messages.map((message) =>
              message.id === msg.id
                ? {
                    ...message,
                    content: msg.content,
                    event: CHAT_EVENTS.APPROVED_VALIDATION,
                  }
                : message
            );
            break;
          case CHAT_EVENTS.ANSWERED:
          case CHAT_EVENTS.TERMINATED:
          case TERMINATE_STATUS.ACCEPTED:
          case TERMINATE_STATUS.CLIENT_LEFT_FOR_UNKNOWN_REASONS:
          case TERMINATE_STATUS.HATE_SPEECH:
          case TERMINATE_STATUS.CLIENT_LEFT_WITH_ACCEPTED:
          case TERMINATE_STATUS.CLIENT_LEFT_WITH_NO_RESOLUTION:
          case TERMINATE_STATUS.OTHER:
          case TERMINATE_STATUS.RESPONSE_SENT_TO_CLIENT_EMAIL:
            clearStateVariablesFromLocalStorage();
            state.chatStatus = CHAT_STATUS.ENDED;
            break;
          default:
        }
      });
    },
    removeEstimatedWaitingMessage: (state) => {
      const estimatedMsgIndex = state.messages.findIndex((msg) => msg.id === "estimatedWaiting");
      if (estimatedMsgIndex === -1) return;
      state.messages[estimatedMsgIndex].content = "hidden";
    },
    updateStreamingMessage: (state, action: PayloadAction<Message>) => {
      state.showLoadingMessage = false;
      const streamMessage = action.payload;

      const existingStreamIndex = state.messages.findIndex(
        (msg) => msg.isStreaming && msg.streamId === streamMessage.streamId
      );

      if (existingStreamIndex !== -1) {
        // Update existing streaming message
        state.messages[existingStreamIndex] = {
          ...state.messages[existingStreamIndex],
          ...streamMessage,
          content: streamMessage.content,
          isStreaming: streamMessage.isStreaming,
        };
      } else {
        // Add new streaming message
        state.messages = filterDuplicatMessages([
          ...state.messages,
          {
            ...streamMessage,
            isStreaming: streamMessage.isStreaming,
          },
        ]);
      }
    },
    clearStreamingMessage: (state, action: PayloadAction<string | undefined>) => {
      state.showLoadingMessage = false;
      if (action.payload) {
        state.messages = state.messages.filter((msg) => !(msg.isStreaming && msg.streamId === action.payload));
      } else {
        state.messages = state.messages.filter((msg) => !msg.isStreaming);
      }
    },
    addStreamError: (state, action: PayloadAction<Message>) => {
      const errorMessage = action.payload;
      state.messages = filterDuplicatMessages([...state.messages, errorMessage]);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(initChat.pending, (state) => {
      state.lastReadMessageTimestamp = new Date().toISOString();
      state.loading = true;
      state.showLoadingMessage = true;
    });
    builder.addCase(initChat.fulfilled, (state, action) => {
      state.chatId = action.payload.id;
      state.verifiedChatId = action.payload.id;
      state.loading = false;
      state.chatStatus = CHAT_STATUS.OPEN;
      state.customerSupportId = action.payload.customerSupportId;
      state.showLoadingMessage = false;
      state.messages = filterDuplicatMessages(action.payload.messages);
      state.lastReadMessageTimestamp =
        action.payload.messages[action.payload.messages.length - 1]?.created ??
        new Date().toISOString();
      state.chatMode = getChatModeBasedOnLastMessage(state.messages);
    });
    builder.addCase(initChat.rejected, (state, action) => {
      state.showLoadingMessage = false;
      state.showResponseError = true;
      state.failedMessages.push(action.meta.arg);
      if (action.error.message?.includes("code 420")) {
        state.responseErrorMessage = "widget.error.botError";
      } else {
        state.responseErrorMessage = "widget.error.technicalProblems";
      }
    });
    builder.addCase(initGreetingService.pending, (state) => {
      state.lastReadMessageTimestamp = new Date().toISOString();
      state.loading = true;
      state.showLoadingMessage = true;
    });
    builder.addCase(initGreetingService.fulfilled, (state, action) => {
      state.chatId = action.payload.id;
      state.verifiedChatId = action.payload.id;
      state.loading = false;
      state.chatStatus = CHAT_STATUS.OPEN;
      state.showLoadingMessage = false;
    });
    builder.addCase(initGreetingService.rejected, (state) => {
      state.showLoadingMessage = false;
      state.showResponseError = true;
      state.responseErrorMessage = "widget.error.technicalProblems";
    });
    builder.addCase(sendNewMessage.pending, (state) => {
      if (state.customerSupportId === "chatbot") {
        state.showLoadingMessage = true;
      }
    });
    builder.addCase(sendNewMessage.rejected, (state, action) => {
      state.showLoadingMessage = false;
      state.showResponseError = true;
      state.failedMessages.push(action.meta.arg);
      if (action.error.message?.includes("code 420")) {
        state.responseErrorMessage = "widget.error.botError";
      } else {
        state.responseErrorMessage = "widget.error.technicalProblems";
      }
    });
    builder.addCase(getChat.fulfilled, (state, action) => {
      if (!action.payload) return;
      state.verifiedChatId = action.payload.id;
      state.chatStatus = action.payload.status as CHAT_STATUS;
      state.customerSupportId = action.payload.customerSupportId;
    });
    builder.addCase(getChat.rejected, (state, action) => {
      if (!action.payload?.isInvalidChatId || action.payload.chatId !== state.chatId) return;
      const fallbackChatId = state.verifiedChatId !== state.chatId ? state.verifiedChatId : null;
      state.chatId = fallbackChatId;
      state.verifiedChatId = fallbackChatId;
      setToLocalStorage(SESSION_STORAGE_CHAT_ID_KEY, fallbackChatId);
    });
    builder.addCase(getChatMessages.fulfilled, (state, action) => {
      if (!action.payload) return;
      state.lastReadMessageTimestamp =
        action.payload[action.payload.length - 1]?.created ??
        state.lastReadMessageTimestamp ??
        new Date().toISOString();
      state.messages = filterDuplicatMessages([
        ...state.messages,
        ...action.payload,
      ]);
      state.showLoadingMessage = false;

      state.chatMode = getChatModeBasedOnLastMessage(state.messages);
    });
    builder.addCase(getGreeting.pending, (state) => {
      state.hasFetchedGreeting = true;
    });
    builder.addCase(getGreeting.fulfilled, (state, action) => {
      if (!action.payload.isActive) return;
      state.messages.push({
        content: action.payload.est.replaceAll(/\\n/g, "\n"),
        chatId: null,
        event: "greeting",
        authorTimestamp: new Date().toISOString(),
      });
    });
    builder.addCase(getNameVisibility.fulfilled, (state, action) => {
      state.nameVisibility = action.payload === "true";
    });
    builder.addCase(getTitleVisibility.fulfilled, (state, action) => {
      state.titleVisibility = action.payload === "true";
    });
    builder.addCase(getEmergencyNotice.fulfilled, (state, action) => {
      state.emergencyNotice = {
        start: action.payload.emergencyNoticeStartISO,
        end: action.payload.emergencyNoticeEndISO,
        text: action.payload.emergencyNoticeText,
        isVisible: action.payload.isEmergencyNoticeVisible === "true",
      };
    });
    builder.addCase(endChat.fulfilled, (state) => {
      state.chatStatus = CHAT_STATUS.ENDED;
      state.feedback.isFeedbackMessageGiven = false;
      state.feedback.isFeedbackRatingGiven = false;
      state.feedback.draftRating = null;
      clearStateVariablesFromLocalStorage();
      localStorage.removeItem(namespacedKey("previousChatId"));
    });
    builder.addCase(addChatToTerminationQueue.fulfilled, (state) => {
      state.chatStatus = CHAT_STATUS.ENDED;
      state.feedback.isFeedbackMessageGiven = false;
      state.feedback.isFeedbackRatingGiven = false;
      state.feedback.draftRating = null;
      clearStateVariablesFromLocalStorage();
    });
    builder.addCase(sendChatNpmRating.rejected, (state) => {
      state.errorMessage = ERROR_MESSAGE;
    });
    builder.addCase(sendFeedbackMessage.rejected, (state) => {
      state.errorMessage = ERROR_MESSAGE;
    });
    builder.addCase(getEstimatedWaitingTime.fulfilled, (state, action) => {
      state.estimatedWaiting = action.payload;

      const estimatedMsg = state.messages.find((msg) => msg.id === "estimatedWaiting");
      if (estimatedMsg) return;

      state.messages.push({
        id: "estimatedWaiting",
        chatId: "estimatedWaiting",
        authorTimestamp: new Date().toISOString(),
      });
    });
    builder.addCase(generateForwardingRequest.fulfilled, (state, action) => {
      if (action.payload[0].externalId) {
        state.chatId = action.payload[0].externalId;
        state.verifiedChatId = action.payload[0].externalId;
        state.isChatRedirected = true;
      }
    });
    builder.addCase(downloadChat.pending, (state) => {
      state.downloadChat.isLoading = true;
    });
    builder.addCase(downloadChat.fulfilled, (state, action) => {
      state.downloadChat.isLoading = false;
      state.downloadChat.error = false;
      state.downloadChat.data = action.payload;
    });
    builder.addCase(downloadChat.rejected, (state, action) => {
      state.downloadChat.isLoading = false;
      state.downloadChat.error = action.error;
    });

    builder.addCase(sendUserContacts.pending, (state) => {
      state.contactForm.state.isLoading = true;
    });
    builder.addCase(sendUserContacts.fulfilled, (state, action) => {
      state.contactForm.state.isLoading = false;
      state.contactForm.state.isSubmitted = true;
    });
    builder.addCase(sendUserContacts.rejected, (state, action) => {
      state.contactForm.state.isLoading = false;
      state.contactForm.state.isFailed = true;
      state.contactForm.state.isSubmitted = false;
    });
  },
});

export const {
  addMessage,
  addMessageToTop,
  setChatId,
  setIsChatOpen,
  setChatDimensions,
  setIsFullScreen,
  closeFullScreen,
  resetState,
  resetStateOpen,
  clearMessageQueue,
  queueMessage,
  updateMessage,
  setFeedbackMessageGiven,
  setFeedbackRatingGiven,
  setFeedbackWarning,
  setFeedbackDraftRating,
  resetNewMessagesAmount,
  setPhoneNumber,
  setIsFeedbackConfirmationShown,
  setShowErrorMessage,
  setResponseErrorMessage,
  setEmailAdress,
  setContactFormComment,
  setShowContactForm,
  setShowUnavailableContactForm,
  setShowAskToForwardToCsaForm,
  setShowLoadingMessage,
  setEstimatedWaitingTimeToZero,
  setIdleChat,
  setChat,
  removeMessageFromDisplay,
  addMessagesToDisplay,
  handleStateChangingEventMessages,
  resetStateWithValue,
  removeEstimatedWaitingMessage,
  updateStreamingMessage,
  clearStreamingMessage,
  addStreamError,
  setTypingStream,
  setStopTypingStream,
} = chatSlice.actions;

export default chatSlice.reducer;
