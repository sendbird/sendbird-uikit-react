# Upgrade and migration

Treat an SDK upgrade and a legacy channel-module migration as two separate changes. Upgrade first with pinned versions and published subpath imports, check the same app code still behaves the same, then move from `Channel`/`ChannelList` to `GroupChannel`/`GroupChannelList`.

## Run it

From `samples/customization-recipes`, run `npm ci` and `npm run dev`, then open `http://127.0.0.1:5173/upgrade-and-migration/`.

Click the **Upgrade Lab** channel preview, toggle the heart twice, then type a draft and send it with the stock composer. **Latest local action** shows the last call that reached the fixture.

## 1. Upgrade the dependency

1. In your existing app, install exact versions with the package manager and lockfile it already uses, for example `npm install --save-exact @sendbird/uikit-react@3.20.1 @sendbird/chat@4.22.17`. Keep the router, sign-in, layout and build setup. [Installation](https://sendbird.com/docs/chat/uikit/v3/react/essentials/installation) · [Integrate with an existing app](https://sendbird.com/docs/chat/uikit/v3/react/tutorial/integrate-with-existing-app)
2. Import `@sendbird/uikit-react/dist/index.css` once at your global CSS entry. In a Next.js App Router app, render the chat from a Client Component. [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
3. Import only the package's published subpaths, as in [integration.tsx](integration.tsx). For example, `MessageBody` is a named export of `@sendbird/uikit-react/ui/MessageContent`; there is no `ui/MessageBody` entry point.
4. Commit the dependency and lockfile change alone, then re-run your chat checks: channel preview selection, stock message rendering, reactions and send.

To compare two pins with this package, install the other pair with `--save-exact`, then run `npm run smoke`, which builds the sample first. The smoke test fails if the installed versions differ from `package.json` or UIKit resolves a different Chat SDK version. Choose a Chat SDK pin within UIKit’s supported range to avoid a separate nested version.

## 2. Migrate legacy channel modules

| Legacy entry point | Replacement | Retest |
| --- | --- | --- |
| `@sendbird/uikit-react/Channel`, `Channel/context` | `@sendbird/uikit-react/GroupChannel`, `GroupChannel/context` | Provider scope, `useGroupChannel`, pagination, scroll position, send and retry |
| `@sendbird/uikit-react/ChannelList`, `ChannelList/context` | `@sendbird/uikit-react/GroupChannelList`, `GroupChannelList/context` | Selection, preview, unread count, ordering and filters |
| A custom message view through `renderMessage` | `GroupChannel` still supports `renderMessage`, but it now renders the whole message item: wrap custom children in `GroupChannel/components/Message`. For content-only changes, use `renderMessageContent` with `MessageContent`. | Sender, body, timestamp, reactions, menu, quotes and attachments |

If you use the all-in-one `App` and still need the legacy modules during the transition, `enableLegacyChannelModules` keeps them. When you move custom send code, use `sendUserMessage(params)` and `updateUserMessage(messageId, params)`. Both actions return promises. [Repository migration notes](../../../MIGRATION_COLLECTION.md#migrate-channel-to-groupchannel) · [GroupChannel migration guide](https://sendbird.com/docs/chat/uikit/v3/react/miscellaneous/group-channel-migration-guide)

## Public API

[integration.tsx](integration.tsx) shows the migrated composition using `SendbirdProvider`, `GroupChannelList` and `GroupChannel`. It imports the companion [like.css](like.css) for the chat layout and reaction button. The `renderMessageContent` callback forwards props to `MessageContent` and replaces only `renderEmojiReactions`. `ExistingAppChat` uses your Sendbird application ID and the signed-in user's ID and access token.

The panels stay side by side in UIKit desktop mode. Pass your provider's `breakpoint` to stack the panels when UIKit enters mobile mode. The mobile Back button returns to the list and shows the previous channel’s unread badge when it has one. Widen the viewport into desktop mode to reopen the previous channel if it is still in the list. Try `?wrapper&breakpoint=768px` in the demo.

To translate the Like button’s accessible name, set `FEEDBACK_LIKE` in the provider’s `stringSet`. The name includes the current count.

Register `like` in your application's emoji set or use a key you already registered. The button replaces the reaction row only when `like` is the sole reaction and UIKit supplies `toggleReaction`. It omits the stock add-reaction picker, the desktop tooltip and mobile long-press sheet for reacted members, and the filter check that can show "Add reaction failed" for an emoji outside the categories allowed by `filterEmojiCategoryIds`. Messages with no reaction, another key or mixed reactions keep UIKit's default behavior.

## What the smoke test checks

Before the browser runs, the smoke test asserts that every `@sendbird/*` import in these recipes is in the installed package's `exports` map, that the legacy `Channel`, `ChannelList`, their `context` subpaths and `App` are still published, that `ui/MessageBody` is not, and that the installed versions match the pins. At 1280px and 390px against the production build: the stock preview, body and timestamp render, the Like button adds and removes through `toggleReaction`, mixed and heart-only reactions keep the stock row, the stock preview selects, and the stock composer sends the draft.

[fixture.tsx](fixture.tsx) records reactions, selection and send locally. A separate synthetic SDK session mounts `ExistingAppChat` and checks that a draft sends once to the selected channel. The mounted recipe keeps two columns in desktop mode at both widths, and at 700px with a 768px breakpoint it stacks the panels and lets the user return to the list. The smoke test checks that the previous channel shows its unread count after mobile Back. On resize, it checks that desktop restores that channel if it is still present and selects a remaining channel if the user left it from the mobile list. Authentication and persistence require a live test app.

[Customization](https://sendbird.com/docs/chat/uikit/v3/react/customization) · [Reactions](https://sendbird.com/docs/chat/uikit/v3/react/features/reactions)
