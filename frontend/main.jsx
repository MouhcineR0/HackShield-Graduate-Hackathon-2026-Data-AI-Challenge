import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { connectWorkspace } from "./workspace";
import { Navigation } from "./Navigation";
import { CasePicker } from "./CasePicker";
import { ClaimForm } from "./ClaimForm";
import { Assessment } from "./Assessment";

function Workspace() {
  useEffect(connectWorkspace, []);
  return (
    <>
      <Navigation />
      <div className="app-shell ml-19.5">
        <header className="topbar h-20 [padding:0_38px] flex items-center gap-10 [border-bottom:1px_solid_var(--line)] bg-white">
          <a
            className="wordmark text-[24px] font-[750] tracking-[-1px] no-underline"
            href="#main"
          >
            veri<span>claim</span>
            <span className="wordmark-dot text-[var(--brand)]">.</span>
          </a>
          <div className="breadcrumb flex items-center gap-[13px] text-[14px] text-[var(--muted)] [border-left:1px_solid_var(--line)] pl-[32px]">
            <span>Workspace</span>
            <svg className="icon">
              <use href="#i-chevrons" />
            </svg>
            <strong>Claim review</strong>
          </div>
          <div className="private-badge ml-auto flex gap-[7px] items-center text-[13px] text-[#5a6e7a]">
            <svg className="icon">
              <use href="#i-lock" />
            </svg>
            <span>Private workspace</span>
          </div>
        </header>
        <main id="main">
          <section
            className="page-intro border-l-4 border-l-[#cc4954] pl-5 sm:pl-7 flex items-center justify-between gap-6 [margin:0_0_30px]"
            aria-labelledby="page-title"
          >
            <div>
              <p className="eyebrow">MOTOR CLAIMS / ASSESSMENT</p>
              <h1 className="font-serif text-[#172f62]" id="page-title">
                Clarity for every claim<span>.</span>
              </h1>
              <p className="intro-copy text-[var(--muted)] mt-3 text-[16px]">
                The facts, the evidence, and the reasoning. All in one place.
              </p>
            </div>
            <div className="intro-note flex items-center gap-3">
              <svg className="icon">
                <use href="#i-shield" />
              </svg>
              <div>
                <strong>Evidence comes first</strong>
                <span>Every recommendation has a source.</span>
              </div>
            </div>
          </section>
          <CasePicker />
          <div
            id="notice"
            className="notice flex items-start gap-2.5 [border:1px_solid_#bfddd4] bg-[#eaf6ef] text-[#24604d] [padding:13px_17px] rounded-[10px] text-[14px] mb-5.5 [overflow-wrap:anywhere]"
            role="status"
            hidden
          >
            <svg className="icon">
              <use href="#i-info" />
            </svg>
            <span id="status"></span>
          </div>
          <div className="workspace grid grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] items-start gap-6.5">
            <ClaimForm />
            <Assessment />
          </div>
          <footer className="page-footer flex items-start justify-between gap-6 [border-top:1px_solid_#e1e8ed] mt-9 [padding:22px_0_0] text-[#8b9ba5] text-[12px]">
            <span>
              <strong>VeriClaim</strong> / HackShield E2
            </span>
            <details>
              <summary>Prototype scope</summary>
              <p>
                Supports the organizer's five-clause policy. Other policies and
                unreadable or scanned PDFs require human review. The fraud-risk
                score is a rule-based index. Synthetic photo fixtures are
                annotated examples, not model predictions.
              </p>
            </details>
          </footer>
        </main>
      </div>
    </>
  );
}

createRoot(document.getElementById("root")).render(<Workspace />);
