import type { ReactNode } from "react";
import { Dialog, type DialogProps } from "@mui/material";

import "../Cart/Cart.scss";

interface DonationDialogProps {
  open: boolean;
  onClose: DialogProps["onClose"];
  children: ReactNode;
}

const DonationDialog = ({ open, onClose, children }: DonationDialogProps) => (
  <Dialog
    open={open}
    onClose={onClose}
    maxWidth="xs"
    fullWidth
    className="donationDialog"
    PaperProps={{ className: "paymentDialogPaper donationDialogPaper" }}
  >
    {children}
  </Dialog>
);

export default DonationDialog;
