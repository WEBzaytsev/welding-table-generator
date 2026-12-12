export function downloadFile(content: BlobPart | Blob, filename: string, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type })
  const url = URL.createObjectURL(blob), anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  queueMicrotask(() => URL.revokeObjectURL(url))
}

const copyText = async (value: string) => {
  if (navigator.clipboard?.writeText) try {
    await navigator.clipboard.writeText(value)
    return
  } catch { /* use the selection-based fallback below */ }
  const input = document.createElement('textarea')
  input.value = value
  input.style.position = 'fixed'
  input.style.opacity = '0'
  document.body.append(input)
  input.select()
  const copied = document.execCommand('copy')
  input.remove()
  if (!copied) throw new Error('Буфер обмена недоступен')
}

export async function shareProjectLink(title: string, url: string): Promise<'shared' | 'copied'> {
  if (navigator.share) try {
    await navigator.share({ title, url })
    return 'shared'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
  }
  await copyText(url)
  return 'copied'
}
