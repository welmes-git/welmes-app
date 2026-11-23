import { Component, createElement } from 'react';
import type { ReactNode } from 'react';
import Recovery from './PublicRouteRecovery';



/** Failed deployments or an interrupted chunk request keep a usable public shell. */
export default class PublicRouteLoadBoundary extends Component<{ children?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? createElement(Recovery) : this.props.children; }
}
