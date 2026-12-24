export type PendingMessageJump = {
  onApiResult: () => void;
};

export const pendingMessageJumps = new WeakMap<object, PendingMessageJump>();
