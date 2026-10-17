import { Fragment, type ComponentType } from "react";
import CheckIcon from "@mui/icons-material/Check";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import type { SvgIconProps } from "@mui/material/SvgIcon";

interface OnboardingStep {
  key: string;
  label: string;
  icon: ComponentType<SvgIconProps>;
}

interface OnboardingStepperProps {
  activeIndex: number;
}

export const STEPS: OnboardingStep[] = [
  { key: "store", label: "Store Details", icon: StorefrontOutlinedIcon },
  { key: "categories", label: "Categories", icon: SellOutlinedIcon },
  { key: "products", label: "Products", icon: Inventory2OutlinedIcon },
];

// Steps before the active index are complete; later steps are not yet reachable.
const OnboardingStepper = ({ activeIndex }: OnboardingStepperProps) => {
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
          <Fragment key={step.key}>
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
          </Fragment>
        );
      })}
    </div>
  );
};

export default OnboardingStepper;
