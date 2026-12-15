import { useMemo, useState } from 'react';
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  Menu,
  MenuItem,
  Typography,
  IconButton as MIconButton,
} from '@mui/material';
import { MoreVert as MoreVertIcon } from '@mui/icons-material';
import { makeStyles, withStyles } from 'tss-react/mui';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';

const SmallAvatar = withStyles(Avatar, (theme) => ({
  root: {
    width: 22,
    height: 22,
    border: `2px solid white`,
  },
}));
const useStyles = makeStyles()((theme) => ({
  selected: {
    backgroundColor: 'rgba(25, 118, 210, 0.2)',
  },
}));

export default function CustomizedChannelPreviewItem({
  channel,
  currentChannelUrl,
  onLeaveChannel,
}) {
  const { classes } = useStyles();

  const store = useSendbirdStateContext();

  // props
  const { name } = channel;
  const channelName = name;
  const { lastMessage } = channel;

  //useState
  const [anchorEl, setAnchorEl] = useState(null);

  // useMemo
  const isCurrentChannel = useMemo(() => {
    return channel.url === currentChannelUrl;
  }, [currentChannelUrl, channel.url]);

  const channelAvatar = useMemo(() => {
    if (channel.coverUrl) {
      return <Avatar src={channel.coverUrl} />;
    }
    const { members } = channel;
    const membersExcludingMe = members.filter(
      (member) => member.userId !== store.config.userId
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
  }, [store.config.userId, channel]);

  const channelTitle = useMemo(() => {
    if (channelName) {
      return channelName;
    }
    const membersNamesExcludingMe = channel.members
      .filter((member) => member.userId !== store.config.userId)
      .map((member) => member.nickname || member.userId)
      .join(', ');
    return membersNamesExcludingMe.length < 30
      ? membersNamesExcludingMe.length === 0
        ? '(No members)'
        : membersNamesExcludingMe
      : `${membersNamesExcludingMe.slice(0, 30)}...`;
  }, [store.config.userId, channel, channelName]);

  // channel type filter
  if (
    channel.isOpenChannel() ||
    channel.isFrozen ||
    channel.isEphemeral ||
    channel.isSuper ||
    channel.isBroadcast
  ) {
    return null;
  }

  // event handlers
  const handleClickChannelPreviewMenu = (event) => {
    setAnchorEl(event.currentTarget);
    event.stopPropagation();
  };

  const handleCloseChannelPreviewMenu = () => {
    setAnchorEl(null);
  };

  const handleClickLeaveChannel = () => {
    setAnchorEl(null);
    onLeaveChannel();
  };

  return (
    <div className="customized-channelpreview-item">
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleCloseChannelPreviewMenu}
        onClick={(event) => event.stopPropagation()}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <MenuItem onClick={handleClickLeaveChannel}>Leave Channel</MenuItem>
      </Menu>
      <Card className={isCurrentChannel ? classes.selected : ''} square>
        <CardHeader
          avatar={channelAvatar}
          action={
            <MIconButton
              aria-haspopup="true"
              aria-label="settings"
              size="small"
              onClick={handleClickChannelPreviewMenu}
            >
              <MoreVertIcon />
            </MIconButton>
          }
          title={channelTitle}
          subheader={
            lastMessage && (
              <Typography variant="caption" color="textSecondary">
                {(lastMessage.messageType === 'admin' ||
                  lastMessage.messageType === 'user') &&
                  (lastMessage.message.length < 60
                    ? lastMessage.message
                    : `${lastMessage.message.slice(0, 60)}...`)}
                {lastMessage.isFileMessage?.() &&
                  (lastMessage.url.length < 30
                    ? lastMessage.url
                    : `${lastMessage.url.slice(0, 30)}...`)}
              </Typography>
            )
          }
        />
      </Card>
    </div>
  );
}
