import React from "react";

export function ClaimForm() {
  return (<>
<form id="claim">
        <section className="panel" aria-labelledby="details-title">
          <div className="panel-heading"><div className="heading-icon"><svg className="icon"><use href="#i-file"/></svg></div><div><h2 id="details-title">Claim details</h2><p>Start with what happened.</p></div><span className="section-tag">Dossier</span></div>
          <div className="field-grid">
            <label>Claim reference<input id="claim_id" placeholder="e.g. CLM-2026-001" required maxLength="100" autoComplete="off"/></label>
            <label>Accident date<input id="incident_date" type="date" required/></label>
            <label>Event type<select id="incident_type"><option value="collision">Collision</option><option value="mechanical_failure">Mechanical failure</option><option value="other">Other</option></select></label>
            <label>Claimed amount<div className="input-affix"><span>€</span><input id="amount" type="number" min="0" max="100000000" step="0.01" placeholder="0.00" required/><span>EUR</span></div></label>
          </div>
          <label className="last-field">What happened?<textarea id="description" rows="3" placeholder="Describe the incident, where the vehicle was hit, and any relevant details…" required maxLength="6000"></textarea></label>
        </section>
        <section className="panel" aria-labelledby="documents-title">
          <div className="panel-heading"><div className="heading-icon"><svg className="icon"><use href="#i-photo"/></svg></div><div><h2 id="documents-title">Supporting evidence</h2><p>Give the claim a clearer picture.</p></div></div>
          <div className="upload-grid">
            <div className="upload-field"><div className="upload-title"><strong>Damage photo</strong><button id="remove-photo" className="text-button" type="button" hidden>Remove</button></div><label className="upload-zone" id="photo-zone"><input id="photo" className="file-input" type="file" accept=".jpg,.jpeg,.png,.webp" aria-label="Upload damage photo"/><img id="photo-preview" alt="Selected vehicle damage photo" hidden/><span className="upload-content"><span className="upload-icon"><svg className="icon"><use href="#i-photo"/></svg></span><strong id="photo-name">Drop a photo, or <span>browse</span></strong><small id="photo-hint">JPG, PNG or WebP · up to 5 MB</small></span></label></div>
            <div className="upload-field"><div className="upload-title"><strong>Repair estimate</strong><button id="remove-repair" className="text-button" type="button" hidden>Remove</button></div><label className="upload-zone" id="repair-zone"><input id="repair" className="file-input" type="file" accept=".pdf,.txt" aria-label="Upload repair estimate"/><span className="upload-content"><span className="upload-icon"><svg className="icon"><use href="#i-file"/></svg></span><strong id="repair-name">Drop a document, or <span>browse</span></strong><small id="repair-hint">PDF or TXT · up to 5 MB</small></span></label></div>
          </div>
          <p className="field-note"><svg className="icon"><use href="#i-info"/></svg>Use clear photos and text-based PDFs. Missing evidence may require review.</p>
        </section>
        <details id="policy-details" className="panel policy-panel" open>
          <summary><span className="heading-icon"><svg className="icon"><use href="#i-shield"/></svg></span><span><h2>Policy &amp; coverage</h2><span className="summary-description" id="policy-summary">The terms behind the decision.</span></span><svg className="icon summary-chevron"><use href="#i-chevrons"/></svg></summary>
          <div className="policy-body">
            <div className="field-grid"><label>Policy reference<input id="policy_id" placeholder="e.g. POL-001" required maxLength="100" autoComplete="off"/></label><label>Deductible<div className="input-affix"><span>€</span><input id="deductible" type="number" min="0" max="100000000" step="0.01" placeholder="0.00" required/><span>EUR</span></div></label><label>Valid from<input id="effective_from" type="date" required/></label><label>Valid until<input id="effective_to" type="date" required/></label></div>
            <label>Coverage types<input id="coverage" placeholder="collision_damage, theft, glass" required/><span className="input-help">Separate the policy's coverage types with commas.</span></label>
            <div className="wording-heading"><label htmlFor="contract">Policy wording</label><div className="wording-actions"><label className="file-button" htmlFor="contract_file"><svg className="icon"><use href="#i-upload"/></svg><span id="contract-name">Import PDF / text</span><input id="contract_file" className="file-input" type="file" accept=".pdf,.txt,.md" aria-label="Import policy wording file"/></label><button className="text-button" id="remove-contract_file" type="button" hidden>Remove</button></div></div>
            <textarea id="contract" rows="5" placeholder="Paste the policy clauses here, or import a PDF or text file above." required maxLength="100000" aria-label="Policy wording"></textarea>
            <p className="input-help" id="contract-hint">An imported file replaces the wording above for this assessment.</p>
          </div>
        </details>
        <div className="submit-area"><p><svg className="icon"><use href="#i-lock"/></svg>Use only authorized, redacted claim documents.</p><button id="submit" className="button button-primary" type="submit"><svg className="icon"><use href="#i-shield"/></svg><span id="submit-label">Assess claim</span></button></div>
      </form>
  </>);
}
