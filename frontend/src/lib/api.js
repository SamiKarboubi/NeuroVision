const OFFLINE = 'The model is not answering. Check that the API is running, then try again.'

// Send one image to the model. Throws an Error with a message fit for display.
export async function readScan(blob, name) {
  const body = new FormData()
  body.append('file', blob, name)

  const response = await fetch('/api/predict', { method: 'POST', body }).catch(() => null)
  if (response?.ok) return response.json()

  const detail = await response?.json().then((json) => json.detail, () => null)
  throw new Error(typeof detail === 'string' ? detail : OFFLINE)
}
