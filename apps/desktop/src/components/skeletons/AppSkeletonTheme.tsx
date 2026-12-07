import type React from 'react';
import { SkeletonTheme } from 'react-loading-skeleton';
import { colors } from '../../constants/colors';

interface AppSkeletonThemeProps {
  children: React.ReactNode;
}

export const AppSkeletonTheme: React.FC<AppSkeletonThemeProps> = ({
  children,
}) => {
  return (
    <SkeletonTheme
      baseColor={colors.container}
      highlightColor={colors.skeletonHighlight}
      borderRadius="0.25rem"
      duration={1.5}
    >
      {children}
    </SkeletonTheme>
  );
};
