import React from "react";

export function CasePicker() {
  return (
    <>
      <section
        className="sample-bar [border:1px_solid_#cfdcf1] bg-[#edf3fd] [padding:16px_20px] rounded-[var(--radius)] flex items-center justify-between gap-5 mb-6.5"
        aria-label="Demonstration cases"
      >
        <div className="sample-label flex gap-[13px] items-center">
          <span className="sample-icon text-[#204b91] bg-[#dbe7fb] w-10 h-10 rounded-[11px] grid place-items-center">
            <svg className="icon">
              <use href="#i-book" />
            </svg>
          </span>
          <div>
            <strong>Take a closer look</strong>
            <span>Start with an organizer's synthetic case.</span>
          </div>
          <button id="new-claim-inline" className="text-button" type="button">
            New claim
          </button>
        </div>
        <div className="sample-controls flex items-center gap-2.5">
          <label className="sr-only" htmlFor="sample">
            Organizer sample
          </label>
          <select id="sample">
            <option value="">Choose a demo case</option>
            <option value="CLM-SYN-001">001 Â· Covered collision</option>
            <option value="CLM-SYN-002">002 Â· Missing document</option>
            <option value="CLM-SYN-003">003 Â· Conflicting evidence</option>
            <option value="CLM-SYN-004">004 Â· Mechanical exclusion</option>
          </select>
          <button
            id="load"
            className="button button-secondary bg-white [border-color:#cedbdf] text-[#284854]"
            type="button"
          >
            Load case
          </button>
        </div>
      </section>
    </>
  );
}
