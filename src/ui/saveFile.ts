/**
 * Hands a file to the user: the share sheet where the browser can share files (iPhone over HTTPS),
 * otherwise a download. Cancelling the share sheet is a quiet no-op.
 */
export async function saveFile(file: File): Promise<void> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      // Anything else (e.g. NotAllowedError when the tap's user activation has expired): download instead.
    }
  }
  download(file)
}

function download(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  // Revoke on the next tick: some browsers start reading the URL only after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
