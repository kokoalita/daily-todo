import { Trash2 } from 'lucide-react'
import type { Todo } from '../services/api'

const SOURCE_DOT: Record<string, string> = {
  outlook: 'var(--outlook)',
  gemini:  'var(--gemini)',
  carry:   'var(--carry)',
  manual:  'var(--manual)',
  ai:      'var(--text3)',
}

const PRIORITY_COLOR: Record<number, string> = {
  1: '#ff5a5a',
  2: 'var(--text3)',
  3: 'var(--border2)',
}

interface Props {
  todo: Todo
  isLast: boolean
  onToggle: () => void
  onDelete: () => void
}

export default function TodoItem({ todo, isLast, onToggle, onDelete }: Props) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: '12px 16px',
      borderBottom: isLast ? 'none' : '1px solid var(--border)',
      transition: 'background 0.1s',
      cursor: 'default',
    }}
      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg3)')}
      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
    >
      {/* Priority dot */}
      <div style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: PRIORITY_COLOR[todo.priority] || 'var(--text3)',
        flexShrink: 0,
        marginTop: 7,
      }} />

      {/* Checkbox */}
      <button
        onClick={onToggle}
        style={{
          width: 18,
          height: 18,
          borderRadius: 4,
          border: todo.done ? 'none' : '1px solid var(--border2)',
          background: todo.done ? 'var(--accent)' : 'transparent',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 1,
          transition: 'background 0.15s, border-color 0.15s',
        }}
      >
        {todo.done && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
            <path d="M1 4L3.5 6.5L9 1" stroke="#0f0f0f" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </button>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{
          fontSize: 14,
          lineHeight: 1.5,
          color: todo.done ? 'var(--text3)' : 'var(--text)',
          textDecoration: todo.done ? 'line-through' : 'none',
          textDecorationColor: 'var(--text3)',
        }}>
          {todo.text}
        </p>
        {todo.meta && (
          <p style={{
            fontSize: 11,
            fontFamily: 'var(--mono)',
            color: 'var(--text3)',
            marginTop: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <span style={{
              display: 'inline-block',
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: SOURCE_DOT[todo.source] || 'var(--text3)',
              flexShrink: 0,
            }} />
            {todo.meta}
          </p>
        )}
      </div>

      {/* Delete */}
      <button
        onClick={onDelete}
        style={{
          color: 'var(--text3)',
          opacity: 0,
          padding: 4,
          borderRadius: 4,
          transition: 'opacity 0.15s, color 0.15s',
          flexShrink: 0,
        }}
        onMouseEnter={e => (e.currentTarget.style.color = 'var(--danger)')}
        onMouseLeave={e => (e.currentTarget.style.color = 'var(--text3)')}
        className="delete-btn"
      >
        <Trash2 size={13} />
      </button>

      <style>{`
        div:hover .delete-btn { opacity: 1 !important; }
      `}</style>
    </div>
  )
}
