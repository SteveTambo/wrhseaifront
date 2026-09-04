import React from "react";
import "./Card.scss";

// Stands in for a real Card when a homepage row has nothing to show.
//
// The rows are permanent fixtures now, so an empty one still has to
// occupy its space and look deliberate rather than broken. Reuses Card's
// own classes (.card/.image) so it lines up with real cards exactly, the
// same trick CardSkeleton uses -- but unlike a skeleton this is a resting
// state, not a loading one, so it doesn't shimmer.
const CardPlaceholder = () => (
  <div className="card cardPlaceholder" aria-hidden="true">
    <div className="image">
      <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" role="presentation">
        <defs>
          {/* A quiet diagonal hatch: enough texture that the tile reads as
              intentionally empty rather than as an image that failed. */}
          <pattern id="cardPlaceholderHatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="14" stroke="currentColor" strokeWidth="1" opacity="0.25" />
          </pattern>
        </defs>
        <rect width="200" height="400" fill="url(#cardPlaceholderHatch)" />
        <g transform="translate(100 190)" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.55">
          <rect x="-20" y="-16" width="40" height="32" rx="4" />
          <path d="M-20 6l12-11 9 8 7-6 12 11" />
          <circle cx="8" cy="-6" r="3.5" />
        </g>
      </svg>
    </div>
    <span className="cardPlaceholderLabel">Coming soon</span>
  </div>
);

export default CardPlaceholder;
