import React from "react";

export function Navigation() {
  return (
    <>
      <svg
        className="icon-library absolute w-0 h-0 overflow-hidden"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <symbol id="i-shield" viewBox="0 0 24 24">
          <path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z" />
          <path d="m8 12 3 3 5-6" />
        </symbol>
        <symbol id="i-file" viewBox="0 0 24 24">
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
          <path d="M14 3v6h6M8 13h8M8 17h5" />
        </symbol>
        <symbol id="i-photo" viewBox="0 0 24 24">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8" cy="8" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </symbol>
        <symbol id="i-upload" viewBox="0 0 24 24">
          <path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
        </symbol>
        <symbol id="i-check" viewBox="0 0 24 24">
          <path d="m5 12 4 4L19 6" />
        </symbol>
        <symbol id="i-plus" viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </symbol>
        <symbol id="i-book" viewBox="0 0 24 24">
          <path d="M12 5v16M3 3c5-1 7 0 9 2 2-2 4-3 9-2v16c-5-1-7 0-9 2-2-2-4-3-9-2z" />
        </symbol>
        <symbol id="i-close" viewBox="0 0 24 24">
          <path d="m6 6 12 12M6 18 18 6" />
        </symbol>
        <symbol id="i-download" viewBox="0 0 24 24">
          <path d="M12 3v13m-5-5 5 5 5-5M4 17v3h16v-3" />
        </symbol>
        <symbol id="i-clock" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </symbol>
        <symbol id="i-info" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v6M12 7h.01" />
        </symbol>
        <symbol id="i-lock" viewBox="0 0 24 24">
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
        </symbol>
        <symbol id="i-alert" viewBox="0 0 24 24">
          <path d="m12 3 10 18H2zM12 9v5M12 17h.01" />
        </symbol>
        <symbol id="i-chevrons" viewBox="0 0 24 24">
          <path d="m9 5 7 7-7 7" />
        </symbol>
      </svg>
      <a className="skip-link" href="#claim">
        Skip to claim form
      </a>
      <aside
        className="rail w-19.5 fixed [inset:0_auto_0_0] z-[5] flex flex-col items-center bg-[#102e3c] text-[#a5b9c3] [padding:24px_0]"
        aria-label="Workspace shortcuts"
      >
        <a
          className="brand-mark text-[#79e0c4] w-10.5 h-10.5 grid place-items-center no-underline"
          href="#main"
          aria-label="VeriClaim home"
        >
          <svg className="icon">
            <use href="#i-shield" />
          </svg>
        </a>
        <div className="rail-actions grid gap-3.5 mt-14">
          <button
            className="rail-button active w-11 h-11 [border:0] rounded-[12px] bg-transparent grid place-items-center text-inherit"
            id="new-claim"
            type="button"
            title="Start a new claim"
            aria-label="Start a new claim"
          >
            <svg className="icon">
              <use href="#i-plus" />
            </svg>
          </button>
          <button
            className="rail-button w-11 h-11 [border:0] rounded-[12px] bg-transparent grid place-items-center text-inherit"
            id="sample-shortcut"
            type="button"
            title="Explore demo cases"
            aria-label="Explore demo cases"
          >
            <svg className="icon">
              <use href="#i-book" />
            </svg>
          </button>
        </div>
        <span
          className="rail-footer mt-auto text-[18px] font-bold text-[#72909f] tracking-[-1px]"
          title="HackShield E2"
        >
          H<span>2</span>
        </span>
      </aside>
    </>
  );
}
