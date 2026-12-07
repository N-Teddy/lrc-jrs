/**
 * Available avatar size presets. Exposed as a const object + union type so
 * JSX call sites can keep passing plain string literals.
 */
export const UserAvatarSize = {
  Xs: 'xs',
  Sm: 'sm',
  Md: 'md',
  Lg: 'lg',
  Xl: 'xl',
  Xxl: '2xl',
} as const;

export type UserAvatarSize =
  (typeof UserAvatarSize)[keyof typeof UserAvatarSize];
