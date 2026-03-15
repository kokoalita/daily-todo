export async function generatePKCE(): Promise<{ verifier: string; challenge: string }> {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  const verifier = btoa(String.fromCharCode(...array))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')

  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const challenge = btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')

  return { verifier, challenge }
}

export function buildAuthUrl(clientId: string, tenantId: string, challenge: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: `${window.location.origin}/auth/callback`,
    scope: 'openid Mail.Read offline_access',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    response_mode: 'query',
    prompt: 'select_account',
  })
  return `https://login.microsoftonline.com/${tenantId || 'common'}/oauth2/v2.0/authorize?${params}`
}
