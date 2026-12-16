import {
  Card,
  CardHeader,
  CardContent,
  CardActions,
  CardMedia,
  Avatar,
  Button,
  Link,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { HIGHLIGHT } from '../const';

const useStyles = makeStyles()((theme) => ({
  media: {
    height: 0,
    paddingTop: '56.25%',
  },
  highlighted: {
    backgroundColor: 'rgba(255,229,100,0.2)',
  },
}));

export default function FileMessage(props) {
  // props
  const { message, userId, onDeleteMessage } = props;
  const { customType } = message;
  const isHighlighted = customType === HIGHLIGHT;

  // hooks
  const { classes } = useStyles();

  return (
    <div className="file-message">
      <Card className={isHighlighted ? classes.highlighted : ''}>
        <CardHeader
          avatar={
            message.sender ? (
              <Avatar alt="Fi" src={message.sender.profileUrl} />
            ) : (
              <Avatar className="file-message__avatar">Fi</Avatar>
            )
          }
          title={
            message.sender
              ? message.sender.nickname || message.sender.userId
              : '(No name)'
          }
          subheader="File Message"
        />
        <CardContent>
          <CardMedia
            className={classes.media}
            title="File thumbnail"
            image={message.thumbnails[0]?.url || message.url}
          />
          <Link href={message.url}>
            <Typography>Download</Typography>
          </Link>
        </CardContent>
        {message.sender && message.sender.userId === userId && (
          <CardActions>
            <Button
              variant="contained"
              size="small"
              onClick={() => onDeleteMessage(message)}
            >
              Delete
            </Button>
          </CardActions>
        )}
      </Card>
    </div>
  );
}
