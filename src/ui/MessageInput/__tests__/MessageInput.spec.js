import React from 'react';
import { render, renderHook, screen,fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import MessageInput from "../index";
import { useLocalization } from '../../../lib/LocalizationContext';
import useSendbird from '../../../lib/Sendbird/context/hooks/useSendbird';

const noop = () => {};

// to mock useSendbirdStateContext
vi.mock('../../../lib/Sendbird/context/hooks/useSendbird', async () => ({
  __esModule: true,
  default: vi.fn(),
  useSendbird: vi.fn(),
}));
vi.mock('../../../lib/LocalizationContext', async () => ({
  ...await vi.importActual('../../../lib/LocalizationContext'),
  useLocalization: vi.fn(),
}));

describe('ui/MessageInput', () => {
  /** Mocking necessary hooks */
  beforeEach(() => {
    const stateContextValue = {
      state: {
        config: {
          groupChannel: {
            enableDocument: true,
          }
        }
      }
    };
    const localeContextValue = {
      stringSet: {},
    };

    useSendbird.mockReturnValue(stateContextValue);
    useLocalization.mockReturnValue(localeContextValue);

    renderHook(() => useSendbird());
    renderHook(() => useLocalization());
  })

  describe('Dashboard enableDocument config', () => {
    it('should not render file upload icon if groupChannel.enableDocument: false', () => {
      const stateContextValue = {
        state: {
          config: {
            groupChannel: {
              enableDocument: false,
            }
          }
        }
      };

      useSendbird.mockReturnValue(stateContextValue);
      renderHook(() => useSendbird());

      const { container } = render(<MessageInput onSendMessage={noop} value=""  channel={{channelType: 'group'}} />);
      expect(
        container.getElementsByClassName('sendbird-message-input--attach').length
      ).toBe(0);
    });

    it('should not render file upload icon if openChannel.enableDocument: false', () => {
      const stateContextValue = {
        state: {
          config: {
            openChannel: {
              enableDocument: false,
            }
          }
        }
      };

      useSendbird.mockReturnValue(stateContextValue);
      renderHook(() => useSendbird());

      const { container } = render(<MessageInput onSendMessage={noop} value="" channel={{channelType: 'open'}} />);
      expect(
        container.getElementsByClassName('sendbird-message-input--attach').length
      ).toBe(0);
    });

    it('should not render file upload icon if openChannel.enableDocument: true', () => {
      const stateContextValue = {
        state: {
          config: {
            openChannel: {
              enableDocument: true,
            }
          }
        }
      };

      useSendbird.mockReturnValue(stateContextValue);
      renderHook(() => useSendbird());

      const { container } = render(<MessageInput onSendMessage={noop} value="" channel={{channelType: 'open'}} />);
      expect(
        container.getElementsByClassName('sendbird-message-input--attach').length
      ).toBe(1);
    });
  })

  it('should render upload icon if no text is present', () => {
    const { container } = render(<MessageInput onSendMessage={noop} value="" />);
    expect(
      container.getElementsByClassName('sendbird-message-input--send').length
    ).toBe(0);
    expect(
      container.getElementsByClassName('sendbird-message-input--attach').length
    ).toBe(1);
    expect(
      container.getElementsByClassName('sendbird-message-input--edit-action').length
    ).toBe(0);
  });

  it("should render upload icon even though only white spaces are present", () => {
    const { container } = render(
      <MessageInput onSendMessage={noop} value="   " />
    );
    expect(
      container.getElementsByClassName("sendbird-message-input--send").length
    ).toBe(0);
    expect(
      container.getElementsByClassName("sendbird-message-input--attach").length
    ).toBe(1);
    expect(
      container.getElementsByClassName("sendbird-message-input--edit-action")
        .length
    ).toBe(0);
  });

  it("should not render the placeholder text if only white spaces are present", async () => {
    const textRef = { current: { textContent: null } };
    const mockText = '   ';
    const { container, rerender } = render(<MessageInput ref={textRef} />);
    const input = screen.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, mockText);
    expect(input.textContent).toBe(mockText);

    await rerender(<MessageInput ref={textRef} />);
    expect(
      container.getElementsByClassName("sendbird-message-input--placeholder")
        .length
    ).toBe(0);
  });

  it("should render the placeholder text if there's no text in the input", async() => {
    const textRef = { current: { textContent: null } };
    const { container } = render(<MessageInput ref={textRef} />);

    expect(
      container.getElementsByClassName("sendbird-message-input--placeholder")
        .length
    ).toBe(1);
  });

  it('should call sendMessage with valid string', async () => {
    const onSendMessage = vi.fn();
    const textRef = { current: { innerText: null } };
    const mockText = 'Test Value';

    render(<MessageInput onSendMessage={onSendMessage} ref={textRef} />);

    const input = screen.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, mockText);
    expect(input.textContent).toBe(mockText);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSendMessage).toHaveBeenCalledWith({ mentionTemplate: '', message: mockText });
  });

  it('should call sendMessage with valid string; new lines included', async () => {
    const onSendMessage = vi.fn();
    const textRef = { current: { innerText: null } };
    const mockText = '        \nTest Value     \n';

    render(<MessageInput onSendMessage={onSendMessage} ref={textRef} />);

    const input = screen.getByRole('textbox');
    await userEvent.type(input, mockText);
    expect(input.textContent).toBe(mockText);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSendMessage).toHaveBeenCalledWith({ mentionTemplate: '', message: mockText });
  });

  it('should not call sendMessage with invalid string; only white spaces', async() => {
    const onSendMessage = vi.fn();
    const textRef = { current: { innerText: null } };
    const mockText = '    ';

    render(<MessageInput onSendMessage={onSendMessage} ref={textRef} />);
    
    const input = screen.getByRole('textbox');
    await userEvent.type(input, mockText);
    expect(input.textContent).toBe(mockText);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSendMessage).not.toHaveBeenCalledWith({ mentionTemplate: '', message: mockText });
  });

  it('should not call sendMessage with only zero-width spaces', () => {
    const onSendMessage = vi.fn();
    render(<MessageInput onSendMessage={onSendMessage} />);

    const input = screen.getByRole('textbox');
    input.textContent = '\u200B';

    fireEvent.input(input);
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSendMessage).not.toHaveBeenCalled();
  });
  
  it('should render send icon if text is present', async() => {
    const onSendMessage = vi.fn();
    const textRef = { current: { innerText: null } };
    const mockText = 'hello';

    const { container } = render(<MessageInput onSendMessage={onSendMessage} ref={textRef} />);
    
    const input = screen.getByRole('textbox');
    await userEvent.type(input, mockText);
    expect(input.textContent).toBe(mockText);

    expect(
      container.getElementsByClassName('sendbird-message-input-text-field').length
    ).toBe(1);
    expect(
      container.getElementsByClassName('sendbird-message-input--send').length
    ).toBe(1);
    expect(
      container.getElementsByClassName('sendbird-message-input--attach').length
    ).toBe(0);
    expect(
      container.getElementsByClassName('sendbird-message-input--edit-action').length
    ).toBe(0);
  });

  it('should display save/cancel button on edit mode', () => {
    const messageId = 'aaa';
    const { container } = render(<MessageInput onSendMessage={noop} isEdit message={{ messageId }} />);
    expect(
      container.getElementsByClassName('sendbird-message-input-text-field')[0].id
    ).toBe('sendbird-message-input-text-field' + messageId);
    expect(
      container.getElementsByClassName('sendbird-message-input--send').length
    ).toBe(0);
    expect(
      container.getElementsByClassName('sendbird-message-input--attach').length
    ).toBe(0);
    expect(
      container.getElementsByClassName('sendbird-message-input--edit-action').length
    ).toBe(1);
  });

  describe('typing indicator callbacks', () => {
    it('should call onStartTyping when input has text', () => {
      const onStartTyping = vi.fn();
      const onStopTyping = vi.fn();
      render(<MessageInput onSendMessage={noop} onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);

      const input = screen.getByRole('textbox');
      input.textContent = 'hello';
      fireEvent.input(input);

      expect(onStartTyping).toHaveBeenCalled();
      expect(onStopTyping).not.toHaveBeenCalled();
    });

    it('should call onStopTyping when input becomes empty after typing', () => {
      const onStartTyping = vi.fn();
      const onStopTyping = vi.fn();
      render(<MessageInput onSendMessage={noop} onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);

      const input = screen.getByRole('textbox');
      input.textContent = 'hello';
      fireEvent.input(input);
      input.textContent = '';
      fireEvent.input(input);

      expect(onStartTyping).toHaveBeenCalled();
      expect(onStopTyping).toHaveBeenCalledTimes(1);
    });

    it('should not call onStopTyping when input is empty without prior typing', () => {
      const onStartTyping = vi.fn();
      const onStopTyping = vi.fn();
      render(<MessageInput onSendMessage={noop} onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);

      const input = screen.getByRole('textbox');
      input.textContent = '';
      fireEvent.input(input);
      fireEvent.input(input);

      expect(onStartTyping).not.toHaveBeenCalled();
      expect(onStopTyping).not.toHaveBeenCalled();
    });

    it('should call onStopTyping only once when backspacing repeatedly on empty input', () => {
      const onStartTyping = vi.fn();
      const onStopTyping = vi.fn();
      render(<MessageInput onSendMessage={noop} onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);

      const input = screen.getByRole('textbox');
      input.textContent = 'hi';
      fireEvent.input(input);
      input.textContent = '';
      fireEvent.input(input);
      fireEvent.input(input);
      fireEvent.input(input);

      expect(onStopTyping).toHaveBeenCalledTimes(1);
    });

    it('should call onStopTyping when input becomes whitespace-only after typing', () => {
      const onStartTyping = vi.fn();
      const onStopTyping = vi.fn();
      render(<MessageInput onSendMessage={noop} onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);

      const input = screen.getByRole('textbox');
      input.textContent = 'hello';
      fireEvent.input(input);
      input.textContent = '   ';
      fireEvent.input(input);

      expect(onStopTyping).toHaveBeenCalledTimes(1);
    });

    it('should not call onStartTyping when input contains only whitespace', () => {
      const onStartTyping = vi.fn();
      const onStopTyping = vi.fn();
      render(<MessageInput onSendMessage={noop} onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);

      const input = screen.getByRole('textbox');
      input.textContent = '   ';
      fireEvent.input(input);

      expect(onStartTyping).not.toHaveBeenCalled();
      expect(onStopTyping).not.toHaveBeenCalled();
    });
  });
});

describe('MessageInput error handling', () => {
  beforeEach(() => {
    const stateContextValue = {
      state: {
        config: {
          groupChannel: {
            enableDocument: true,
          },
        },
        eventHandlers: {
          message: {
            onSendMessageFailed: vi.fn(),
            onUpdateMessageFailed: vi.fn(),
            onFileUploadFailed: vi.fn(),
          },
        },
      }
    };
    const localeContextValue = {
      stringSet: {},
    };

    useSendbird.mockReturnValue(stateContextValue);
    useLocalization.mockReturnValue(localeContextValue);

    renderHook(() => useSendbird());
    renderHook(() => useLocalization());
  });

  it('should call onSendMessageFailed when sendMessage throws an error by onKeyDown event', async () => {
    const mockErrorMessage = 'Send message failed';
    const onSendMessage = vi.fn(() => {
      throw new Error(mockErrorMessage);
    });
    const { state: { eventHandlers } } = useSendbird();
    const textRef = { current: { innerText: null } };
    const mockText = 'Test Value';

    render(<MessageInput onSendMessage={onSendMessage} ref={textRef} />);

    const input = screen.getByRole('textbox');
    await userEvent.type(input, mockText);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSendMessage).toThrow(mockErrorMessage);
    expect(eventHandlers.message.onSendMessageFailed).toHaveBeenCalled();
  });

  it('should call onSendMessageFailed when sendMessage throws an error by onClick event', async () => {
    const mockErrorMessage = 'Send message failed';
    const onSendMessage = vi.fn(() => {
      throw new Error(mockErrorMessage);
    });
    const { state: { eventHandlers } } = useSendbird();
    const textRef = { current: { innerText: null } };
    const mockText = 'Test Value';

    render(<MessageInput onSendMessage={onSendMessage} ref={textRef} />);

    const input = screen.getByRole('textbox');
    await userEvent.type(input, mockText);

    const sendIcon = document.getElementsByClassName('sendbird-message-input--send')[0];
    fireEvent.click(sendIcon);

    expect(onSendMessage).toThrow(mockErrorMessage);
    expect(eventHandlers.message.onSendMessageFailed).toHaveBeenCalled();
  });

  it('should call onUpdateMessageFailed when editMessage throws an error', async () => {
    const mockErrorMessage = 'Update message failed';
    const onUpdateMessage = vi.fn(() => {
      throw new Error(mockErrorMessage);
    });
    const { state: { eventHandlers } } = useSendbird();
    const messageId = 123;
    const textRef = { current: { innerText: null } };
    const mockText = 'Updated Text';

    render(
      <MessageInput
        isEdit
        message={{ messageId }}
        onUpdateMessage={onUpdateMessage}
        ref={textRef}
      />
    );

    const input = screen.getByRole('textbox');
    await userEvent.type(input, mockText);

    const editButton = document.getElementsByClassName('sendbird-message-input--edit-action__save')[0];

    fireEvent.click(editButton);

    expect(onUpdateMessage).toThrow(mockErrorMessage);
    expect(eventHandlers.message.onUpdateMessageFailed).toHaveBeenCalled();
  });

  it('should call onFileUploadFailed when file upload throws an error', async () => {
    const mockErrorMessage = 'File upload failed';
    const onFileUpload = vi.fn(() => {
      throw new Error(mockErrorMessage);
    });
    const { state: { eventHandlers } } = useSendbird();
    const file = new File(['dummy content'], 'example.txt', { type: 'text/plain' });

    render(<MessageInput onFileUpload={onFileUpload} />);

    const fileInput = document.getElementsByClassName('sendbird-message-input--attach-input')[0];

    fireEvent.change(fileInput, { currentTarget: { files: [file] } });

    expect(onFileUpload).toThrow(mockErrorMessage);
    expect(eventHandlers.message.onFileUploadFailed).toHaveBeenCalled();
  });
});

describe('MessageInput sendMessage (CLNP-6501)', () => {
  beforeEach(() => {
    const stateContextValue = {
      state: {
        config: {
          groupChannel: {
            enableDocument: true,
          },
        },
      },
    };
    const localeContextValue = {
      stringSet: {},
    };

    useSendbird.mockReturnValue(stateContextValue);
    useLocalization.mockReturnValue(localeContextValue);

    renderHook(() => useSendbird());
    renderHook(() => useLocalization());
  });

  // Cross-platform consumers (iOS/Android/SDK) receive the raw `message` field, so we
  // intentionally do NOT sanitize at send time. Display-side rendering escapes angle
  // brackets via React JSX. These tests pin the raw passthrough behavior.
  it('should keep message field raw on send (display layer escapes)', () => {
    const onSendMessage = vi.fn();

    render(<MessageInput onSendMessage={onSendMessage} />);

    const input = screen.getByRole('textbox');
    input.textContent = 'Hi <b>bold</b>';
    fireEvent.input(input);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSendMessage).toHaveBeenCalledTimes(1);
    const params = onSendMessage.mock.calls[0][0];
    expect(params.message).toBe('Hi <b>bold</b>');
    // No mention -> mentionTemplate stays empty.
    expect(params.mentionTemplate).toBe('');
  });

  it('should keep XSS-like payload raw in message field on send (display layer escapes)', () => {
    const onSendMessage = vi.fn();

    render(<MessageInput onSendMessage={onSendMessage} />);

    const input = screen.getByRole('textbox');
    input.textContent = '<img src=x onerror=alert(1)>';
    fireEvent.input(input);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSendMessage).toHaveBeenCalledTimes(1);
    const params = onSendMessage.mock.calls[0][0];
    expect(params.message).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('MessageInput editMessage sanitization (CLNP-6501)', () => {
  beforeEach(() => {
    const stateContextValue = {
      state: {
        config: {
          groupChannel: {
            enableDocument: true,
          },
        },
      },
    };
    const localeContextValue = {
      stringSet: {},
    };

    useSendbird.mockReturnValue(stateContextValue);
    useLocalization.mockReturnValue(localeContextValue);

    renderHook(() => useSendbird());
    renderHook(() => useLocalization());
  });

  const clickSave = () => {
    const editButton = document.getElementsByClassName('sendbird-message-input--edit-action__save')[0];
    fireEvent.click(editButton);
  };

  it('should keep message raw and sanitize mentionTemplate when editing without mentions', () => {
    const onUpdateMessage = vi.fn();
    const messageId = 123;

    render(
      <MessageInput
        isEdit
        message={{ messageId }}
        onUpdateMessage={onUpdateMessage}
      />,
    );

    const input = screen.getByRole('textbox');
    input.textContent = 'Hi <b>bold</b>';
    fireEvent.input(input);

    clickSave();

    expect(onUpdateMessage).toHaveBeenCalledTimes(1);
    const params = onUpdateMessage.mock.calls[0][0];
    expect(params.messageId).toBe(messageId);
    // message stays raw — display layer handles escaping.
    expect(params.message).toBe('Hi <b>bold</b>');
    // mentionTemplate is sanitized so mention-aware consumers cannot inject HTML.
    expect(params.mentionTemplate).toBe('Hi &#60;b&#62;bold&#60;/b&#62;');
    expect(params.mentionedUserIds).toEqual([]);
  });

  it('should sanitize XSS payload in mentionTemplate even when isMentionedMessage is false', () => {
    // Reviewer-reported scenario: original message had a mention, user removes
    // the mention leaving only a raw HTML payload.
    const onUpdateMessage = vi.fn();
    const messageId = 456;

    render(
      <MessageInput
        isEdit
        message={{ messageId }}
        onUpdateMessage={onUpdateMessage}
        isMentionEnabled
      />,
    );

    const input = screen.getByRole('textbox');
    input.textContent = 'Hi <img src=x onerror=alert(1)>';
    fireEvent.input(input);

    clickSave();

    expect(onUpdateMessage).toHaveBeenCalledTimes(1);
    const params = onUpdateMessage.mock.calls[0][0];
    // message stays raw — display layer handles escaping.
    expect(params.message).toBe('Hi <img src=x onerror=alert(1)>');
    // mentionTemplate is sanitized so mention-aware consumers cannot inject HTML.
    expect(params.mentionTemplate).not.toContain('<');
    expect(params.mentionTemplate).not.toContain('>');
    expect(params.mentionTemplate).toBe('Hi &#60;img src=x onerror=alert(1)&#62;');
    expect(params.mentionedUserIds).toEqual([]);
  });

  it('should return an empty mentionedUserIds array when isMentionEnabled is false', () => {
    const onUpdateMessage = vi.fn();
    const messageId = 789;

    render(
      <MessageInput
        isEdit
        message={{ messageId }}
        onUpdateMessage={onUpdateMessage}
        // isMentionEnabled is intentionally omitted (defaults to false)
      />,
    );

    const input = screen.getByRole('textbox');
    input.textContent = 'plain text';
    fireEvent.input(input);

    clickSave();

    expect(onUpdateMessage).toHaveBeenCalledTimes(1);
    expect(onUpdateMessage.mock.calls[0][0].mentionedUserIds).toEqual([]);
  });
});


describe('MessageInput paste (CLNP-8983)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.useFakeTimers();
    useSendbird.mockReturnValue({
      state: {
        config: {
          groupChannel: {
            enableDocument: true,
          },
        },
      },
    });
    useLocalization.mockReturnValue({ stringSet: {} });
  });

  const placeCaret = (node, offset) => {
    const range = document.createRange();
    range.setStart(node, offset);
    range.collapse(true);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  };

  const pasteText = (input, text, html = '') => {
    fireEvent.paste(input, {
      clipboardData: {
        getData: (type) => {
          if (type === 'text/html') return html;
          if (type === 'text' || type === 'text/plain') return text;
          return '';
        },
      },
    });
  };

  const sendPasted = ({ innerHTML = '', caret, text, html, channel }) => {
    const onSendMessage = vi.fn();
    render(<MessageInput onSendMessage={onSendMessage} channel={channel} />);
    const input = screen.getByRole('textbox');
    input.innerHTML = innerHTML;
    const [node, offset] = caret ? caret(input) : [input, input.childNodes.length];
    placeCaret(node, offset);
    pasteText(input, text, html);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSendMessage).toHaveBeenCalledTimes(1);
    return { input, params: onSendMessage.mock.calls[0][0] };
  };

  it('sends pasted angle brackets as they were copied', () => {
    const text = 'if (a < b && c > d) -> <3';
    const { params } = sendPasted({ text });
    expect(params.message).toBe(text);
  });

  it('keeps pasted markup as text instead of parsing it into elements', () => {
    const text = '<img src=x onerror=alert(1)>';
    const { input, params } = sendPasted({ text });
    expect(input.querySelector('img')).toBeNull();
    expect(params.message).toBe(text);
  });

  it('sends angle brackets from a paste that also carries HTML as they were copied', () => {
    const text = '<div class="x"> a > b';
    const html = '<meta charset="utf-8"><code>&lt;div class="x"&gt; a &gt; b</code>';
    const { params } = sendPasted({ text, html });
    expect(params.message).toBe(text);
  });

  it('saves angle brackets pasted into the edit input raw and keeps the mention template escaped', () => {
    const onUpdateMessage = vi.fn();
    render(<MessageInput isEdit message={{ messageId: 1 }} onUpdateMessage={onUpdateMessage} />);
    const input = screen.getByRole('textbox');
    input.textContent = 'edited';
    placeCaret(input.firstChild, input.firstChild.length);
    pasteText(input, ' <b>');

    fireEvent.click(document.getElementsByClassName('sendbird-message-input--edit-action__save')[0]);

    expect(onUpdateMessage).toHaveBeenCalledTimes(1);
    const params = onUpdateMessage.mock.calls[0][0];
    expect(params.message).toBe('edited <b>');
    expect(params.mentionTemplate).toBe('edited &#60;b&#62;');
  });

  it('drops the placeholder <br> of an emptied input when pasting before it', () => {
    const { input, params } = sendPasted({ innerHTML: '<br>', caret: (el) => [el, 0], text: 'pasted' });
    expect(params.message).toBe('pasted');
    expect(input.querySelector('br')).toBeNull();
  });

  it('drops the trailing newline left by Shift+Enter when pasting on the new line', () => {
    const { params } = sendPasted({ innerHTML: 'first\n\n', caret: (el) => [el.firstChild, 6], text: 'second' });
    expect(params.message).toBe('first\nsecond');
  });

  it('drops a trailing placeholder <br> after a <br> line break when pasting between them', () => {
    const { params } = sendPasted({ innerHTML: 'first<br><br>', caret: (el) => [el, 2], text: 'second' });
    expect(params.message).toBe('first\nsecond');
  });

  it('keeps a newline that has text after it', () => {
    const { params } = sendPasted({ innerHTML: 'first\nthird', caret: (el) => [el.firstChild, 5], text: ' pasted' });
    expect(params.message).toBe('first pasted\nthird');
  });

  it('keeps a <br> that has text after it', () => {
    const { params } = sendPasted({ innerHTML: 'first<br>third', caret: (el) => [el, 1], text: ' pasted' });
    expect(params.message).toBe('first pasted\nthird');
  });

  it('keeps the <br> that ends an empty line with text after it', () => {
    const { params } = sendPasted({ innerHTML: 'first<br><br>third', caret: (el) => [el, 2], text: 'second' });
    expect(params.message).toBe('first\nsecond\nthird');
  });

  it('keeps a blank line that follows the caret', () => {
    const { params } = sendPasted({ innerHTML: 'first\n\n\n', caret: (el) => [el.firstChild, 6], text: 'second' });
    expect(params.message).toBe('first\nsecond\n\n');
  });

  it('drops the trailing newline when an empty text node left by an earlier paste follows it', () => {
    const caret = (el) => {
      el.append('firsta\u200B', '\n', '\n', '');
      return [el.childNodes[2], 0];
    };
    const { params } = sendPasted({ caret, text: 'second' });
    expect(params.message).toBe('firsta\nsecond');
  });

  describe('into the edit input', () => {
    const savePastedEdit = ({ message, selection, text }) => {
      const onUpdateMessage = vi.fn();
      render(<MessageInput isEdit message={{ messageId: 1, message }} onUpdateMessage={onUpdateMessage} />);
      const input = screen.getByRole('textbox');
      const [start, end = start] = selection(input);
      const range = document.createRange();
      range.setStart(...start);
      range.setEnd(...end);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      pasteText(input, text);
      fireEvent.click(document.getElementsByClassName('sendbird-message-input--edit-action__save')[0]);
      expect(onUpdateMessage).toHaveBeenCalledTimes(1);
      return onUpdateMessage.mock.calls[0][0];
    };

    it('keeps the trailing newline of the message when pasting at the end of its text', () => {
      const params = savePastedEdit({ message: 'first\n', selection: (el) => [[el.firstChild, 5]], text: 'second' });
      expect(params.message).toBe('firstsecond\n');
    });

    it('keeps the trailing newline of the message when pasting over a selection', () => {
      const params = savePastedEdit({ message: 'first\n', selection: (el) => [[el.firstChild, 0], [el.firstChild, 5]], text: 'Z' });
      expect(params.message).toBe('Z\n');
    });

    it('drops the placeholder when pasting on the empty last line of the message', () => {
      const params = savePastedEdit({ message: 'first\n\n', selection: (el) => [[el.firstChild, 6]], text: 'second' });
      expect(params.message).toBe('first\nsecond');
    });
  });

  describe('with a mention, inserted by a browser that keeps the placeholder <br>', () => {
    const originalExecCommand = document.execCommand;
    let innerTextDescriptor;

    const channel = { isGroupChannel: () => true, members: [{ userId: 'u1', nickname: 'u1' }] };
    const text = 'hi @u1';
    const html = '<span class="sendbird-word">hi</span>'
      + '<span class="sendbird-word"><span class="sendbird-word__mention" data-userid="u1">@u1</span></span>';

    beforeEach(() => {
      innerTextDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
      Object.defineProperty(HTMLElement.prototype, 'innerText', {
        configurable: true,
        get() {
          return this.textContent;
        },
      });
      document.execCommand = vi.fn((command, showUI, value) => {
        const range = window.getSelection().getRangeAt(0);
        const fragment = range.createContextualFragment(value);
        const last = fragment.lastChild;
        range.insertNode(fragment);
        range.setStart(last, last.length);
        range.collapse(true);
        return true;
      });
    });

    afterEach(() => {
      document.execCommand = originalExecCommand;
      if (innerTextDescriptor) {
        Object.defineProperty(HTMLElement.prototype, 'innerText', innerTextDescriptor);
      } else {
        delete HTMLElement.prototype.innerText;
      }
    });

    it('drops the placeholder <br> of an emptied input', () => {
      const { input, params } = sendPasted({ innerHTML: '<br>', caret: (el) => [el, 0], text, html, channel });
      expect(document.execCommand).toHaveBeenCalledWith('insertHTML', false, expect.any(String));
      expect(input.querySelector('br')).toBeNull();
      expect(params.message).toBe('hi @u1 ');
      expect(params.mentionTemplate).toBe('hi @{u1} ');
    });

    it('keeps a <br> that has text after it', () => {
      const { params } = sendPasted({ innerHTML: 'first<br>third', caret: (el) => [el, 1], text, html, channel });
      expect(params.message).toBe('firsthi @u1 \nthird');
    });

    it('keeps a trailing newline when pasting at the end of a line', () => {
      const { params } = sendPasted({ innerHTML: 'first\n', caret: (el) => [el.firstChild, 5], text, html, channel });
      expect(params.message).toBe('firsthi @u1 \n');
    });
  });

  describe('over a selection that spans lines (CLNP-9133)', () => {
    const originalExecCommand = document.execCommand;
    let innerTextDescriptor;

    const channel = { isGroupChannel: () => true, members: [{ userId: 'u1', nickname: 'u1' }] };
    const mention = {
      text: 'hi @u1',
      html: '<span class="sendbird-word">hi</span>'
        + '<span class="sendbird-word"><span class="sendbird-word__mention" data-userid="u1">@u1</span></span>',
    };

    const select = ([startNode, startOffset], [endNode, endOffset]) => {
      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
    };

    const insertHTMLOverSelection = (value) => {
      const range = window.getSelection().getRangeAt(0);
      range.deleteContents();
      const fragment = range.createContextualFragment(value);
      const last = fragment.lastChild;
      range.insertNode(fragment);
      range.setStart(last, last.length);
      range.collapse(true);
    };

    const browserDeleteLeaves = (innerHTML, caret) => {
      document.execCommand = vi.fn((command, showUI, value) => {
        const input = screen.getByRole('textbox');
        if (command === 'delete') {
          input.innerHTML = innerHTML;
          placeCaret(...caret(input));
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        }
        if (command === 'insertHTML') {
          insertHTMLOverSelection(value);
          return true;
        }
        return false;
      });
    };

    const sendPastedOver = ({ innerHTML = '', selection, text, html, withChannel }) => {
      const onSendMessage = vi.fn();
      render(<MessageInput onSendMessage={onSendMessage} channel={withChannel ? channel : undefined} />);
      const input = screen.getByRole('textbox');
      input.innerHTML = innerHTML;
      select(...selection(input));
      pasteText(input, text, html);
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(onSendMessage).toHaveBeenCalledTimes(1);
      return onSendMessage.mock.calls[0][0];
    };

    beforeEach(() => {
      innerTextDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
      Object.defineProperty(HTMLElement.prototype, 'innerText', {
        configurable: true,
        get() {
          return this.textContent;
        },
      });
      document.execCommand = vi.fn((command, showUI, value) => {
        if (command !== 'insertHTML') return false;
        insertHTMLOverSelection(value);
        return true;
      });
    });

    afterEach(() => {
      document.execCommand = originalExecCommand;
      if (innerTextDescriptor) {
        Object.defineProperty(HTMLElement.prototype, 'innerText', innerTextDescriptor);
      } else {
        delete HTMLElement.prototype.innerText;
      }
    });

    describe('with lines the browser keeps in <div> blocks', () => {
      const twoLines = 'first<div>second</div>';
      const threeLines = 'first<div>second</div><div>third</div>';
      const inLine = (el, line) => el.childNodes[line].firstChild;

      it('lets the browser delete the selection, then drops the <br> it leaves', () => {
        browserDeleteLeaves('<br>', (el) => [el, 0]);
        const params = sendPastedOver({
          innerHTML: twoLines,
          selection: (el) => [[el.firstChild, 0], [inLine(el, 1), 6]],
          text: 'Z',
        });
        expect(document.execCommand).toHaveBeenCalledWith('delete');
        expect(params.message).toBe('Z');
      });

      it('joins the lines around the selection', () => {
        browserDeleteLeaves(
          'fi<span style="font-family: var(--sendbird-font-family-default);">rd</span>',
          (el) => [el.firstChild, 2],
        );
        const params = sendPastedOver({
          innerHTML: threeLines,
          selection: (el) => [[el.firstChild, 2], [inLine(el, 2), 3]],
          text: 'Z',
        });
        expect(params.message).toBe('fiZrd');
      });

      it('keeps the line the selection starts on', () => {
        browserDeleteLeaves('first<div><br></div>', (el) => [el.lastChild, 0]);
        const params = sendPastedOver({
          innerHTML: threeLines,
          selection: (el) => [[inLine(el, 1), 0], [inLine(el, 2), 5]],
          text: 'Z',
        });
        expect(params.message).toBe('first\nZ');
      });

      it('replaces every selected line with a pasted mention', () => {
        browserDeleteLeaves('<br>', (el) => [el, 0]);
        const params = sendPastedOver({
          innerHTML: twoLines,
          selection: (el) => [[el.firstChild, 0], [inLine(el, 1), 6]],
          ...mention,
          withChannel: true,
        });
        expect(params.message).toBe('hi @u1 ');
        expect(params.mentionTemplate).toBe('hi @{u1} ');
      });

      it('keeps a pasted mention on the line the selection starts on', () => {
        browserDeleteLeaves('first<div><br></div>', (el) => [el.lastChild, 0]);
        const params = sendPastedOver({
          innerHTML: threeLines,
          selection: (el) => [[inLine(el, 1), 0], [inLine(el, 2), 5]],
          ...mention,
          withChannel: true,
        });
        expect(params.message).toBe('first\nhi @u1 ');
        expect(params.mentionTemplate).toBe('first\nhi @{u1} ');
      });

      it.each([
        ['empties the input', twoLines, (el) => [[el.firstChild, 0], [inLine(el, 1), 6]], '<br>', (el) => [el, 0]],
        [
          'joins the lines',
          threeLines,
          (el) => [[el.firstChild, 2], [inLine(el, 2), 3]],
          'fi<span style="font-family: var(--sendbird-font-family-default);">rd</span>',
          (el) => [el.firstChild, 2],
        ],
      ])('reports no typing change when deleting the selection %s', (_, innerHTML, selection, leftHTML, caret) => {
        browserDeleteLeaves(leftHTML, caret);
        const onStartTyping = vi.fn();
        const onStopTyping = vi.fn();
        render(<MessageInput onStartTyping={onStartTyping} onStopTyping={onStopTyping} />);
        const input = screen.getByRole('textbox');
        input.innerHTML = innerHTML;
        fireEvent.input(input);
        select(...selection(input));
        pasteText(input, 'Z');
        expect(document.execCommand).toHaveBeenCalledWith('delete');
        expect(onStartTyping).toHaveBeenCalledTimes(1);
        expect(onStopTyping).not.toHaveBeenCalled();
      });
    });

    describe('with lines the browser keeps as newline text', () => {
      afterEach(() => {
        expect(document.execCommand).not.toHaveBeenCalledWith('delete');
      });

      it('drops the trailing newline when the paste replaces the lines before it', () => {
        const params = sendPastedOver({
          selection: (el) => {
            el.append('first', '\n', '\n');
            return [[el.childNodes[0], 0], [el.childNodes[1], 1]];
          },
          text: 'Z',
        });
        expect(params.message).toBe('Z');
      });

      it('drops the trailing newline when the paste replaces the last line with text', () => {
        const params = sendPastedOver({
          selection: (el) => {
            el.append('first', '\n', 'second', '\n', '\n');
            return [[el.childNodes[2], 0], [el.childNodes[3], 1]];
          },
          text: 'Z',
        });
        expect(params.message).toBe('first\nZ');
      });

      it('drops the trailing newline when a pasted mention replaces the lines before it', () => {
        const params = sendPastedOver({
          selection: (el) => {
            el.append('first', '\n', '\n');
            return [[el.childNodes[0], 0], [el.childNodes[1], 1]];
          },
          ...mention,
          withChannel: true,
        });
        expect(params.message).toBe('hi @u1 ');
      });

      it('keeps a blank line that follows the selection', () => {
        const params = sendPastedOver({
          selection: (el) => {
            el.append('first', '\n', '\n', '\n');
            return [[el.childNodes[0], 0], [el.childNodes[1], 1]];
          },
          text: 'Z',
        });
        expect(params.message).toBe('Z\n\n');
      });

      it('keeps the trailing newline when the selection starts inside a line', () => {
        const params = sendPastedOver({
          selection: (el) => {
            el.append('first', '\n', '\n');
            return [[el.childNodes[0], 2], [el.childNodes[1], 1]];
          },
          text: 'Z',
        });
        expect(params.message).toBe('fiZ\n');
      });

      it('keeps the trailing newline of the edited message when the selection ends inside a line', () => {
        const onUpdateMessage = vi.fn();
        render(<MessageInput isEdit message={{ messageId: 1, message: 'first\n' }} onUpdateMessage={onUpdateMessage} />);
        const input = screen.getByRole('textbox');
        placeCaret(input.firstChild, 5);
        pasteText(input, ' more');
        const [first, more] = input.childNodes;
        select([first, 0], [more, more.length]);
        pasteText(input, 'Z');
        fireEvent.click(document.getElementsByClassName('sendbird-message-input--edit-action__save')[0]);
        expect(onUpdateMessage).toHaveBeenCalledTimes(1);
        expect(onUpdateMessage.mock.calls[0][0].message).toBe('Z\n');
      });

      it.each([
        ['first\n\n', 0, 6, 'Z\n'],
        ['a\nb\n\n', 2, 4, 'a\nZ\n'],
      ])('keeps the newlines of the edited message %j when the selection ends at a line start', (message, start, end, expected) => {
        const onUpdateMessage = vi.fn();
        render(<MessageInput isEdit message={{ messageId: 1, message }} onUpdateMessage={onUpdateMessage} />);
        const input = screen.getByRole('textbox');
        select([input.firstChild, start], [input.firstChild, end]);
        pasteText(input, 'Z');
        fireEvent.click(document.getElementsByClassName('sendbird-message-input--edit-action__save')[0]);
        expect(onUpdateMessage).toHaveBeenCalledTimes(1);
        expect(onUpdateMessage.mock.calls[0][0].message).toBe(expected);
      });
    });
  });
});
