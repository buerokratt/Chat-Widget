import { useEffect, useRef, useState } from "react";
import { useNotificationEvents } from "@buerokratt-ria/notifications/react";
import { useAppDispatch } from "../store";
import useChatSelector from "./use-chat-selector";
import { Message } from "../model/message-model";
import {
  addMessagesToDisplay,
  clearStreamingMessage,
  getNewMessages,
  handleStateChangingEventMessages,
  sendNewLlmMessage,
  setShowLoadingMessage,
  setStopTypingStream,
  setTypingStream,
  updateStreamingMessage,
} from "../slices/chat-slice";
import {
  isDisplayableMessages,
  isStateChangingEventMessage,
} from "../utils/state-management-utils";
import { formatCitations } from "../utils/chat-utils";

const getLatestUpdatedTimestamp = (messages: Message[], current: string): string =>
  messages.reduce((latest, message) => {
    const timestamp = message.updated ?? message.created;
    return timestamp && new Date(timestamp).getTime() > new Date(latest).getTime() ? timestamp : latest;
  }, current);

const useGetNewMessages = (): void => {
  const { lastReadMessageTimestamp, isChatEnded, chatId, stopTypingStream, messages } = useChatSelector();
  const dispatch = useAppDispatch();
  const [lastReadMessageTimestampValue, setLastReadMessageTimestampValue] =
    useState("");
  const lastReadMessageTimestampRef = useRef("");
  const isFetchingNewMessages = useRef(false);
  const hasPendingFetch = useRef(false);
  const currentStreamContent = useRef("");
  const currentStreamId = useRef("");
  const currentStreamUuid = useRef("");
  const currentStreamStartTime = useRef("");

  useEffect(() => {
    if (!stopTypingStream) return;
    currentStreamUuid.current = "";
    if (!messages.some((message) => message.isStreaming !== undefined)) {
      dispatch(setStopTypingStream(false));
      dispatch(setShowLoadingMessage(false));
    }
  }, [stopTypingStream]);

  useEffect(() => {
    if (lastReadMessageTimestamp && !lastReadMessageTimestampValue) {
      lastReadMessageTimestampRef.current = lastReadMessageTimestamp;
      setLastReadMessageTimestampValue(lastReadMessageTimestamp);
    }
  }, [lastReadMessageTimestamp]);

  const canSubscribe = Boolean(
    !isChatEnded && chatId && lastReadMessageTimestampValue
  );

  useNotificationEvents({
    eventTypes: [
      "message",
      "stream_start",
      "stream_chunk",
      "stream_complete",
      "stream_error",
      "complete_response",
    ] as const,
    listener: async (event) => {
      if (!canSubscribe) return;
      const notification = event.data as any;
      const type = event.type;
      if (!notification) return;

      const data = notification.payload;
      if (type === "message") {
        if (isFetchingNewMessages.current) {
          hasPendingFetch.current = true;
          return;
        }

        isFetchingNewMessages.current = true;
        try {
          do {
            hasPendingFetch.current = false;
            const result = await dispatch(
              getNewMessages({
                timeRangeBegin: lastReadMessageTimestampRef.current.split("+")[0],
              })
            );

            if (Array.isArray(result.payload) && result.payload.length > 0) {
              const receivedMessages: Message[] = result.payload;
              lastReadMessageTimestampRef.current = getLatestUpdatedTimestamp(
                receivedMessages,
                lastReadMessageTimestampRef.current
              );
              dispatch(addMessagesToDisplay(receivedMessages.filter(isDisplayableMessages)));
              dispatch(
                handleStateChangingEventMessages(receivedMessages.filter(isStateChangingEventMessage))
              );
            }
          } while (hasPendingFetch.current);
        } finally {
          isFetchingNewMessages.current = false;
        }
      } else if (type === "stream_start") {
        currentStreamContent.current = "";
        currentStreamId.current = data.streamId ?? data.channelId;
        currentStreamUuid.current = crypto.randomUUID();
        currentStreamStartTime.current = new Date().toISOString();
        dispatch(setTypingStream(true));
      } else if (type === "stream_chunk" && data.channelId === chatId && currentStreamUuid.current) {
        currentStreamContent.current += data.content;

        const updatedMessage: Message = {
          id: currentStreamUuid.current,
          content: currentStreamContent.current,
          authorRole: "assistant",
          created: currentStreamStartTime.current,
          isStreaming: true,
          streamId: data.channelId,
          chatId: chatId,
          authorTimestamp: currentStreamStartTime.current,
          context: data.context,
        };

        dispatch(updateStreamingMessage(updatedMessage));
      } else if (type === "stream_complete" && data.channelId === chatId && currentStreamUuid.current) {
        const finalMessage: Message = {
          id: currentStreamUuid.current,
          content: currentStreamContent.current,
          authorRole: "assistant",
          created: currentStreamStartTime.current,
          isStreaming: false,
          streamId: data.channelId,
          chatId: chatId,
          authorTimestamp: currentStreamStartTime.current,
          context: data.context,
        };

        dispatch(updateStreamingMessage(finalMessage));

        currentStreamContent.current = "";
        currentStreamId.current = "";
        currentStreamUuid.current = "";
        currentStreamStartTime.current = "";
      } else if (type === "stream_error" && data.channelId === chatId) {
        dispatch(clearStreamingMessage(data.channelId));
        dispatch(setTypingStream(false));
        currentStreamContent.current = "";
        currentStreamId.current = "";
        currentStreamUuid.current = "";
        currentStreamStartTime.current = "";
      } else if (type === "complete_response") {
        const uuid = crypto.randomUUID();
        const currentTime = new Date().toISOString();
        const message: Message = {
          id: uuid,
          content: data.content,
          authorRole: "assistant",
          created: currentTime,
          isStreaming: undefined,
          chatId: chatId,
          authorTimestamp: currentTime,
        };
        setTimeout(() => {
          dispatch(setShowLoadingMessage(false));
        }, 0);
        dispatch(setTypingStream(false));
        dispatch(addMessagesToDisplay([{ ...message, content: formatCitations(data.content ?? "", data.context) }]));
        dispatch(sendNewLlmMessage({ message, context: data.context, uuid }));
      }
    },
  });

  useEffect(() => {
    return () => {
      if (currentStreamId.current) {
        dispatch(clearStreamingMessage(currentStreamId.current));
        dispatch(setTypingStream(false));
      }
    };
  }, [canSubscribe, chatId, dispatch]);
};

export default useGetNewMessages;
