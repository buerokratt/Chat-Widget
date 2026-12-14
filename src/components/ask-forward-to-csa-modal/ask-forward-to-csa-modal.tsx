import React from "react";
import {useTranslation} from "react-i18next";
import useChatSelector from "../../hooks/use-chat-selector";
import {useAppDispatch} from "../../store";
import {AUTHOR_ROLES, CHAT_EVENTS, StyledButtonType} from "../../constants";
import StyledButton from "../styled-components/styled-button";
import {
    redirectToBackoffice,
    sendMessageWithNewEvent,
    setShowAskToForwardToCsaForm,
    updateMessage,
} from "../../slices/chat-slice";
import {Message} from "../../model/message-model";
import {AskForwardToCsaModalStyles} from "./AskForwardToCsaStyled";

const AskForwardToCsaModal = (): JSX.Element => {
    const {forwardToCsaMessage, chatId, forwardToCsaMessageId, messages} = useChatSelector();
    const dispatch = useAppDispatch();
    const {t} = useTranslation();

    const applyEvent = (newMsg: Message) => {
        const existingMessage = messages.find((message) => message.id === newMsg.id);
        if (existingMessage) {
            dispatch(updateMessage({...existingMessage, ...newMsg}));
        }
    };

    return (
        <AskForwardToCsaModalStyles>
            <div className="container">
                <div className="h3-style header" role="heading" aria-level={3}>{forwardToCsaMessage}</div>
                <div className="buttons">
                    <StyledButton styleType={StyledButtonType.GRAY} onClick={() => {
                        dispatch(setShowAskToForwardToCsaForm(false));
                        if (chatId) {
                            const newMsg: Message = {
                                id: forwardToCsaMessageId,
                                chatId,
                                content: "",
                                authorRole: AUTHOR_ROLES.BACKOFFICE_USER,
                                authorTimestamp: new Date().toISOString(),
                                event: CHAT_EVENTS.FORWARDED_TO_BACKOFFICE,
                            };
                            applyEvent(newMsg);
                            dispatch(redirectToBackoffice(newMsg));
                        }
                    }}>
                        {t("widget.action.yes")}
                    </StyledButton>
                    <StyledButton styleType={StyledButtonType.GRAY} onClick={() => {
                        const newMsg: Message = {
                            id: forwardToCsaMessageId,
                            chatId,
                            content: "",
                            authorRole: AUTHOR_ROLES.END_USER,
                            authorTimestamp: new Date().toISOString(),
                            event: CHAT_EVENTS.CONTINUE_CHATTING_WITH_BOT,
                        };
                        applyEvent(newMsg);
                        dispatch(sendMessageWithNewEvent(newMsg));
                        dispatch(setShowAskToForwardToCsaForm(false));
                    }}>
                        {t("widget.action.no")}
                    </StyledButton>
                </div>
            </div>
        </AskForwardToCsaModalStyles>
    );
};

export default AskForwardToCsaModal;
