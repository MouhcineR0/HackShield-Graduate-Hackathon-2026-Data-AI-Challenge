import React from "react";

export function ClaimForm() {
  return (
    <>
      <form id="claim">
        <section className="panel" aria-labelledby="details-title">
          <div className="panel-heading flex items-center gap-3 mb-6">
            <div className="heading-icon grid place-items-center w-10 h-10 bg-[#edf2fb] rounded-[10px] text-[#315287] [flex:none]">
              <svg className="icon">
                <use href="#i-file" />
              </svg>
            </div>
            <div>
              <h2 id="details-title">Claim details</h2>
              <p>Start with what happened.</p>
            </div>
            <span className="section-tag ml-auto text-[#738591] [border:1px_solid_var(--line)] rounded-[5px] text-[11px] [padding:3px_8px]">
              Dossier
            </span>
          </div>
          <div className="field-grid grid grid-cols-[1fr_1fr] [gap:0_18px]">
            <label>
              Claim reference
              <input
                id="claim_id"
                placeholder="e.g. CLM-2026-001"
                required
                maxLength="100"
                autoComplete="off"
              />
            </label>
            <label>
              Accident date
              <input id="incident_date" type="date" required />
            </label>
            <label>
              Event type
              <select id="incident_type">
                <option value="collision">Collision</option>
                <option value="mechanical_failure">Mechanical failure</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              Claimed amount
              <div className="input-affix flex items-center [border:1px_solid_#d7e1e6] rounded-[7px] mt-[7px] [padding:0_12px] gap-[9px] text-[14px] font-normal text-[var(--muted)]">
                <span>â‚¬</span>
                <input
                  id="amount"
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  placeholder="0.00"
                  required
                />
                <span>EUR</span>
              </div>
            </label>
          </div>
          <label className="last-field mb-0">
            What happened?
            <textarea
              id="description"
              rows="3"
              placeholder="Describe the incident, where the vehicle was hit, and any relevant detailsâ€¦"
              required
              maxLength="6000"
            ></textarea>
          </label>
        </section>
        <section className="panel" aria-labelledby="documents-title">
          <div className="panel-heading flex items-center gap-3 mb-6">
            <div className="heading-icon grid place-items-center w-10 h-10 bg-[#edf2fb] rounded-[10px] text-[#315287] [flex:none]">
              <svg className="icon">
                <use href="#i-photo" />
              </svg>
            </div>
            <div>
              <h2 id="documents-title">Supporting evidence</h2>
              <p>Give the claim a clearer picture.</p>
            </div>
          </div>
          <div className="upload-grid grid grid-cols-[1fr_1fr] gap-4">
            <div className="upload-field min-w-0">
              <div className="upload-title flex justify-between items-center gap-2 mb-[9px] min-h-[22px]">
                <strong>Damage photo</strong>
                <button
                  id="remove-photo"
                  className="text-button"
                  type="button"
                  hidden
                >
                  Remove
                </button>
              </div>
              <label
                className="upload-zone min-h-[170px] relative m-0 flex items-center justify-center [border:1px_dashed_#bdcfd6] rounded-[10px] bg-[#fafcfd] text-center cursor-pointer overflow-hidden [transition:background_.2s,border-color_.2s]"
                id="photo-zone"
              >
                <input
                  id="photo"
                  className="file-input absolute [inset:0] w-full h-full m-0 [opacity:0] cursor-pointer z-[2] text-[16px]"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  aria-label="Upload damage photo"
                />
                <img
                  id="photo-preview"
                  alt="Selected vehicle damage photo"
                  hidden
                />
                <span className="upload-content flex flex-col items-center gap-[9px] [padding:18px_12px] w-full min-w-0">
                  <span className="upload-icon grid place-items-center bg-[#edf3f5] text-[#698592] rounded-[11px] w-10 h-10 mb-[3px]">
                    <svg className="icon">
                      <use href="#i-photo" />
                    </svg>
                  </span>
                  <strong id="photo-name">
                    Drop a photo, or <span>browse</span>
                  </strong>
                  <small id="photo-hint">JPG, PNG or WebP Â· up to 5 MB</small>
                </span>
              </label>
            </div>
            <div className="upload-field min-w-0">
              <div className="upload-title flex justify-between items-center gap-2 mb-[9px] min-h-[22px]">
                <strong>Repair estimate</strong>
                <button
                  id="remove-repair"
                  className="text-button"
                  type="button"
                  hidden
                >
                  Remove
                </button>
              </div>
              <label
                className="upload-zone min-h-[170px] relative m-0 flex items-center justify-center [border:1px_dashed_#bdcfd6] rounded-[10px] bg-[#fafcfd] text-center cursor-pointer overflow-hidden [transition:background_.2s,border-color_.2s]"
                id="repair-zone"
              >
                <input
                  id="repair"
                  className="file-input absolute [inset:0] w-full h-full m-0 [opacity:0] cursor-pointer z-[2] text-[16px]"
                  type="file"
                  accept=".pdf,.txt"
                  aria-label="Upload repair estimate"
                />
                <span className="upload-content flex flex-col items-center gap-[9px] [padding:18px_12px] w-full min-w-0">
                  <span className="upload-icon grid place-items-center bg-[#edf3f5] text-[#698592] rounded-[11px] w-10 h-10 mb-[3px]">
                    <svg className="icon">
                      <use href="#i-file" />
                    </svg>
                  </span>
                  <strong id="repair-name">
                    Drop a document, or <span>browse</span>
                  </strong>
                  <small id="repair-hint">PDF or TXT Â· up to 5 MB</small>
                </span>
              </label>
            </div>
          </div>
          <p className="field-note mt-4 flex gap-[7px] items-start text-[12px] text-[var(--muted)] leading-[1.6]">
            <svg className="icon">
              <use href="#i-info" />
            </svg>
            Use clear photos and text-based PDFs. Missing evidence may require
            review.
          </p>
        </section>
        <details id="policy-details" className="panel policy-panel p-0" open>
          <summary>
            <span className="heading-icon grid place-items-center w-10 h-10 bg-[#edf2fb] rounded-[10px] text-[#315287] [flex:none]">
              <svg className="icon">
                <use href="#i-shield" />
              </svg>
            </span>
            <span>
              <h2>Policy &amp; coverage</h2>
              <span
                className="summary-description block font-normal"
                id="policy-summary"
              >
                The terms behind the decision.
              </span>
            </span>
            <svg className="icon summary-chevron w-[17px] h-[17px] text-[#6a828e] ml-auto [transition:transform_.2s]">
              <use href="#i-chevrons" />
            </svg>
          </summary>
          <div className="policy-body [border-top:1px_solid_#edf1f4] [padding:23px_25px_25px]">
            <div className="field-grid grid grid-cols-[1fr_1fr] [gap:0_18px]">
              <label>
                Policy reference
                <input
                  id="policy_id"
                  placeholder="e.g. POL-001"
                  required
                  maxLength="100"
                  autoComplete="off"
                />
              </label>
              <label>
                Deductible
                <div className="input-affix flex items-center [border:1px_solid_#d7e1e6] rounded-[7px] mt-[7px] [padding:0_12px] gap-[9px] text-[14px] font-normal text-[var(--muted)]">
                  <span>â‚¬</span>
                  <input
                    id="deductible"
                    type="number"
                    min="0"
                    max="100000000"
                    step="0.01"
                    placeholder="0.00"
                    required
                  />
                  <span>EUR</span>
                </div>
              </label>
              <label>
                Valid from
                <input id="effective_from" type="date" required />
              </label>
              <label>
                Valid until
                <input id="effective_to" type="date" required />
              </label>
            </div>
            <label>
              Coverage types
              <input
                id="coverage"
                placeholder="collision_damage, theft, glass"
                required
              />
              <span className="input-help block text-[12px] text-[#738793] font-normal mt-[7px] leading-[1.6]">
                Separate the policy's coverage types with commas.
              </span>
            </label>
            <div className="wording-heading flex items-center justify-between flex-wrap gap-2.5 mt-5 mb-[9px]">
              <label htmlFor="contract">Policy wording</label>
              <div className="wording-actions flex gap-2 items-center min-w-0">
                <label
                  className="file-button relative flex items-center gap-1.5 text-[var(--brand)] m-0 text-[12px] cursor-pointer max-w-[230px]"
                  htmlFor="contract_file"
                >
                  <svg className="icon">
                    <use href="#i-upload" />
                  </svg>
                  <span id="contract-name">Import PDF / text</span>
                  <input
                    id="contract_file"
                    className="file-input absolute [inset:0] w-full h-full m-0 [opacity:0] cursor-pointer z-[2] text-[16px]"
                    type="file"
                    accept=".pdf,.txt,.md"
                    aria-label="Import policy wording file"
                  />
                </label>
                <button
                  className="text-button"
                  id="remove-contract_file"
                  type="button"
                  hidden
                >
                  Remove
                </button>
              </div>
            </div>
            <textarea
              id="contract"
              rows="5"
              placeholder="Paste the policy clauses here, or import a PDF or text file above."
              required
              maxLength="100000"
              aria-label="Policy wording"
            ></textarea>
            <p
              className="input-help block text-[12px] text-[#738793] font-normal mt-[7px] leading-[1.6]"
              id="contract-hint"
            >
              An imported file replaces the wording above for this assessment.
            </p>
          </div>
        </details>
        <div className="submit-area flex justify-between items-center gap-4.5 [padding:2px_0_0]">
          <p>
            <svg className="icon">
              <use href="#i-lock" />
            </svg>
            Use only authorized, redacted claim documents.
          </p>
          <button
            id="submit"
            className="button button-primary text-white bg-[var(--brand)] [box-shadow:0_3px_5px_#1648a612]"
            type="submit"
          >
            <svg className="icon">
              <use href="#i-shield" />
            </svg>
            <span id="submit-label">Assess claim</span>
          </button>
        </div>
      </form>
    </>
  );
}
