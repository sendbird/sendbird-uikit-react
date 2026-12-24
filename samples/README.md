# Sendbird UIKit for React samples

![Platform](https://img.shields.io/badge/platform-JAVASCRIPT-orange.svg)
![Languages](https://img.shields.io/badge/language-JAVASCRIPT-orange.svg)
[![npm](https://img.shields.io/npm/v/sendbird.svg?style=popout&colorB=red)](https://www.npmjs.com/package/sendbird)

Sendbird UIKit for React is a development kit with an user interface that enables an easy and fast integration of standard chat features into new or existing client apps.

# Table of Contents
1. [Sendbird UIKit for React Samples](#sendbird-uikit-for-react-samples)
   1. [More about Sendbird UIKit for React](#more-about-sendbird-uikit-for-react)
2. [UIKit Components and Ways to Customize](#uikit-components-and-ways-to-customize)
3. [Before Getting Started](#before-getting-started)
   1. [Requirements](#requirements)
   2. [Create test users and access tokens](#create-test-users-and-access-tokens)
   3. [Implement Chat with App Component](#implement-chat-with-app-component)
   4. [Import Components to Customize UIKit](#import-components-to-customize-uikit)
   5. [Referring to StackBlitz](#referring-to-stackblitz)
4. [Getting Started](#getting-started)
   1. [Message Item](#message-item)
   2. [Message list params](#message-list-params)
   3. [Message params](#message-params)
   4. [Chat header](#chat-header)
   5. [Message input](#message-input)
   6. [Channel preview item](#channel-preview-item)
   7. [Channel list query](#channel-list-query)
   8. [Channel params](#channel-params)
5. [UIKit Configuration Samples](#uikit-configuration-samples)
6. [Customization Recipes](#customization-recipes)

### More about Sendbird UIKit for React

Find out more about Sendbird UIKit for React at [UIKit for React doc](https://sendbird.com/docs/uikit/v3/react/overview). If you need any help in resolving any issues or have questions, visit [our community](https://community.sendbird.com).

<br />

> Some default attributes of Sendbird's application have been changed, so you might have to check below.
> <br /><br />allow_user_list_from_sdk: off
> <br />allow_user_update_from_sdk: on
> <br />allow_open_channel_create_from_sdk: on
> <br />allow_group_channel_create_from_sdk: on
> <br /><br />To use an API that is off, turn on its option in the dashboard. The samples don't need the user list, because they show the users in `TEST_USERS`. See [Create test users and access tokens](#create-test-users-and-access-tokens).

<br />

## UIKit components and ways to customize

These samples are here to help you better understand UIKit for React by going over the core components and ways to customize. On each core component sample, there is an attached [StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/base-app?file=src%2FApp.jsx) link in which you can see the sample codes and alter them to see how the changes are rendered.

<br />

## Before getting started

This section shows you what you need for testing Sendbird UIKit sample app for React sample app.

### Requirements

The minimum requirements for UIKit for React are:

- React 16.8.0+
- React DOM 16.8.0+
- @sendbird/chat v4
- css-vars-ponyfill 2.3.2
- date-fns 2.16.1

### Create test users and access tokens
The samples log in with a user ID and an access token. Use the [Sendbird CLI](https://tools.docs.sendbird.com/readme/quickstart) 0.7.0 or later, which requires Node.js 22.23.4+ (22.x) or 24.22.1+ (24.x), to create three test users with an access token. In `sendbird setup`, select the application you use for the samples and save it as the default.

```bash
npm install -g @sendbird/cli@latest
sendbird setup
sendbird chat user create --user-id sample-user-1 --nickname "Sample User 1" --profile-url "" --issue-access-token true --secret-output ~/sample-user-1.json --yes
sendbird chat user create --user-id sample-user-2 --nickname "Sample User 2" --profile-url "" --issue-access-token true --secret-output ~/sample-user-2.json --yes
sendbird chat user create --user-id sample-user-3 --nickname "Sample User 3" --profile-url "" --issue-access-token true --secret-output ~/sample-user-3.json --yes
```

Each command saves the user to a new file in your home directory. Open the file, and use the `access_token` value to log in.

The group channel samples show the users in `TEST_USERS` in `src/const.js` (`src/const.ts` in the TypeScript samples) when you create a channel or invite members. If you create users with other IDs, change `TEST_USERS` to match.

To get a token for an existing user, run the following command. It replaces the user's current token. The output file must not exist yet, so use a new file name each time.

```bash
sendbird chat user token issue --id USER_ID --secret-output ~/USER_ID-token.json --yes
```

The samples keep the access token only in memory, so enter it again each time you reload the page or open another sample. Don't put an access token in source code, `.env` files, or URLs.

The [customization recipes](./customization-recipes) use local data, so they don't need users or access tokens.

### Implement Chat with App component

The `App` component is a collection of all UIKit components you need to implement chat. This is included in all core component samples, so be sure to set your own `APP_ID` in `const.js` in each sample, and log in with a user ID and an access token. On the [StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/base-app?file=src%2FApp.jsx) link, you will see that the `App` component gets `APP_ID` from `const.js`, and the user ID, nickname, and access token from the login form.

Try setting your own by downloading the Sendbird sample.

```javascript
import SendbirdApp from '@sendbird/uikit-react/App';
```

### Import components to customize UIKit

Here is a list of the essential components that you need to import before you start customizing chat. Note that the names of the components are changed as shown in the code below.

Try [importing components on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/customized-app).

```javascript
import SBConversation from '@sendbird/uikit-react/GroupChannel';
import SBChannelList from '@sendbird/uikit-react/GroupChannelList';
import SBChannelSettings from '@sendbird/uikit-react/ChannelSettings';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
```

### Referring to StackBlitz

Each StackBlitz sample from [Message item](#message-item) to [Channel params](#channel-params) has `App.jsx` and `CustomizedApp.jsx` which operate based on the imported `const.js`. StackBlitz is a code editor that provides an instant live preview. The preview has two buttons placed at the top center. The left button shows the default behavior, and the right button applies the customization in `CustomizedApp.jsx`. Any changes you make there are applied and rendered on the live preview.

The source of each sample is in [`customization-basics`](./customization-basics). Set your own `APP_ID` in `src/const.js` and [create test users and access tokens](#create-test-users-and-access-tokens) before you try a sample; the preview shows a reminder until you do.

If you would like to get a deeper understanding of how StackBlitz works, refer to **CustomizedMessageItems**, **CustomizedHeader**, **CustomizedMessageInput**, and **CustomizedChannelPreviewItem** which you can find on corresponding StackBlitz samples.

<br />

## Getting Started

This section explains what you need to know before testing the sample app.

### Message item

The **renderMessage** is a `ReactElement` prop in the **<GroupChannel />** component which you can use to customize `message` by setting a function. The function receives an object whose **message** represents an already sent or received message of a `BaseMessage` object. To update or delete the message, `CustomizedMessageItem` uses `updateUserMessage` and `deleteMessage` from `useGroupChannelContext()`, so the `onBeforeUpdateUserMessage` handler set on **<GroupChannel />** runs.

Try your [message item on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/message-item).

```javascript
<GroupChannel
  renderMessage={({ message }) => (
    <CustomizedMessageItem message={message} />
  )}
>
```

> Note: You can try making your own customized message item by using `<CustomizedMessageItem />` on the StackBlitz sample.

### Message list params

The **messageListQueryParams** is an `object` prop in the `<GroupChannel/>` component which you can use to retrieve a list of messages by specifying the properties of `MessageCollectionParams` and `MessageFilterParams`.

Try your [message list params on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/message-list-params).

> Note: On StackBlitz preview, only the messages you sent will be displayed.

```javascript
// Pass arguments in JSON data input format to the query instance.
const queryParams = useMemo(() => ({
  // use object json type input, don't create sendbird query instance
  // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_groupChannel.MessageCollectionParams.html
  // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_groupChannel.MessageFilterParams.html
  senderUserIdsFilter: [config.userId], // const { config } = useSendbirdStateContext();
  prevResultLimit: 30,
}), []);

<GroupChannel messageListQueryParams={queryParams} />;
```

### Message params

The **onBeforeSendUserMessage**, **onBeforeSendFileMessage**, and **onBeforeUpdateUserMessage** are `callback function` props in the **<GroupChannel />** component. Each one receives the params of the message about to be sent or updated, as a `UserMessageCreateParams`, `FileMessageCreateParams` or `UserMessageUpdateParams` object, and returns the params to use instead.

Try your [message params on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/message-params)

> Note: On the StackBlitz preview, you can send or update a message in highlight.

```javascript
<GroupChannel
  onBeforeSendUserMessage={(params) => {}}
  onBeforeSendFileMessage={(params) => {}}
  onBeforeUpdateUserMessage={handleUpdateUserMessage}
>
```

In order to complete an operation you intend to carry out with each function, you should return `UserMessageCreateParams`, `UserMessageUpdateParams` and `FileMessageCreateParams` objects. Spread the params you receive so that the fields UIKit has already set, such as the reply and mention fields, are kept.

```javascript
const handleUpdateUserMessage = (params) => {
  return { ...params, customType: 'highlight' };
};
```

Find out more about `UserMessageCreateParams`, `UserMessageUpdateParams` and `FileMessageCreateParams` on the [API reference of Sendbird Chat SDK for JavaScript](https://sendbird.com/docs/chat/v4/javascript/ref/modules/_sendbird_chat_message.html).

### Chat header

The **renderChannelHeader** is a `ReactElement` prop in the **<GroupChannel />** component which you can use to customize the header of `channel` by setting a function. The function doesn't receive the channel or the user, so `CustomizedHeader` reads the current `GroupChannel` object from `useGroupChannelContext()` and the current user ID from `useSendbirdStateContext()`.

Try your [chat header on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/chat-header)

```javascript
<GroupChannel
  renderChannelHeader={() => (
    <CustomizedHeader />
  )}
>
```

> Note: You can try making your own customized chat header item by using `<CustomizedHeader />` on the StackBlitz sample.

### Message input

The **renderMessageInput** is a `ReactElement` prop in the **<GroupChannel />** component which allows you to customize the message input by setting a function. The function receives no arguments, so `CustomizedMessageInput` reads the current `GroupChannel` object and the `sendUserMessage` and `sendFileMessage` functions from `useGroupChannelContext()`. Sending through them runs the `onBeforeSendUserMessage` and `onBeforeSendFileMessage` handlers set on **<GroupChannel />** and scrolls the message list to the new message. When a message is chosen with Reply, the input shows it with `QuoteMessageInput` from `@sendbird/uikit-react/ui/QuoteMessageInput`, as the default input does. The next message is sent as a reply to it, and closing the preview or sending calls `setQuoteMessage(null)`.

Try your [message input on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/message-input)

```javascript
<GroupChannel
  renderMessageInput={() => (
    <CustomizedMessageInput />
  )}
>
```

> Note: You can try making your own customized message input item by using `<CustomizedMessageInput />` on the StackBlitz sample.

### Channel preview item

The **renderChannelPreview** is a `ReactElement` prop in the **<GroupChannelList />** component which allows you to customize channel preview by setting a function. The function receives an object that includes **channel** and **onLeaveChannel**. The **channel** refers to a `GroupChannel` object which is a collection of properties necessary to render the current channel view. The **onLeaveChannel** is a function that takes no arguments and makes the current user leave the channel.

Try your [channel preview item on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/channel-preview)

```javascript
<GroupChannelList
  renderChannelPreview={({ channel, onLeaveChannel }) => (
    <CustomizedChannelPreviewItem channel={channel} onLeaveChannel={onLeaveChannel} />
  )}
>
```

#### CustomizedChannelPreviewItem.jsx

You can make your own customized channel preview item component in this file. Call the **onLeaveChannel** function from the props to leave the channel.

```javascript
const CustomizedChannelPreviewItem = (props) => {
  const { channel, onLeaveChannel } = props;
  ...
  onLeaveChannel();
}
```

### Channel list query

The **channelListQueryParams** is an `object` prop in the **<GroupChannelList />** component which filters channels by using its options.

Try your [channel list query item on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/channel-list-query)

> Note: On the StackBlitz’s preview, the empty channels that you see means that the channels are successfully created and there are no messages sent by users.

```javascript
// Pass arguments in JSON data input format to the query instance.
  const queryParams = useMemo(() => ({
    // Should be an instance of GroupChannelListQueryParams
    // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_groupChannel.GroupChannelListQueryParams.html
    includeEmpty: true,
    limit: 50,
    order: 'chronological',
  }), []);

<GroupChannelList
  channelListQueryParams={queryParams}
>
```

Find out more about `GroupChannelListQueryParams` on the [API reference of Sendbird Chat SDK for JavaScript](https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_groupChannel.GroupChannelListQueryParams.html).

### Channel params

The **onBeforeCreateChannel** is a prop of the **<GroupChannelList />** component which can be implemented with custom code for events related to the corresponding user actions.

Try your [channel param on StackBlitz](https://stackblitz.com/github/sendbird/sendbird-uikit-react/tree/main/samples/customization-basics/channel-params)

> Note: you can create a channel using `GroupChannelCreateParams`.

```javascript
<GroupChannelList
  onBeforeCreateChannel={handleOnBeforeCreateChannel}
>
```

You can get an array of **selectedUsers** in a function argument. In order to complete an operation you intend to carry out with the function, you should return a `GroupChannelCreateParams` object after specifying its properties.

```javascript
const handleOnBeforeCreateChannel = (selectedUsers) => {
  const channelParams = {
    name: 'Hello Sendbird!',
    invitedUserIds: selectedUsers,
    coverUrl: null,
    customType: 'superSecretNest',
    isDistinct: true,
  };

  return channelParams;
};
```

Find out more about `GroupChannelCreateParams` on the [API reference of Sendbird Chat SDK for JavaScript](https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_groupChannel.GroupChannelCreateParams.html).

## Open Channel Samples

We also provide samples for open channels. Check below to see how you can implement and customize open channels.

### Live Streaming Sample

See how open channel on live stream works on [CodeSandBox](https://codesandbox.io/s/openchannel-1-ykexd3).

### Community Sample

See how you can create community channels on [CodeSandBox](https://codesandbox.io/s/openchannel-2-forked-5kpnqj).

## UIKit Configuration Samples
Starting from version `@sendbird/uikit-react` + v3.6.0, we provide the ability to control certain UIKit configurations by passing `uikitOptions` prop to either the `SendbirdProvider` or `App` component.
For more detailed information on the available configuration options, please refer to the [UIKit Configurations in React](https://sendbird.com/docs/uikit/v3/react/uikit-config-guide/uikit-config-in-dashboard#2-uikit-config-setup-3-step-3-code-configuration) section in our official documentation. Additionally, you can explore a real example on [CodeSandbox](https://codesandbox.io/s/uikit-configuration-xgh3rw) to see it in action.

## Customization Recipes
[customization-recipes](customization-recipes/README.md) is a runnable Vite and TypeScript package with ten small recipes: message timestamp and reactions, layout, theming, composer controls, product messages with channel previews, per-screen options, message menu items, localization, and upgrading with the GroupChannel migration. Each recipe renders the installed UIKit components against local synthetic data and is covered by a production-build smoke test.
