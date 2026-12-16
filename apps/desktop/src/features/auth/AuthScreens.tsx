import type React from 'react';
import type { AuthScreen } from './auth-screen';
import { FirstTimeSetupScreen } from './components/FirstTimeSetupScreen';
import { ForgotPasswordScreen } from './components/ForgotPasswordScreen';
import { LoginScreen } from './components/LoginScreen';
import { ResetPasswordScreen } from './components/ResetPasswordScreen';
import { VerifyOtpScreen } from './components/VerifyOtpScreen';

interface AuthScreensProps {
  screen: AuthScreen;
  onOpen: (screen: AuthScreen) => void;
}

export function AuthScreens({
  screen,
  onOpen,
}: AuthScreensProps): React.ReactElement {
  const backToLogin = () => onOpen({ name: 'login' });

  switch (screen.name) {
    case 'setup':
      return (
        <FirstTimeSetupScreen
          setupToken={screen.setupToken}
          user={screen.user}
          onCancel={backToLogin}
          onSetupComplete={backToLogin}
        />
      );
    case 'forgot-password':
      return (
        <ForgotPasswordScreen
          initialIdentifier={screen.identifier}
          onBackToSignIn={backToLogin}
          onCodeSent={(identifier, channel) =>
            onOpen({ name: 'verify-otp', identifier, channel })
          }
        />
      );
    case 'verify-otp':
      return (
        <VerifyOtpScreen
          // Another link from an email starts the screen again.
          key={`${screen.identifier} ${screen.code}`}
          identifier={screen.identifier}
          channel={screen.channel}
          initialCode={screen.code}
          onBackToChangeContact={() =>
            onOpen({ name: 'forgot-password', identifier: screen.identifier })
          }
          onCodeVerified={(resetToken) =>
            onOpen({
              name: 'reset-password',
              identifier: screen.identifier,
              resetToken,
            })
          }
        />
      );
    case 'reset-password':
      return (
        <ResetPasswordScreen
          resetToken={screen.resetToken}
          identifier={screen.identifier}
          onBackToSignIn={backToLogin}
        />
      );
    case 'login':
      return (
        <LoginScreen
          key={screen.identifier}
          initialIdentifier={screen.identifier}
          onRequiresPasswordChange={(setup) =>
            onOpen({ name: 'setup', ...setup })
          }
          onForgotPasswordClick={(identifier) =>
            onOpen({ name: 'forgot-password', identifier })
          }
        />
      );
  }
}
