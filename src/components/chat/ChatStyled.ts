import styled, { css } from "styled-components";
import {colors, darkMode, fontChat, fontChatBold} from "../../styling/style_settings";

export const ChatStyles = styled.div<{isFullScreen?: boolean}>`
    .chatWrapper {
        z-index: 9999;
        position: fixed !important;
        transition: transform 250ms ease !important;
        margin: ${props => props.isFullScreen ? '0' : '1em'};
        right: 0;
        bottom: 0;
        top: ${props => props.isFullScreen ? '0' : 'auto'};
        left: ${props => props.isFullScreen ? '0' : 'auto'};
        width: ${props => props.isFullScreen ? '100vw' : 'auto'};
        height: ${props => props.isFullScreen ? '100vh' : 'auto'};
    }

    .chat-resize-handle {
        position: absolute !important;
        width: 14px;
        height: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: nwse-resize;
        z-index: 100;

        img {
            pointer-events: none;
            user-select: none;
            -webkit-user-drag: none;
        }
    }

    .sub-title {
      flex-shrink: 0;
      width: 100%;
      background-color: #F0F1F2;
      color: #003cff;
      padding: 0 12px;
      border-top: 5px solid #F0F1F2;
      border-bottom: 5px solid #F0F1F2;
      box-sizing: border-box;
      overflow-wrap: anywhere;
      font-size: 22px;
      text-align: center;
      font-family: "Aino Headline";
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }

    .emergency-notice {
      width: 100%;
      background-color: #ffffff;
      padding: 8px 12px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid #e5e5e5;
      box-shadow: 0 0.2px 0px rgba(0, 0, 0, 0.1);
    }

    .emergency-notice-icon {
      width: 1.4em;
      height: 1.4em;
      background-color: #003cff;
      border-radius: 50%;
      color: #ffffff;
      font-size: 2em;
      font-weight: bold;
      display: flex;
      align-items: flex-start;
      justify-content: center;
    }

    .emergency-notice-content {
      flex: 1;
      min-width: 0;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }

    .emergency-notice-text {
      color: #333333;
      font-size: 1.2em;
      line-height: 1.5;
      text-align: left;
      font-family: ${fontChat};
      overflow-wrap: anywhere;
      width: 100%;
    }

    .emergency-notice-text-collapsed {
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }

    .emergency-notice-text-expanded {
      overflow: visible;
      display: block;
    }

    .emergency-notice-text-measurement {
      position: absolute;
      top: 0;
      left: 0;
      visibility: hidden;
      pointer-events: none;
      z-index: -1;
    }

    .emergency-notice-read-more {
      border: none;
      background: none;
      padding: 0;
      color: #003cff;
      cursor: pointer;
      font-family: ${fontChatBold};
      font-size: 1em;
      line-height: 1.2;
      text-decoration: underline;
    }

    .emergency-notice-read-more {
      align-self: flex-start;
    }

    .chat-resize-handle-top-left {
        top: 11px;
        left: 10px;
    }

    @media screen and (max-width: 480px) {
        .chatWrapper {
            display: flex;
            margin: 0.5em;
            top: 0;
            left: 0;
            transition: all 250ms !important;
        }
    }

    .chat {
        display: flex;
        flex-direction: column;
        font-family: ${fontChat};
        background: #ffffff;
        box-shadow: 0 4px 4px ${colors.gray};
        height: ${props => props.isFullScreen ? '100vh' : '100%'};
        width: ${props => props.isFullScreen ? '100vw' : '100%'};
        border-radius: ${props => props.isFullScreen ? '0' : '8px'};
        font-size: 14px;
        line-height: 1.5;
        transition: none !important;

        b, strong {
            font-family: ${fontChatBold};
        }
    }

    .authenticated {
        box-shadow: 0 0 8px 2px #0078ff;
    }

    &.mobile-app .chat {
        border-radius: 0;

        .container,
        .byk_container {
            border-radius: 0;
        }

        ${darkMode(css`
            background: #1c1c1e;
            color: ${colors.white};

            .sub-title {
                background-color: #2c2c2e;
                border-color: #2c2c2e;
                color: ${colors.white};
            }

            .emergency-notice {
                background-color: #2c2c2e;
                border-bottom-color: #3a3a3c;
            }

            .emergency-notice-text {
                color: ${colors.white};
            }

            .emergency-notice-read-more {
                color: #6ea8ff;
            }

            dialog.content,
            .byk_content {
                background-color: #2c2c2e;
                color: ${colors.white};
                border-color: #48484a;
                box-shadow: none;
            }

            dialog .title,
            .byk_title,
            .form-header,
            .header,
            .downloadLink,
            dialog .button,
            .byk_content .button {
                color: ${colors.white};
            }

            .divider {
                background: #48484a;
            }

            .message.event {
                background-color: #2c2c2e;
                color: #d1d1d6;
            }

            input,
            textarea {
                background: transparent;
                color: ${colors.white};
                border-color: #6ea8ff;

                &::placeholder {
                    color: #8e8e93;
                }
            }

            .feedbackInput {
                background: #1c1c1e;
                border-color: #48484a;
            }

            .form-footer button,
            .buttons button,
            .downloadActions button {
                background-color: #2c2c2e;
                color: ${colors.white};

                &:hover {
                    background-color: #3a3a3c;
                }

                &[disabled] {
                    background-color: #2c2c2e;
                    color: #636366;
                }
            }
        `)}
    }

    @media screen and (max-width: 480px) {
        .chat {
            position: fixed;
            bottom: 0;
            right: 0;
            height: 100dvh;
            width: 100%;
        }
    }

    @media screen and (max-height: 480px) {
        .chatWrapper {
            display: flex;
            margin: 0;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            width: 100%;
            height: 100%;
        }
        .chat {
            position: fixed;
            top: 0;
            left: 0;
            height: 100dvh;
            width: 100%;
        }
    }
`
