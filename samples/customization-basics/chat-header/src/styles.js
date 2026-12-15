import { makeStyles } from 'tss-react/mui';

const useStyles = makeStyles()(() => ({
  selected: {
    boxShadow: 'none',
    textTransform: 'none',
    color: 'rgba(255, 255, 255, 0.88)',
    backgroundColor: '#6210CC',
    '&:hover': {
      backgroundColor: '#6210CC',
      boxShadow: 'none',
    },
  },
  unselected: {
    textTransform: 'none',
    color: 'rgba(0, 0, 0, 0.5)',
    border: 'solid 1px rgba(0, 0, 0, 0.38)',
    '&:hover': {
      color: '#6210CC',
    },
  },
  rightButton: {
    borderLeftWidth: '0px !important',
  },
}));

export default useStyles;
