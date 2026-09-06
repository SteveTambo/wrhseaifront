import React from "react";
import { Link, useParams } from "react-router-dom";
import "./Verify.scss";

// Where a ticket QR points (see Cart.jsx's PUBLIC_SITE_URL).
//
// Deliberately does NOT redeem, and deliberately does not report whether
// the code is valid. Two reasons, both about who reaches this page:
//
//   - The buyer is the most likely visitor. They scan their own ticket out
//     of curiosity on the way to the venue, and a page that admitted on
//     load would burn the ticket before they reached the door.
//   - It is a public URL with the code already in it. Anyone who
//     photographs a ticket over someone's shoulder can open it, so telling
//     it whether a code is real would turn this into an oracle for testing
//     guessed codes — and the redeem endpoint itself is merchant-only for
//     exactly that reason.
//
// So it stays a dumb carrier: it shows the code, and hands the merchant a
// deliberate tap through to the door screen, which is authenticated and is
// where admitting actually happens.
const Verify = () => {
  const { code } = useParams();

  return (
    <div className="verifyPage">
      <div className="verifyCard">
        <div className="verifyHeader">
          <span className="verifyWordmark">WRHSE</span>
          <span className="verifyAdmit">ADMIT ONE</span>
        </div>

        <div className="verifyBody">
          <h1>Admission ticket</h1>
          <p className="verifyLead">
            Show this screen, or the QR on your downloaded ticket, at the door.
          </p>

          <span className="verifyCodeLabel">Ticket code</span>
          <code className="verifyCode">{code}</code>

          <div className="verifyActions">
            {/* The door's route in. Requires a merchant login, so a buyer
                who taps it lands on the login screen rather than anything
                that could admit them. The code rides along so the door
                doesn't retype 22 characters. */}
            <Link
              to={`/account/store/tickets?code=${encodeURIComponent(code || "")}`}
              className="verifyBtn verifyBtn--primary"
            >
              Admit this ticket
            </Link>
            <Link to="/" className="verifyBtn verifyBtn--ghost">
              Go to WRHSE
            </Link>
          </div>

          <p className="verifyNote">
            Admitting is for the event&apos;s organiser and needs their login.
            Each ticket admits one person, once.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Verify;
