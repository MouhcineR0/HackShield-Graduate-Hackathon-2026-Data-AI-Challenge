import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { connectWorkspace } from './workspace';
import { Navigation } from './Navigation';
import { CasePicker } from './CasePicker';
import { ClaimForm } from './ClaimForm';
import { Assessment } from './Assessment';

function Workspace() {
  useEffect(connectWorkspace, []);
  return (<>
<Navigation />
<div className="app-shell">
  <header className="topbar">
    <a className="wordmark" href="#main">veri<span>claim</span><span className="wordmark-dot">.</span></a>
    <div className="breadcrumb"><span>Workspace</span><svg className="icon"><use href="#i-chevrons"/></svg><strong>Claim review</strong></div>
    <div className="private-badge"><svg className="icon"><use href="#i-lock"/></svg><span>Private workspace</span></div>
  </header>
  <main id="main">
    <section className="page-intro" aria-labelledby="page-title">
      <div><p className="eyebrow">MOTOR CLAIMS / ASSESSMENT</p><h1 id="page-title">Clarity for every claim<span>.</span></h1><p className="intro-copy">The facts, the evidence, and the reasoning. All in one place.</p></div>
      <div className="intro-note"><svg className="icon"><use href="#i-shield"/></svg><div><strong>Evidence comes first</strong><span>Every recommendation has a source.</span></div></div>
    </section>
    <CasePicker />
    <div id="notice" className="notice" role="status" hidden><svg className="icon"><use href="#i-info"/></svg><span id="status"></span></div>
    <div className="workspace">
      <ClaimForm />
      <Assessment />
    </div>
    <footer className="page-footer"><span><strong>VeriClaim</strong> / HackShield E2</span><details><summary>Prototype scope</summary><p>Supports the organizer's five-clause policy. Other policies and unreadable or scanned PDFs require human review. The fraud-risk score is a rule-based index. Synthetic photo fixtures are annotated examples, not model predictions.</p></details></footer>
  </main>
</div>
</>);
}

createRoot(document.getElementById('root')).render(<Workspace />);
