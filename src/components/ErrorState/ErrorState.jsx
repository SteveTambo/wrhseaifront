import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import PropTypes from "prop-types";
import "./ErrorState.scss";

const ErrorState = ({
  title = "Something went wrong",
  message,
  compact = false,
  children,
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

ErrorState.propTypes = {
  title: PropTypes.string,
  message: PropTypes.string,
  compact: PropTypes.bool,
  children: PropTypes.node,
};

export default ErrorState;
