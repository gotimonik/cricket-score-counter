
import React from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import { useTranslation } from "react-i18next";
import AppSpinner from "./AppSpinner";

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  content?: string;
  onClose: () => void;
  /** Gives back a promise: the pop-up stays open and shows that it waits. Close it when that is done. */
  onConfirm: () => unknown;
  confirmText?: string;
  cancelText?: string;
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title = "Are you sure?",
  content = "This action cannot be undone.",
  onClose,
  onConfirm,
  confirmText = "Yes",
  cancelText = "Cancel",
}) => {
  const { t } = useTranslation();
  const [busy, setBusy] = React.useState(false);
  const pressed = React.useRef(false);
  const confirm = async () => {
    // A second quick tap must not do it twice.
    if (pressed.current) return;
    const work = onConfirm();
    if (!(work instanceof Promise)) return;
    pressed.current = true;
    setBusy(true);
    try {
      await work;
    } finally {
      pressed.current = false;
      setBusy(false);
    }
  };
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <Dialog
      open={open}
      disableScrollLock
      onClose={close}
      fullWidth
      maxWidth="xs"
      PaperProps={{
        sx: {
          borderRadius: 4,
          background: 'linear-gradient(135deg, #f8fffc 0%, #e0eafc 100%)',
          boxShadow: '0 8px 32px 0 rgba(31, 38, 135, 0.18)',
          p: { xs: 1, sm: 2 },
          maxWidth: '94vw',
          width: { xs: "94vw", md:'50vw', sm: '94vw' },
          m: { xs: "8px", sm: 2 },
          minWidth: { xs: "auto", sm: 340 },
        },
      }}
    >
      <DialogTitle
        sx={{
          fontWeight: 900,
          color: 'var(--app-accent-text, #185a9d)',
          fontSize: "calc(22px * var(--app-font-scale, 1))",
          letterSpacing: 1,
          textAlign: 'center',
          py: { xs: 1, sm: 1.5 },
          pb: { xs: 0.25, sm: 0.5 },
        }}
      >
        {t(title)}
      </DialogTitle>
      <DialogContent
        sx={{
          color: 'var(--app-accent-text, #185a9d)',
          fontWeight: 600,
          fontSize: "calc(16px * var(--app-font-scale, 1))",
          textAlign: 'center',
          py: { xs: 0.5, sm: 2 },
          px: { xs: 1.5, sm: 3 },
        }}
      >
        {t(content)}
      </DialogContent>
      <DialogActions
        sx={{
          justifyContent: 'center',
          pb: { xs: 0.5, sm: 1 },
          pt: { xs: 1.25, sm: 1.5 },
        }}
      >
        <Button
          data-ga-click="dialog_cancel"
          onClick={close}
          disabled={busy}
          color="inherit"
          sx={{
            borderRadius: 3,
            px: 3,
            fontWeight: 700,
            color: 'var(--app-accent-text, #185a9d)',
            border: '1.5px solid var(--app-accent-text, #185a9d)',
            background: 'rgba(24,90,157,0.06)',
            mr: 1.5,
            boxShadow: 'none',
            ':hover': {
              background: 'rgba(24,90,157,0.13)',
              color: 'var(--app-accent-text, #185a9d)',
              border: '1.5px solid var(--app-accent-text, #185a9d)',
            },
          }}
        >
          {t(cancelText)}
        </Button>
        <Button
          data-ga-click="dialog_confirm"
          onClick={() => void confirm()}
          disabled={busy}
          aria-busy={busy || undefined}
          startIcon={busy ? <AppSpinner size={18} color="inherit" /> : undefined}
          color="error"
          variant="contained"
          sx={{
            borderRadius: 3,
            px: 3,
            fontWeight: 700,
            background: 'linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)',
            color: '#fff',
            boxShadow: 'none',
            ':hover': {
              background: 'linear-gradient(90deg, var(--app-accent-end, #185a9d) 0%, var(--app-accent-start, #43cea2) 100%)',
              color: '#fff',
            },
          }}
        >
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConfirmDialog;
