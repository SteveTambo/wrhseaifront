import TicketScanner from "../TicketScanner/TicketScanner";

interface AssistantScannerProps {
  open: boolean;
  onDetected: (value: string) => void;
  onClose: () => void;
}

export default function AssistantScanner({
  open,
  onDetected,
  onClose,
}: AssistantScannerProps) {
  return (
    <TicketScanner open={open} onDetected={onDetected} onClose={onClose} />
  );
}
