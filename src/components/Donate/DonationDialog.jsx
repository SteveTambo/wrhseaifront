import React from "react";
import { Dialog } from "@mui/material";

import "../Cart/Cart.scss";

const DonationDialog = ({ open, onClose, children }) => (
  <Dialog
    open={open}
    onClose={onClose}
    maxWidth="xs"
    fullWidth
    PaperProps={{ className: "paymentDialogPaper" }}
  >
    {children}
  </Dialog>
);

export default DonationDialog;
