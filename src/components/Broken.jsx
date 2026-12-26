import { Component } from 'react';
import { endSplash } from '../lib/splash.js';
import { Key, Screws } from './ui.jsx';

/** In place of a page that can't be shown. */
export const Broken = ({ title, text, children }) => (
  <section className="machine narrow" role="alert">
    <Screws />
    <h1 className="engraved">{title}</h1>
    <p className="panel-text">{text}</p>
    <Key primary wide onClick={() => location.reload()}>Try again</Key>
    {children}
  </section>
);

/** Catches a fault while drawing the page, which would otherwise leave it empty. */
export class Guard extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch() {
    endSplash();
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <Broken title="Something went wrong" text="This page couldn't be shown. What you've saved isn't affected.">
        <Key wide onClick={() => { location.hash = '#/'; location.reload(); }}>Go to your groups</Key>
      </Broken>
    );
  }
}
