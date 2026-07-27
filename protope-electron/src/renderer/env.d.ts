/// <reference types="vite/client" />
/// <reference path="../shared/env.d.ts" />

declare namespace React {
  interface IframeHTMLAttributes<T> {
    /** Chromium/Electron: CSP for the embedded document (srcdoc). */
    csp?: string
  }
}
