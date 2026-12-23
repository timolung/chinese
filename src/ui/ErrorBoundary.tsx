// Shows a message instead of a blank page when a page crashes. Moving to
// another page (a new resetKey) clears it.

import { Component, type ReactNode } from "react";
import { LoadFailed } from "./LoadFailed.tsx";

type Props = { resetKey: string; children: ReactNode };

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey)
      this.setState({ failed: false });
  }

  render() {
    return this.state.failed ? (
      <LoadFailed message="Something went wrong on this page." />
    ) : (
      this.props.children
    );
  }
}
