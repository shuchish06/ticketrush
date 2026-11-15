import React from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';

export default function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep',
  alert = false,
  busy = false,
  destructive = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
          {message}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        {alert ? (
          <Button onClick={onCancel} color="primary">
            {confirmLabel}
          </Button>
        ) : (
          <>
            <Button onClick={onCancel} disabled={busy} color="primary">
              {cancelLabel}
            </Button>
            <Button
              onClick={onConfirm}
              disabled={busy}
              variant="contained"
              color={destructive ? 'error' : 'primary'}
            >
              {busy ? 'Working…' : confirmLabel}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}