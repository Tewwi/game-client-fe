/**
 * Copies text to clipboard with robust fallbacks.
 * Handles HTTPS/localhost (navigator.clipboard) and HTTP / LAN IPs (execCommand).
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false

  // 1. Modern Clipboard API (works on secure contexts: https, localhost)
  if (navigator?.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Permission denied or insecure context, fallback below
    }
  }

  // 2. Hidden textarea fallback for HTTP, LAN IP (192.168.x.x), older mobile browsers
  try {
    const textArea = document.createElement("textarea")
    textArea.value = text
    textArea.style.position = "fixed"
    textArea.style.left = "-9999px"
    textArea.style.top = "-9999px"
    textArea.style.opacity = "0"
    textArea.setAttribute("readonly", "")
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    const successful = document.execCommand("copy")
    document.body.removeChild(textArea)
    return successful
  } catch {
    return false
  }
}
