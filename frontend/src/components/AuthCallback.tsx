import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { connectOutlook } from '../services/api'

export default function AuthCallback() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('Connecting Outlook...')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const run = async () => {
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      const verifier = sessionStorage.getItem('pkce_verifier')

      if (!code) {
        setError('No authorization code found in URL.')
        return
      }
      if (!verifier) {
        setError('PKCE verifier missing — please start the login again from Settings.')
        return
      }

      try {
        await connectOutlook(code, verifier)
        sessionStorage.removeItem('pkce_verifier')
        setStatus('Outlook connected! Redirecting...')
        setTimeout(() => navigate('/settings'), 1500)
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        setError(`Connection failed: ${msg}`)
      }
    }
    run()
  }, [navigate])

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg)',
      flexDirection: 'column',
      gap: 16,
    }}>
      {error ? (
        <>
          <div style={{
            padding: '16px 24px',
            background: 'var(--bg2)',
            border: '1px solid #ff5a5a44',
            borderRadius: 10,
            color: '#ff5a5a',
            fontSize: 14,
            maxWidth: 440,
            textAlign: 'center',
          }}>
            {error}
          </div>
          <button
            onClick={() => navigate('/settings')}
            style={{
              padding: '8px 20px',
              background: 'var(--bg3)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              color: 'var(--text2)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Back to Settings
          </button>
        </>
      ) : (
        <>
          <div style={{
            width: 32,
            height: 32,
            border: '2px solid var(--accent)',
            borderTopColor: 'transparent',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }} />
          <p style={{ color: 'var(--text2)', fontSize: 14, fontFamily: 'var(--mono)' }}>
            {status}
          </p>
        </>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
