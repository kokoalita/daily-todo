import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, XCircle, ExternalLink } from 'lucide-react'
import {
  getSettings, saveSetting,
  getOutlookStatus, disconnectOutlook,
  getGeminiStatus,
} from '../services/api'
import { generatePKCE, buildAuthUrl } from '../services/pkce'

const sectionStyle: React.CSSProperties = {
  background: 'var(--bg2)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  padding: '1.25rem',
  marginBottom: '1rem',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontFamily: 'var(--mono)',
  color: 'var(--text3)',
  letterSpacing: '0.06em',
  marginBottom: 6,
  textTransform: 'uppercase' as const,
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 12px',
  background: 'var(--bg)',
  border: '1px solid var(--border)',
  borderRadius: 6,
  fontSize: 13,
  color: 'var(--text)',
  fontFamily: 'var(--mono)',
  outline: 'none',
  marginBottom: 12,
}

const btnStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: 'var(--bg3)',
  border: '1px solid var(--border)',
  borderRadius: 6,
  fontSize: 13,
  color: 'var(--text2)',
  cursor: 'pointer',
}

const tipStyle: React.CSSProperties = {
  fontSize: 11,
  fontFamily: 'var(--mono)',
  color: 'var(--text3)',
  lineHeight: 1.7,
  background: 'var(--bg)',
  border: '1px solid var(--border)',
  borderRadius: 6,
  padding: '10px 12px',
  marginTop: 12,
}

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
      {ok
        ? <CheckCircle2 size={14} color="var(--accent)" />
        : <XCircle size={14} color="var(--text3)" />}
      <span style={{ color: ok ? 'var(--accent)' : 'var(--text3)' }}>{label}</span>
    </div>
  )
}

export default function SettingsPage() {
  const qc = useQueryClient()
  const [saved, setSaved] = useState<string | null>(null)

  const { data: settings = {} } = useQuery({ queryKey: ['settings'], queryFn: getSettings })
  const { data: outlookStatus } = useQuery({ queryKey: ['outlook-status'], queryFn: getOutlookStatus, refetchInterval: 30_000 })
  const { data: geminiStatus } = useQuery({ queryKey: ['gemini-status'], queryFn: getGeminiStatus })

  const saveKey = async (key: string, value: string) => {
    await saveSetting(key, value)
    qc.invalidateQueries({ queryKey: ['settings'] })
    qc.invalidateQueries({ queryKey: ['gemini-status'] })
    setSaved(key)
    setTimeout(() => setSaved(null), 2000)
  }

  const handleSaveOnBlur = (key: string) => async (e: React.FocusEvent<HTMLInputElement>) => {
    if (e.target.value) await saveKey(key, e.target.value)
  }

  const disconnectMut = useMutation({
    mutationFn: disconnectOutlook,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['outlook-status'] }),
  })

  const handleConnectOutlook = async () => {
    const clientId = (document.getElementById('client-id') as HTMLInputElement)?.value
      || settings.azure_client_id || ''
    const tenantId = (document.getElementById('tenant-id') as HTMLInputElement)?.value
      || settings.azure_tenant_id || 'common'

    if (!clientId) { alert('Enter your Azure Client ID first'); return }
    await saveKey('azure_client_id', clientId)
    await saveKey('azure_tenant_id', tenantId)

    const { verifier, challenge } = await generatePKCE()
    sessionStorage.setItem('pkce_verifier', verifier)
    const url = buildAuthUrl(clientId, tenantId, challenge)
    window.location.href = url
  }

  const isConnected = outlookStatus?.connected ?? false

  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text3)', letterSpacing: '0.1em', marginBottom: 6 }}>
        CONFIGURATION
      </p>
      <h1 style={{ fontSize: 28, fontWeight: 300, color: 'var(--text)', letterSpacing: '-0.02em', marginBottom: '2rem' }}>
        Settings
      </h1>

      {saved && (
        <div style={{ ...tipStyle, borderColor: 'var(--accent)', color: 'var(--accent)', marginBottom: 12 }}>
          ✓ Saved
        </div>
      )}

      {/* Anthropic */}
      <div style={sectionStyle}>
        <h2 style={{ fontSize: 14, fontWeight: 500, marginBottom: '1rem', color: 'var(--text)' }}>
          Anthropic API
        </h2>
        <label style={labelStyle}>API Key</label>
        <input
          id="anthropic-key"
          style={inputStyle}
          type="password"
          defaultValue={settings.anthropic_api_key ? '••••••••' : ''}
          placeholder="sk-ant-..."
          onBlur={handleSaveOnBlur('anthropic_api_key')}
        />
        <div style={tipStyle}>
          Get your key at <a href="https://console.anthropic.com" target="_blank" rel="noreferrer" style={{ color: 'var(--outlook)' }}>console.anthropic.com</a>.
          Used to call Claude Sonnet for AI synthesis. Stored locally only.
        </div>
      </div>

      {/* Outlook */}
      <div style={sectionStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>Outlook / Microsoft Graph</h2>
          <StatusBadge ok={isConnected} label={isConnected ? 'Connected' : 'Not connected'} />
        </div>

        <label style={labelStyle}>Azure App (Client) ID</label>
        <input
          id="client-id"
          style={inputStyle}
          type="text"
          defaultValue={settings.azure_client_id || ''}
          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
          onBlur={handleSaveOnBlur('azure_client_id')}
        />

        <label style={labelStyle}>Tenant ID</label>
        <input
          id="tenant-id"
          style={inputStyle}
          type="text"
          defaultValue={settings.azure_tenant_id || 'common'}
          placeholder="common (personal) or your-tenant-id (corporate)"
          onBlur={handleSaveOnBlur('azure_tenant_id')}
        />

        <label style={labelStyle}>Max unread emails to scan</label>
        <input
          style={inputStyle}
          type="number"
          defaultValue={settings.max_emails || '10'}
          min={1}
          max={50}
          onBlur={handleSaveOnBlur('max_emails')}
        />

        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ ...btnStyle, background: 'var(--accent)', color: '#0f0f0f', borderColor: 'var(--accent)', fontWeight: 500 }}
            onClick={handleConnectOutlook}>
            {isConnected ? 'Reconnect Outlook' : 'Connect Outlook'}
          </button>
          {isConnected && (
            <button style={btnStyle} onClick={() => disconnectMut.mutate()}>
              Disconnect
            </button>
          )}
        </div>

        <div style={tipStyle}>
          <strong style={{ color: 'var(--text2)' }}>Azure setup:</strong>{' '}
          <a href="https://portal.azure.com" target="_blank" rel="noreferrer" style={{ color: 'var(--outlook)' }}>
            portal.azure.com <ExternalLink size={10} style={{ display: 'inline' }} />
          </a>
          {' '}→ Azure Active Directory → App registrations → New registration.<br />
          Redirect URI: <code style={{ color: 'var(--accent)' }}>http://localhost:5173/auth/callback</code> (type: SPA).<br />
          API permission: <code style={{ color: 'var(--accent)' }}>Mail.Read</code> (Delegated).
        </div>
      </div>

      {/* Gemini */}
      <div style={sectionStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>Countersoft Gemini</h2>
          <StatusBadge ok={geminiStatus?.configured ?? false} label={
            geminiStatus?.configured
              ? `Connected · ${geminiStatus.auth_mode === 'token' ? 'API token' : 'password'}`
              : 'Not configured'
          } />
        </div>

        <label style={labelStyle}>Base URL</label>
        <input
          style={inputStyle}
          type="text"
          defaultValue={settings.gemini_url || ''}
          placeholder="https://gemini.yourcompany.com"
          onBlur={handleSaveOnBlur('gemini_url')}
        />

        <label style={labelStyle}>Username</label>
        <input
          style={inputStyle}
          type="text"
          defaultValue={settings.gemini_user || ''}
          placeholder="your.email@company.com"
          onBlur={handleSaveOnBlur('gemini_user')}
        />

        <div style={{
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          padding: '12px 14px',
          marginBottom: 12,
        }}>
          <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text3)', marginBottom: 10 }}>
            AUTH METHOD — fill one, leave the other blank
          </p>

          <label style={labelStyle}>API Token <span style={{ color: 'var(--accent)', fontWeight: 400 }}>(recommended)</span></label>
          <input
            style={{ ...inputStyle, marginBottom: 10 }}
            type="password"
            defaultValue={settings.gemini_api_token ? '••••••••' : ''}
            placeholder="your-api-token"
            onBlur={handleSaveOnBlur('gemini_api_token')}
          />

          <label style={labelStyle}>Password <span style={{ color: 'var(--text3)', fontWeight: 400 }}>(fallback)</span></label>
          <input
            style={{ ...inputStyle, marginBottom: 0 }}
            type="password"
            defaultValue={settings.gemini_pass ? '••••••••' : ''}
            placeholder="••••••••"
            onBlur={handleSaveOnBlur('gemini_pass')}
          />
        </div>

        <label style={labelStyle}>Max Gemini items to pull</label>
        <input
          style={inputStyle}
          type="number"
          defaultValue={settings.max_gemini || '15'}
          min={1}
          max={50}
          onBlur={handleSaveOnBlur('max_gemini')}
        />

        <div style={tipStyle}>
          <strong style={{ color: 'var(--text2)' }}>API token:</strong> In Gemini, go to your profile → API Keys → Generate.
          Token auth is preferred — it doesn't expire with your password and can be revoked independently.
        </div>
      </div>
    </div>
  )
}
