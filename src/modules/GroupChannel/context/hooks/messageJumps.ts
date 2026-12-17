export type JumpMessage = {
  messageId: number;
  createdAt: number;
};

export type MessageJumpApiResult = {
  error: Error | null;
  messages: readonly JumpMessage[];
};

export type PendingMessageJump = {
  onApiResult: (result: MessageJumpApiResult) => void;
};

export const pendingMessageJumps = new WeakMap<object, PendingMessageJump>();
