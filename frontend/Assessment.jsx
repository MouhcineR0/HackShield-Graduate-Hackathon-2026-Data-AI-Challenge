import React from "react";

export function Assessment() {
  return (
    <>
      <aside
        id="output"
        className="assessment-panel panel sticky top-[24px] p-0 overflow-hidden"
        aria-label="Claim assessment"
        aria-busy="false"
      >
        <div className="assessment-heading flex justify-between items-center gap-2.5 [padding:23px_25px] [border-bottom:1px_solid_#edf1f4]">
          <h2>Assessment</h2>
          <span
            className="state-badge inline-flex items-center [border:1px_solid_#e0e7ec] bg-[#f7f9fa] [padding:4px_9px] rounded-[5px] text-[#71838d] text-[12px] whitespace-nowrap"
            id="assessment-state"
          >
            Awaiting dossier
          </span>
        </div>
        <div
          id="empty-state"
          className="empty-state [padding:24px_34px_34px] text-center"
        >
          <div
            className="vehicle-illustration w-full max-w-[300px] [margin:0_auto_18px]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 320 200" fill="none">
              <rect
                x="25"
                y="24"
                width="270"
                height="144"
                rx="20"
                fill="#edf3fd"
              />
              <path
                d="M49 56V43h16m206 13V43h-16M49 135v13h16m206-13v13h-16"
                stroke="#91acd8"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="m80 104 13-34a12 12 0 0 1 11-7h106a12 12 0 0 1 11 7l13 34"
                fill="white"
                stroke="#345784"
                strokeWidth="2.5"
              />
              <path d="m103 75-8 25h126l-9-25z" fill="#d7e4fa" />
              <path
                d="M76 104h161a10 10 0 0 1 10 10v21H66v-21a10 10 0 0 1 10-10Z"
                fill="white"
                stroke="#345784"
                strokeWidth="2.5"
              />
              <path d="M76 135v12h20v-12m123 0v12h20v-12" fill="#345784" />
              <rect
                x="77"
                y="113"
                width="28"
                height="10"
                rx="4"
                fill="#bdceea"
              />
              <rect
                x="207"
                y="113"
                width="28"
                height="10"
                rx="4"
                fill="#bdceea"
              />
              <path
                d="M130 121h53M72 95H61m179 0h12"
                stroke="#345784"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle
                cx="251"
                cy="63"
                r="22"
                fill="#1648a6"
                stroke="#fff"
                strokeWidth="5"
              />
              <path
                d="m242 63 6 6 12-13"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p className="eyebrow">FROM EVIDENCE TO UNDERSTANDING</p>
          <h3>A decision you can follow.</h3>
          <p>
            Complete the dossier to see the recommendation, the risk indicators,
            and the evidence behind each conclusion.
          </p>
          <div className="expectation-list grid gap-3 text-left max-w-[310px] m-auto pt-5.5 [border-top:1px_solid_var(--line)] text-[14px] text-[#526e7b]">
            <div>
              <svg className="icon">
                <use href="#i-check" />
              </svg>
              <span>Coverage &amp; review recommendation</span>
            </div>
            <div>
              <svg className="icon">
                <use href="#i-check" />
              </svg>
              <span>Explained risk indicators</span>
            </div>
            <div>
              <svg className="icon">
                <use href="#i-check" />
              </svg>
              <span>Evidence &amp; policy references</span>
            </div>
          </div>
        </div>
        <div
          id="processing-state"
          className="processing-state [padding:85px_35px] text-center"
          hidden
        >
          <div
            className="spinner w-[45px] h-[45px] [border:3px_solid_#e4efed] [border-top-color:var(--brand)] rounded-full [margin:0_auto_28px] [animation:spin_1s_linear_infinite]"
            aria-hidden="true"
          ></div>
          <h3>Connecting the evidence.</h3>
          <p id="processing-description">Preparing your dossierâ€¦</p>
          <span
            id="elapsed"
            className="elapsed inline-block mt-[23px] text-[12px] text-[#6f8b89] bg-[#edf6f3] rounded-[20px] [padding:4px_12px] [font-variant-numeric:tabular-nums]"
          >
            0s elapsed
          </span>
        </div>
        <div id="result" hidden>
          <div
            className="decision-card [margin:24px_24px_0] bg-[#ecf7f1] [border:1px_solid_#d5e9dd] rounded-[10px] p-5 text-[#24644e]"
            id="decision-card"
          >
            <div className="decision-topline flex justify-between items-center">
              <span className="eyebrow">RECOMMENDATION</span>
              <svg className="icon" id="decision-icon">
                <use href="#i-check" />
              </svg>
            </div>
            <h3 id="decision" tabIndex="-1"></h3>
            <p id="routing"></p>
            <div
              id="payout"
              className="payout flex items-center justify-between flex-wrap gap-2.5 pt-[15px] mt-4.5 [border-top:1px_solid_#bdd8c7]"
              hidden
            >
              <span>Eligible amount</span>
              <strong id="eligible"></strong>
            </div>
          </div>
          <div className="risk-summary [padding:24px_25px]">
            <div className="risk-topline flex items-center gap-2 text-[14px]">
              <span>Fraud-risk index</span>
              <span
                id="risk-level"
                className="risk-level text-[#547c6a] text-[12px] bg-[#eef7f0] rounded-[4px] [padding:2px_7px]"
              ></span>
              <strong id="risk"></strong>
            </div>
            <div className="risk-track h-[5px] bg-[#edf1f3] rounded-[6px] mt-[11px] overflow-hidden">
              <span id="risk-fill"></span>
            </div>
            <p>A heuristic indicator, not a probability or proof of fraud.</p>
          </div>
          <div
            className="result-tabs flex [border-bottom:1px_solid_var(--line)] [padding:0_24px] gap-5.5"
            role="tablist"
            aria-label="Assessment details"
          >
            <button
              id="tab-summary"
              role="tab"
              aria-selected="true"
              aria-controls="view-summary"
              type="button"
              tabIndex="0"
            >
              Summary
            </button>
            <button
              id="tab-evidence"
              role="tab"
              aria-selected="false"
              aria-controls="view-evidence"
              type="button"
              tabIndex="-1"
            >
              Evidence <span id="evidence-count"></span>
            </button>
            <button
              id="tab-policy"
              role="tab"
              aria-selected="false"
              aria-controls="view-policy"
              type="button"
              tabIndex="-1"
            >
              Policy <span id="clause-count"></span>
            </button>
          </div>
          <section
            id="view-summary"
            className="tab-panel [padding:23px_25px] max-h-[620px] overflow-auto [scrollbar-width:thin] [scrollbar-color:#c5d4d9_transparent]"
            role="tabpanel"
            aria-labelledby="tab-summary"
          >
            <div
              id="photo-findings"
              className="photo-findings p-[15px] bg-[#f4f8f9] [border:1px_solid_#e3ecef] rounded-[8px] mb-5.5"
              hidden
            ></div>
            <h4>Why this recommendation?</h4>
            <ul id="reasons" className="reason-list"></ul>
            <h4>Risk indicators</h4>
            <ul id="signals" className="signal-list mb-0"></ul>
          </section>
          <section
            id="view-evidence"
            className="tab-panel [padding:23px_25px] max-h-[620px] overflow-auto [scrollbar-width:thin] [scrollbar-color:#c5d4d9_transparent]"
            role="tabpanel"
            aria-labelledby="tab-evidence"
            hidden
          >
            <p className="tab-intro text-[13px] text-[#768b96] leading-[1.8] mb-5">
              The extracted facts used in this assessment. Open provenance to
              inspect the source fingerprint.
            </p>
            <div id="evidence"></div>
          </section>
          <section
            id="view-policy"
            className="tab-panel [padding:23px_25px] max-h-[620px] overflow-auto [scrollbar-width:thin] [scrollbar-color:#c5d4d9_transparent]"
            role="tabpanel"
            aria-labelledby="tab-policy"
            hidden
          >
            <p className="tab-intro text-[13px] text-[#768b96] leading-[1.8] mb-5">
              Policy clauses referenced by the recommendation.
            </p>
            <div id="clauses"></div>
          </section>
          <div className="result-footer [padding:18px_25px_22px] [border-top:1px_solid_#edf1f4]">
            <div className="timing flex items-center justify-center gap-1.5 text-[#718995] text-[12px] mb-3.5">
              <svg className="icon">
                <use href="#i-clock" />
              </svg>
              <span id="timing"></span>
            </div>
            <button
              id="download"
              className="button button-secondary bg-white [border-color:#cedbdf] text-[#284854]"
              type="button"
            >
              <svg className="icon">
                <use href="#i-download" />
              </svg>
              Download assessment
            </button>
            <p
              id="cost-note"
              className="cost-note text-center text-[11px] text-[#8999a2] mt-2.5"
            ></p>
          </div>
        </div>
        <div className="assessment-footnote flex gap-[9px] bg-[#f9fbfc] [padding:16px_25px] [border-top:1px_solid_#eaf0f3] text-[#738590] text-[12px] leading-[1.7]">
          <svg className="icon">
            <use href="#i-info" />
          </svg>
          <p>
            Decision support, with a human in the loop. Real-photo findings
            require verification.
          </p>
        </div>
      </aside>
    </>
  );
}
