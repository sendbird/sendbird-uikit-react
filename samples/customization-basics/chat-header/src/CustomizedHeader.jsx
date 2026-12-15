import { useMemo } from 'react';
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  Typography,
  IconButton as MIconButton,
} from '@mui/material';
import { withStyles, makeStyles } from 'tss-react/mui';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
import { useGroupChannelContext } from '@sendbird/uikit-react/GroupChannel/context';

import Icon, { IconTypes, IconColors } from '@sendbird/uikit-react/ui/Icon';

const SmallAvatar = withStyles(Avatar, (theme) => ({
  root: {
    width: 22,
    height: 22,
    border: `2px solid white`,
  },
}));
const useStyles = makeStyles()({
  chatHeader: {
    height: 64,
    overflow: 'hidden',
    boxSizing: 'border-box',
    borderBottom: '1px solid rgba(0, 0, 0, 0.12)',
  },
});

function CustomizedHeader(props) {
  const { classes } = useStyles();
  const channelStore = useGroupChannelContext();
  const channel = channelStore?.currentChannel || {};
  const store = useSendbirdStateContext();
  const userId = store?.config?.userId;
  const { onChatHeaderActionClick } = props;
  const channelName = channel.name;

  const channelAvatar = useMemo(() => {
    if (channel.coverUrl) {
      return <Avatar src={channel.coverUrl} />;
    }
    const members = channel.members ?? [];
    const membersExcludingMe = members.filter(
      (member) => member.userId !== userId
    );
    const [firstMember, secondMember] = membersExcludingMe;
    return (
      <Badge
        overlap="circular"
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        badgeContent={
          membersExcludingMe.length > 1 && (
            <SmallAvatar
              alt="second member"
              src={secondMember && secondMember.profileUrl}
            />
          )
        }
      >
        <Avatar src={firstMember && firstMember.profileUrl} />
      </Badge>
    );
  }, [userId, channel]);
  const channelTitle = useMemo(() => {
    if (channelName) {
      return channelName;
    }
    const membersNamesExcludingMe = (channel.members ?? [])
      .filter((member) => member.userId !== userId)
      .map((member) => member.nickname || member.userId)
      .join(', ');
    return membersNamesExcludingMe.length < 30
      ? membersNamesExcludingMe.length === 0
        ? '(No members)'
        : membersNamesExcludingMe
      : `${membersNamesExcludingMe.slice(0, 30)}...`;
  }, [userId, channel, channelName]);

  return (
    <div className={classes.chatHeader}>
      <Card square>
        <CardHeader
          avatar={channelAvatar}
          title={<Typography>{channelTitle}</Typography>}
          action={
            <MIconButton
              aria-label="settings"
              onClick={() => onChatHeaderActionClick()}
            >
              <Icon type={IconTypes.INFO} fillColor={IconColors.PRIMARY_2} />
            </MIconButton>
          }
        />
      </Card>
    </div>
  );
}

export default CustomizedHeader;
