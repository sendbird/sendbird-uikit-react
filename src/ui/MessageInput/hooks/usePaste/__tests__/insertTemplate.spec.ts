import { insertTemplateToDOM } from '../insertTemplate';

describe('usePaste/insertTemplateToDOM (CLNP-9134)', () => {
  const originalExecCommand = document.execCommand;
  let insertedHtml: string;

  beforeEach(() => {
    insertedHtml = '';
    document.execCommand = vi.fn((command: string, _?: boolean, value?: string) => {
      if (command === 'insertHTML') insertedHtml = value ?? '';
      return true;
    });
  });

  afterEach(() => {
    document.execCommand = originalExecCommand;
  });

  const parseInserted = () => {
    const div = document.createElement('div');
    div.innerHTML = insertedHtml;
    return div;
  };

  it('should insert pasted text with & sequences and tags as written', () => {
    insertTemplateToDOM([
      { text: '?a=1&region=us&param=2' },
      { text: '&lt; &#60;' },
      { text: '<b>x</b>' },
    ]);

    const inserted = parseInserted();
    expect(inserted.textContent).toBe('?a=1&region=us&param=2 &lt; &#60; <b>x</b> ');
    expect(inserted.querySelector('b')).toBeNull();
  });

  it('should insert a mention as a mention label next to the pasted text', () => {
    insertTemplateToDOM([
      { text: '@Alice', userId: 'alice' },
      { text: 'a < b &region=us' },
    ]);

    const inserted = parseInserted();
    const label = inserted.querySelector('[data-userid="alice"]');
    expect(label?.textContent).toBe('@Alice');
    expect(inserted.textContent).toBe('@Alice a < b &region=us ');
  });
});
