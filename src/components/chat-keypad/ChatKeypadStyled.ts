import styled, { css } from "styled-components";
import { colors, darkMode } from "../../styling/style_settings";

export const ChatKeypadStyled = styled.div`
  .keypad {
    box-sizing: content-box;
    display: flex;
    align-items: center;
    height: 50px;
    bottom: 0 !important;
    padding: 5px;

    &.disabled {
      pointer-events: none;
      user-select: none;

      path {
        stroke: #575a5d;
      }
    }

    .input {
      box-sizing: content-box;
      display: inline-flex;
      justify-content: center;
      align-items: center;
      margin: 1em 0.5em 2em 1em;
      flex: 1;
      border: 0;
      outline: none;
      border-bottom: 1px solid ${colors.primary};
      border-radius: 0;
      padding-bottom: 2px;
      resize: none;
      overflow: visible;
      overscroll-behavior: contain;
      color: inherit;
      font: inherit;
      line-height: 1.5;
      height: auto;
      max-height: 5.6em;

      &::placeholder {
        color: ${colors.placeholderGray};
      }

      &:disabled {
        pointer-events: none;
        user-select: none;
        background-color: transparent;
        border-bottom: 1px solid ${colors.placeholderGray};
      }
    }

    .button {
      cursor: pointer;
      width: 32px;
      height: 32px;
      display: flex;
      justify-content: center;
      background-color: transparent;
      border: none;
      align-items: center;
      margin: 0;

      &:focus {
        outline: 2px solid ${colors.focusDark};
        border-radius: 1px;
      }
    }
  }

  .three_lines {
    margin-bottom: 5px;
  }

  .four_lines {
    margin-bottom: 10px;
  }

  .button_cancelUpload {
    background: #003cff;
    width: 32px;
    height: 32px;
    cursor: pointer;
  }

  @media screen and (max-width: 480px) {
    .input {
      /* Font size should be at least 16px to prevent zoom on input focus on iOS */
      /* https://stackoverflow.com/questions/2989263 */
      font-size: 16px !important;
    }
  }

  .keypad.mobile-app {
    height: auto;
    padding: 8px 15px;
    background: ${colors.white};
    gap: 8px;

    .input {
      margin: 0;
      padding: 8px 14px;
      background: ${colors.white};
      border: 1px solid ${colors.hellamaa};
      border-radius: 20px;
      max-height: 5.6em;

      &:disabled {
        background: ${colors.white};
        border: 1px solid ${colors.hellamaa};
      }
    }

    .button {
      flex-shrink: 0;
      width: 55px;
      height: 55px;

      img {
        width: 100%;
        height: 100%;
      }
    }

    ${darkMode(css`
      background: #1c1c1e;

      .input {
        background: #1c1c1e;
        border: 1px solid #48484a;
        color: ${colors.white};

        &::placeholder {
          color: #8e8e93;
        }

        &:disabled {
          background: #1c1c1e;
        }
      }
    `)}
  }
`;
