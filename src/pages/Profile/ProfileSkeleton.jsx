import { Box } from "@mui/material";
import React from "react";
import Skeleton from "react-loading-skeleton";

// Mirrors the loaded page (hero, tab strip, panel inside the glass card) so the
// swap to the real account page doesn't change the card's shape or height.
const onDark = {
  baseColor: "rgba(255, 255, 255, 0.16)",
  highlightColor: "rgba(255, 255, 255, 0.28)",
};

const ProfileSkeleton = () => (
  <Box className="authPage profilePage profilePageLoading" aria-busy="true">
    <Box className="authCard profileGlassCard" sx={{ maxWidth: 720 }}>
      <Box className="profileHero" aria-hidden="true">
        <Box className="profileHeroGlow profileHeroGlowOne" />
        <Box className="profileHeroGlow profileHeroGlowTwo" />
        <Box className="profileAvatarOrb" />
        <Box className="profileHeroCopy">
          <Skeleton width="90px" height={10} {...onDark} />
          <Skeleton width="180px" height={24} {...onDark} />
          <Skeleton width="260px" height={12} {...onDark} />
        </Box>
      </Box>
      <div className="profileSkeletonTabs">
        <Skeleton width="122px" height={18} />
        <Skeleton width="72px" height={18} />
        <Skeleton width="72px" height={18} />
      </div>
      <div className="profileSkeletonPanel">
        <Skeleton height={50} />
        <Skeleton height={50} />
        <div className="profileSkeletonActions">
          <Skeleton width="128px" height={42} />
          <Skeleton width="176px" height={42} />
        </div>
        <Skeleton className="profileSkeletonDivider" height={1} />
        <Skeleton width="142px" height={20} />
        <Skeleton height={50} />
        <Skeleton height={50} />
        <Skeleton height={50} />
        <Skeleton width="148px" height={42} />
      </div>
    </Box>
  </Box>
);

export default ProfileSkeleton;
