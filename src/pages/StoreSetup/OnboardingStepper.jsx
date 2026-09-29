// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import CheckIcon from "@mui/icons-material/Check";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";

export const STEPS = [
  { key: "store", label: "Store Details", icon: StorefrontOutlinedIcon },
  { key: "categories", label: "Categories", icon: SellOutlinedIcon },
  { key: "products", label: "Products", icon: Inventory2OutlinedIcon },
];

// activeIndex: index of the step currently being worked on. Steps before
// it are complete (check mark), the active one is highlighted, steps
// after it are locked (greyed out, not yet reachable).
const OnboardingStepper = ({ activeIndex }) => {
  return (
    <div className="onboardingStepper">
      {STEPS.map((step, i) => {
        const Icon = step.icon;
        const state =
          i < activeIndex
            ? "complete"
            : i === activeIndex
              ? "current"
              : "locked";

        return (
          <React.Fragment key={step.key}>
            {i > 0 && (
              <div
                className={`onboardingStepperLine ${i <= activeIndex ? "filled" : ""}`}
              />
            )}
            <div className={`onboardingStepperNode ${state}`}>
              <div className="onboardingStepperCircle">
                {state === "complete" ? (
                  <CheckIcon fontSize="small" />
                ) : (
                  <Icon fontSize="small" />
                )}
              </div>
              <span className="onboardingStepperLabel">{step.label}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default OnboardingStepper;
