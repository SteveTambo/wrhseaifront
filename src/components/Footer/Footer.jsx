import React from "react";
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
            Want to hear more from us? Reach us via our dedicated communication
            form by clicking the contact link in the navigation bar above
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
    </div>
  );
};

export default Footer;
