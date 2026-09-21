import { Box } from "@mui/material";
import React from "react";
import Skeleton from "react-loading-skeleton";
const ProfileSkeleton = () => (
  <Box className="authPage profilePage profilePageLoading" aria-busy="true">
    <Box className="authCard" sx={{ maxWidth: 720 }}>
      <Skeleton className="profileSkeletonTitle" width="180px" height={24} />
      <div className="profileSkeletonTabs">
        <Skeleton width="122px" height={18} />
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

// General account settings — username and password; the email is shown but
// changes only on request. Distinct from AccountPayments, which is only
// about the ivanaservertenant tenant payments API key.
export default ProfileSkeleton;
