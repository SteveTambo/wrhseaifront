import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import "./ErrorState.scss";

const ErrorState = ({
  title = "Something went wrong",
  message,
  compact = false,
  children,
}: {
  title?: string;
  message?: string;
  compact?: boolean;
  children?: React.ReactNode;
}) => (
  <div
    className={`errorState${compact ? " errorStateCompact" : ""}`}
    role="alert"
  >
    <ErrorOutlineOutlinedIcon className="errorStateIcon" aria-hidden="true" />
    <h2>{title}</h2>
    {message && <p>{message}</p>}
    {children && <div className="errorStateActions">{children}</div>}
  </div>
);

export default ErrorState;
