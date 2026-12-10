import React from "react";

export function CasePicker() {
  return (<>
<section className="sample-bar" aria-label="Demonstration cases">
      <div className="sample-label"><span className="sample-icon"><svg className="icon"><use href="#i-book"/></svg></span><div><strong>Take a closer look</strong><span>Start with an organizer's synthetic case.</span></div><button id="new-claim-inline" className="text-button" type="button">New claim</button></div>
      <div className="sample-controls"><label className="sr-only" htmlFor="sample">Organizer sample</label><select id="sample"><option value="">Choose a demo case</option><option value="CLM-SYN-001">001 · Covered collision</option><option value="CLM-SYN-002">002 · Missing document</option><option value="CLM-SYN-003">003 · Conflicting evidence</option><option value="CLM-SYN-004">004 · Mechanical exclusion</option></select><button id="load" className="button button-secondary" type="button">Load case</button></div>
    </section>
  </>);
}
