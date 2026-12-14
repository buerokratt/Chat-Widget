import React from 'react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore, EnhancedStore } from '@reduxjs/toolkit';
import { act, fireEvent, screen } from '@testing-library/react';
import { render } from '../../utils/test-utils';
import ChatKeyPad from './chat-keypad';
import { waitForRequest } from '../../mocks/server';
import { CHAT_STATUS, RUUTER_ENDPOINTS } from '../../constants';
import ChatService from '../../services/chat-service';
import chatReducer, { setChat } from '../../slices/chat-slice';
import widgetReducer from '../../slices/widget-slice';
import { Chat } from '../../model/chat-model';
import KeypadErrorMessage from './keypad-error-message';

let store: EnhancedStore;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (str: string) => str,
    i18n: { language: 'et' },
  }),
}));

function createTestStore() {
  return configureStore({
    reducer: {
      chat: chatReducer,
    },
  });
}

describe('Keypad', () => {
  beforeEach(() => {
    store = createTestStore();
  });

  describe('chat-scoped typing events', () => {
    let sendPreview: jest.SpyInstance;
    const chat = { chatId: '1', chatStatus: CHAT_STATUS.OPEN, customerSupportId: 'agent-1', messages: [], messageQueue: [] };

    beforeEach(() => {
      jest.useFakeTimers();
      sendPreview = jest.spyOn(ChatService, 'sendMessagePreview').mockResolvedValue();
    });
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('sends immediately on input change, then waits for a pause', () => {
      render(<ChatKeyPad />, { preloadedState: { chat } });
      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'pasted text' } });
      expect(sendPreview).toHaveBeenCalledTimes(1);
      expect(sendPreview).toHaveBeenCalledWith(expect.objectContaining({ chatId: '1', content: '' }));
      act(() => { jest.advanceTimersByTime(200); });
      fireEvent.change(input, { target: { value: 'more text' } });
      act(() => { jest.advanceTimersByTime(500); });
      expect(sendPreview).toHaveBeenCalledTimes(1);
      fireEvent.change(input, { target: { value: 'more text!' } });
      expect(sendPreview).toHaveBeenCalledTimes(2);
    });

    it('resets after clearing or sending without emitting a delayed event', () => {
      jest.spyOn(ChatService, 'sendNewMessage').mockResolvedValue({ _id: 'id' });
      render(<ChatKeyPad />, { preloadedState: { chat } });
      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'first' } });
      fireEvent.change(input, { target: { value: '' } });
      act(() => { jest.advanceTimersByTime(1000); });
      expect(sendPreview).toHaveBeenCalledTimes(1);
      fireEvent.change(input, { target: { value: 'second' } });
      fireEvent.click(screen.getByRole('button', { name: 'keypad.button.label' }));
      fireEvent.change(input, { target: { value: 'third' } });
      expect(sendPreview).toHaveBeenCalledTimes(3);
    });

    it.each([
      { ...chat, chatId: '' },
      { ...chat, customerSupportId: '' },
      { ...chat, customerSupportId: 'chatbot' },
      { ...chat, chatStatus: CHAT_STATUS.ENDED },
    ])('does not send for an ineligible chat', (chatState) => {
      render(<ChatKeyPad />, { preloadedState: { chat: chatState } });
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'text' } });
      act(() => { jest.advanceTimersByTime(1000); });
      expect(sendPreview).not.toHaveBeenCalled();
    });
  });

  it('clears input after pressing enter', () => {
    render(<ChatKeyPad />);
    const input = screen.getByRole('button') as HTMLInputElement;
    userEvent.type(input, 'Hello!{enter}');
    expect(input.value).toBeFalsy();
  });

  it('sends new message request when chatId is present', async () => {
    const preloadedState = { chat: { chatId: '1', messages: [], messageQueue: [] } };
    const message = 'I need help!';
    render(<ChatKeyPad />, { preloadedState });
    const input = screen.getByRole('textbox') as HTMLInputElement;
    const pendingSendNewMessage = waitForRequest('POST', RUUTER_ENDPOINTS.POST_MESSAGE);
    userEvent.type(input, `${message}{enter}`);
    const request = await pendingSendNewMessage;
    expect(request.body.content).toBe(message);
  });

  it('clears unsent input when the chat is ended', () => {
    const preloadedState = { chat: { chatId: '1', chatStatus: 'OPEN', messages: [], messageQueue: [] } };
    const testStore = configureStore({ reducer: { chat: chatReducer, widget: widgetReducer }, preloadedState } as any);
    render(<ChatKeyPad />, { preloadedState, store: testStore as any });
    const input = screen.getByRole('textbox') as HTMLInputElement;
    userEvent.type(input, 'Unsent message');
    expect(input.value).toBe('Unsent message');
    act(() => {
      testStore.dispatch(setChat({ status: 'ENDED' } as Chat));
    });
    expect(input.value).toBe('');
  });

  it('keypad error message returns empty string no children', () => {
    const testMessage = '';
    const { container } = render(
      <Provider store={store}>
        <KeypadErrorMessage>{testMessage}</KeypadErrorMessage>
      </Provider>,
    );
    expect(container.childNodes.length).toEqual(0);
  });

  it('keypad error message value when given children', () => {
    const testMessage = 'Error message';
    render(
      <Provider store={store}>
        <KeypadErrorMessage>{testMessage}</KeypadErrorMessage>
      </Provider>,
    );
    screen.getByText(testMessage);
  });
});
