// Sanitize that special characters of HTML tags cause XSS issue
import { BaseChannel } from '@sendbird/chat';
import { NodeNames, NodeTypes } from './const';
import { USER_MENTION_TEMP_CHAR } from '../../modules/GroupChannel/context/const';

/**
 * - Converts `<` and `>` characters to their HTML entities (`&#60;` and `&#62;`).
 * - All other characters (including special symbols, emojis, and non-English text) remain unchanged.
 */
export const sanitizeString = (str: string = ''): string => {
  if (!str) return '';
  return str.replace(/[<>]/g, (char) => (char === '<' ? '&#60;' : '&#62;'));
};

export const decodeSanitizedString = (str: string = ''): string => {
  if (!str) return '';
  return str.replace(/&#6[02];/g, (entity) => (entity === '&#60;' ? '<' : '>'));
};

export const escapeHtml = (str: string = ''): string => {
  if (!str) return '';
  return str.replace(/[&<>]/g, (char) => {
    if (char === '&') return '&amp;';
    return char === '<' ? '&lt;' : '&gt;';
  });
};

export const stripZeroWidthSpace = (str: string = ''): string => {
  if (!str) return '';
  return str.replace(/\u200B/g, '');
};

/**
 * NodeList cannot be used with Array methods
 * @param {NodeListOf<ChildNode>} childNodes
 * @returns Array of child nodes
 */
export const nodeListToArray = (childNodes?: Node['childNodes'] | null) => {
  return childNodes ? Array.from(childNodes) : [];
};

export function isChannelTypeSupportsMultipleFilesMessage(channel: BaseChannel) {
  return channel && channel.isGroupChannel?.() && !channel.isBroadcast && !channel.isSuper;
}

// Type guard: This function ensures that the node contains `innerText` and `dataset` properties
function isHTMLElement(node: ChildNode): node is HTMLElement {
  return node.nodeType === NodeTypes.ElementNode;
}

function isMentionLabel(node: ChildNode): node is HTMLElement {
  return isHTMLElement(node) && node.nodeName === NodeNames.Span && Boolean(node.dataset?.userid);
}

function isLastInLine(node: Node, line: Node): boolean {
  for (let current: Node | null = node; current && current !== line; current = current.parentNode) {
    let nextNode = current.nextSibling;
    while (nextNode?.nodeType === NodeTypes.TextNode && nextNode.textContent === '') {
      nextNode = nextNode.nextSibling;
    }
    if (nextNode) return false;
  }
  return true;
}

// eslint-disable-next-line no-undef
export function extractTextAndMentions(childNodes: NodeListOf<ChildNode>) {
  let messageText = '';
  let mentionTemplate = '';
  let isMentionedMessage = false;
  const mentionedUserIds: string[] = [];

  const appendText = (text: string) => {
    const visibleText = stripZeroWidthSpace(text);
    messageText += visibleText;
    mentionTemplate += visibleText;
  };
  const appendMention = (node: HTMLElement) => {
    const userid = node.dataset.userid ?? '';
    isMentionedMessage = true;
    mentionedUserIds.push(userid);
    messageText += stripZeroWidthSpace(node.innerText);
    mentionTemplate += `${USER_MENTION_TEMP_CHAR}{${userid}}`;
  };
  // eslint-disable-next-line no-undef
  const appendInline = (nodes: NodeListOf<ChildNode>, lineBreakFor: (br: HTMLElement) => string) => {
    nodes.forEach((node) => {
      if (isMentionLabel(node)) {
        appendMention(node);
      } else if (isHTMLElement(node) && node.nodeName === NodeNames.Br) {
        appendText(lineBreakFor(node));
      } else if (isHTMLElement(node)) {
        appendInline(node.childNodes, lineBreakFor);
      } else {
        appendText(node.textContent ?? '');
      }
    });
  };

  let hasPreviousNode = false;
  childNodes.forEach((node) => {
    if (isMentionLabel(node)) {
      appendMention(node);
    } else if (isHTMLElement(node) && node.nodeName === NodeNames.Br) {
      appendText('\n');
    } else if (isHTMLElement(node) && node.nodeName === NodeNames.Div) {
      if (hasPreviousNode) appendText('\n');
      appendInline(node.childNodes, (br) => (isLastInLine(br, node) ? '' : '\n'));
    } else if (isHTMLElement(node) && node.nodeName === NodeNames.Span) {
      appendInline(node.childNodes, () => '\n');
    } else if (isHTMLElement(node)) {
      appendInline(node.childNodes, () => '');
    } else {
      appendText(node.textContent ?? '');
    }
    if (node.nodeType !== NodeTypes.TextNode || node.textContent !== '') hasPreviousNode = true;
  });
  return { messageText, mentionTemplate, isMentionedMessage, mentionedUserIds };
}
