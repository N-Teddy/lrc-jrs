import { ErrorService } from '@jrs/client-core';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AppCrashFallback } from './AppCrashFallback';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });
    // Log crash details for developer / monitoring diagnostics
    console.error(
      '[LRC JRS Global ErrorBoundary] Uncaught runtime crash:',
      error,
      errorInfo,
    );

    // Forward React component crash to Sentry & telemetry reporters
    ErrorService.reportError(error, {
      componentStack: errorInfo.componentStack ?? undefined,
      extra: {
        errorBoundary: 'GlobalErrorBoundary',
      },
    });
  }

  resetError = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <AppCrashFallback
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          onReset={this.resetError}
        />
      );
    }

    return this.props.children;
  }
}
