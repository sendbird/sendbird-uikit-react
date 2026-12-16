import jsdom from 'jsdom';
import {
  decodeSanitizedString,
  escapeHtml,
  extractTextAndMentions,
  nodeListToArray,
  sanitizeString,
  stripZeroWidthSpace,
} from '../utils';

describe('MessageInputUtils/nodeListToArray', () => {
  it('should convert node list to array', () => {
    const P_COUNT = 4;
    const dom = new jsdom.JSDOM(`
      <div>${Array(P_COUNT).fill(0).map(() => '<p></p>').join('')}
      </div>
    `);
    const nodes = nodeListToArray(dom.window.document.querySelectorAll('p'));
    expect(nodes.length).toEqual(4);
  });

  it('should return empty array if nodelist is null', () => {
    const nodes = nodeListToArray(null);
    expect(nodes.length).toBe(0);
  });

  it('should return empty array if nodelist is undefined', () => {
    const nodes = nodeListToArray(undefined);
    expect(nodes.length).toBe(0);
  });
});

describe('Utils/sanitizeString', () => {
  it('should encode special HTML characters', () => {
    const input = '<div>Hello & "world"!</div>';
    const expectedOutput = '&#60;div&#62;Hello & \"world\"!&#60;/div&#62;';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should encode non-English characters correctly', () => {
    const input = '안녕하세요';
    const expectedOutput = '안녕하세요';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should encode emojis as HTML entities', () => {
    const input = '🙂';
    const expectedOutput = '🙂';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should handle mixed content with HTML tags and non-English characters', () => {
    const input = '<p>안녕 & Hello 🙂</p>';
    const expectedOutput = '&#60;p&#62;안녕 & Hello 🙂&#60;/p&#62;';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should return an empty string if input is undefined', () => {
    expect(sanitizeString(undefined)).toBe('');
  });

  it('should return an empty string if input is null', () => {
    expect(sanitizeString(null as any)).toBe('');
  });

  it('should return an empty string if input is empty', () => {
    expect(sanitizeString('')).toBe('');
  });

  it('should encode spaces as non-breaking spaces', () => {
    const input = 'Hello world!'; // Note: The space here is a non-breaking space (U+00A0)
    const expectedOutput = 'Hello world!';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should not double encode already encoded HTML entities', () => {
    const input = '&#60;div&#62;Hello&#60;/div&#62;';
    const expectedOutput = '&#60;div&#62;Hello&#60;/div&#62;';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should handle long strings without performance issues', () => {
    const input = '<div>'.repeat(1000);
    const expectedOutput = '&#60;div&#62;'.repeat(1000);
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should handle mixed types of spaces', () => {
    const input = 'Hello\u0020world\u00A0!';
    const expectedOutput = 'Hello world !';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });

  it('should handle special Unicode control characters', () => {
    const input = 'Hello\u200BWorld'; // Zero-width space (U+200B)
    const expectedOutput = 'Hello\u200BWorld';
    expect(sanitizeString(input)).toBe(expectedOutput);
  });
});

describe('Utils/decodeSanitizedString', () => {
  it('should turn &#60; and &#62; back into < and >', () => {
    expect(decodeSanitizedString('a &#60; b &#62; c &#60;&#60;&#62;&#62;')).toBe('a < b > c <<>>');
  });

  it('should restore what sanitizeString encoded', () => {
    const input = '<p>안녕 & Hello 🙂</p> a<b>c';
    expect(decodeSanitizedString(sanitizeString(input))).toBe(input);
  });

  it('should leave every other & sequence as written', () => {
    const input = '&lt; &gt; &amp; &#38; &#600; &#60 &#x3C; ?a=1&region=us&param=2 Q&A';
    expect(decodeSanitizedString(input)).toBe(input);
  });

  it('should return an empty string for an empty or missing input', () => {
    expect(decodeSanitizedString('')).toBe('');
    expect(decodeSanitizedString(undefined)).toBe('');
    expect(decodeSanitizedString(null as any)).toBe('');
  });
});

describe('Utils/escapeHtml', () => {
  it('should escape &, < and >', () => {
    expect(escapeHtml('a < b > c & d')).toBe('a &lt; b &gt; c &amp; d');
  });

  it('should escape the & of a character reference so that it stays as written', () => {
    expect(escapeHtml('&#60; &lt; &region=us')).toBe('&amp;#60; &amp;lt; &amp;region=us');
  });

  it('should give back the original text when the result is parsed as HTML', () => {
    const input = '?a=1&region=us&param=2&current=3 &lt; &#60; <b>x</b> "q" \'s\' 안녕 🙂  ';
    const div = document.createElement('div');
    div.innerHTML = escapeHtml(input);
    expect(div.textContent).toBe(input);
    expect(div.children).toHaveLength(0);
  });

  it('should return an empty string for an empty or missing input', () => {
    expect(escapeHtml('')).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(null as any)).toBe('');
  });
});

describe('Utils/stripZeroWidthSpace', () => {
  it('should remove zero-width spaces', () => {
    const input = 'Hello\u200BWorld\u200B';
    expect(stripZeroWidthSpace(input)).toBe('HelloWorld');
  });

  it('should return an empty string if input is undefined', () => {
    expect(stripZeroWidthSpace(undefined)).toBe('');
  });
});

describe('Utils/extractTextAndMentions', () => {
  it('should remove zero-width spaces from extracted text', () => {
    const dom = new jsdom.JSDOM('<div id="root">Hello\u200BWorld\u200B</div>');
    const root = dom.window.document.getElementById('root');
    if (!root) throw new Error('root element not found');

    const result = extractTextAndMentions(root.childNodes);

    expect(result).toEqual({
      isMentionedMessage: false,
      mentionTemplate: 'HelloWorld',
      messageText: 'HelloWorld',
      mentionedUserIds: [],
    });
  });

  it('should collect userid from mention spans into mentionedUserIds', () => {
    const dom = new jsdom.JSDOM(
      '<div id="root">Hi <span data-userid="user-1">@Alice</span> and <span data-userid="user-2">@Bob</span></div>',
    );
    const root = dom.window.document.getElementById('root');
    if (!root) throw new Error('root element not found');

    const result = extractTextAndMentions(root.childNodes);

    expect(result.isMentionedMessage).toBe(true);
    expect(result.mentionedUserIds).toEqual(['user-1', 'user-2']);
  });

  it('should not include userid for spans without data-userid', () => {
    const dom = new jsdom.JSDOM('<div id="root">Hi <span>not a mention</span></div>');
    const root = dom.window.document.getElementById('root');
    if (!root) throw new Error('root element not found');

    const result = extractTextAndMentions(root.childNodes);

    expect(result.isMentionedMessage).toBe(false);
    expect(result.mentionedUserIds).toEqual([]);
  });

  it('should leave HTML-tag-like text in messageText/mentionTemplate raw (sanitize happens at the caller)', () => {
    // contentEditable can hold typed angle-bracket text as a plain text node.
    const dom = new jsdom.JSDOM('<div id="root">Hi &lt;b&gt;bold&lt;/b&gt;</div>');
    const root = dom.window.document.getElementById('root');
    if (!root) throw new Error('root element not found');

    const result = extractTextAndMentions(root.childNodes);

    expect(result.messageText).toBe('Hi <b>bold</b>');
    expect(result.mentionTemplate).toBe('Hi <b>bold</b>');
    expect(result.isMentionedMessage).toBe(false);
    expect(result.mentionedUserIds).toEqual([]);
  });
});

describe('Utils/extractTextAndMentions with nodes below the input (CLNP-9133)', () => {
  const extract = (html: string) => {
    const dom = new jsdom.JSDOM(`<div id="root">${html}</div>`);
    const root = dom.window.document.getElementById('root');
    if (!root) throw new Error('root element not found');
    return extractTextAndMentions(root.childNodes);
  };
  const mention = (userId: string, nickname: string) => `<span data-userid="${userId}" class="sendbird-mention-user-label">@${nickname}</span>`;

  it('keeps the text of a merged line wrapped in a styled span in the mention template', () => {
    const result = extract(`hello ${mention('user-1', 'Alice')}\u00A0world<span style="font-family: inherit;">next</span>`);

    expect(result.mentionTemplate).toBe('hello @{user-1}\u00A0worldnext');
    expect(result.mentionTemplate).not.toContain('@{}');
    expect(result.isMentionedMessage).toBe(true);
    expect(result.mentionedUserIds).toEqual(['user-1']);
  });

  it('keeps a mention that sits inside a line', () => {
    const result = extract(`hello\u00A0<div><br>${mention('user-1', 'Alice')}\u00A0x</div>`);

    expect(result.mentionTemplate).toBe('hello\u00A0\n\n@{user-1}\u00A0x');
    expect(result.isMentionedMessage).toBe(true);
    expect(result.mentionedUserIds).toEqual(['user-1']);
  });

  it('keeps a mention that sits inside a styled span', () => {
    const result = extract(`a<span style="font-family: inherit;">${mention('user-1', 'Alice')} b</span>`);

    expect(result.mentionTemplate).toBe('a@{user-1} b');
    expect(result.mentionedUserIds).toEqual(['user-1']);
  });

  it('collects mentions from the top level and from lines in order', () => {
    const result = extract(`${mention('user-1', 'Alice')} hi<div>and ${mention('user-2', 'Bob')}</div>`);

    expect(result.mentionTemplate).toBe('@{user-1} hi\nand @{user-2}');
    expect(result.mentionedUserIds).toEqual(['user-1', 'user-2']);
  });

  it('treats a styled span as text when there is no mention', () => {
    const result = extract('hello<span style="font-family: inherit;"> world</span>');

    expect(result).toEqual({
      messageText: 'hello world',
      mentionTemplate: 'hello world',
      isMentionedMessage: false,
      mentionedUserIds: [],
    });
  });

  it('treats a span with an empty data-userid as text', () => {
    const result = extract('a<span data-userid="">b</span>');

    expect(result.mentionTemplate).toBe('ab');
    expect(result.isMentionedMessage).toBe(false);
    expect(result.mentionedUserIds).toEqual([]);
  });

  it('still starts each line with one line break and keeps an empty line as one', () => {
    expect(extract('first<div>second</div><div><br></div><div>fourth\u200B</div>').messageText).toBe('first\nsecond\n\nfourth');
    expect(extract('first<br>second').messageText).toBe('first\nsecond');
  });

  it('reads a line break inside a line as a new line when something follows it', () => {
    expect(extract('first<div><br><div>second</div></div>').messageText).toBe('first\n\nsecond');
    expect(extract('a<div>b<br>c</div>').messageText).toBe('a\nb\nc');
    expect(extract('a<div><span>b<br></span>c</div>').messageText).toBe('a\nb\nc');
  });

  it('drops the line break that only ends a line', () => {
    expect(extract('a<div>b<br></div>').messageText).toBe('a\nb');
    expect(extract('a<div><b>b<br></b></div><div>c</div>').messageText).toBe('a\nb\nc');

    const dom = new jsdom.JSDOM('<div id="root">a<div>b<br></div></div>');
    const root = dom.window.document.getElementById('root');
    if (!root?.lastChild) throw new Error('line element not found');
    root.lastChild.appendChild(dom.window.document.createTextNode(''));

    expect(extractTextAndMentions(root.childNodes).messageText).toBe('a\nb');
  });

  it('starts no line break before a line that begins the input', () => {
    expect(extract('<div>X</div>').messageText).toBe('X');
    expect(extract('<div>X</div><div>Y</div>').messageText).toBe('X\nY');
    expect(extract(`<div>${mention('user-1', 'Alice')} x</div>`).mentionTemplate).toBe('@{user-1} x');
  });

  it('treats a line after an empty text node as the first line', () => {
    const dom = new jsdom.JSDOM('<div id="root"><div>X</div></div>');
    const root = dom.window.document.getElementById('root');
    if (!root) throw new Error('root element not found');
    root.prepend(dom.window.document.createTextNode(''));

    expect(extractTextAndMentions(root.childNodes).messageText).toBe('X');
  });

  it('keeps empty lines at the start of the input', () => {
    expect(extract('<div><br></div><div>X</div>').messageText).toBe('\nX');
    expect(extract('<div><br></div><div><br></div><div>X</div>').messageText).toBe('\n\nX');
  });
});
