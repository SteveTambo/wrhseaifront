import React from "react";
import { Link } from "react-router-dom";
import "./Footer.scss";

const Footer = () => {
  return (
    <div className="footer">
      <div className="top">
        <div className="item">
          <h1>About</h1>
          <span>
            WRHSE is a Web3 e-commerce platform built and designed by Habix
            Group as an exclusive giveaway pop-up marketplace in collaboration
            with artists and brands. Items can be purchased using $USDC/HBX
            tokens
          </span>
        </div>
        <div className="item">
          <h1>Contact</h1>
          <span>
            A question about an order, a delivery, or selling on WRHSE?{" "}
            {/* Was "click the contact link in the navigation bar above",
                which asked the reader to go hunting for it — and on a phone
                that link lives inside the collapsed menu, so it isn't
                visible from here at all. */}
            <Link to="/contact">Send us a message</Link>.
          </span>
        </div>
      </div>
      <div className="bottom">
        <div className="left">
          <img
            src="/img/logo.png"
            alt=""
            style={{
              width: "100px",
              height: "64px",
            }}
          />
          <span className="copyright">© 2024 WRHSE. All Rights Reserved.</span>
        </div>
        <div className="right">
          <span className="poweredBy">Powered by</span>
          <img src="/img/newivanalogo.png" alt="" />
        </div>
      </div>

      <div className="legalLinks">
        <Link to="/terms">Terms of Service</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy">Privacy Policy</Link>
        <span aria-hidden="true">·</span>
        <Link to="/eula">EULA</Link>
      </div>
    </div>
  );
};

export default Footer;
