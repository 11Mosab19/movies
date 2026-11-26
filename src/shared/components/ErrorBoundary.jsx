import { Component } from 'react';
import { Button } from './Button.jsx';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F1115] px-6 text-center">
          <div className="max-w-md rounded-xl border border-[#262B36] bg-[#171A21] p-8">
            <h1 className="text-2xl font-bold text-[#F3F1EC]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#9AA3B2]">{this.state.message}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Button onClick={this.handleReset}>Retry</Button>
              <Button
                variant="secondary"
                onClick={() => window.location.assign('/')}
              >
                Go home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
