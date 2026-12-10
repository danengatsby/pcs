let resetToken = ''

// Capture the one-time capability before telemetry or routing can observe the URL.
export function capturePasswordResetToken(): void {
  if (window.location.pathname !== '/auth/password-reset/complete') return
  const fragment = window.location.hash.slice(1)
  if (/^[A-Za-z0-9_-]{43}$/.test(fragment)) resetToken = fragment
  if (window.location.hash || window.location.search) {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  }
}

export function readPasswordResetToken(): string { return resetToken }
export function clearPasswordResetToken(): void { resetToken = '' }
