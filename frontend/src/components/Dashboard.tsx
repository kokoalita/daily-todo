import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Sparkles, Plus, Loader2 } from 'lucide-react'
import { getTodos, generateTodos, createTodo, updateTodo, deleteTodo, carryOver, getSettings } from '../services/api'
import TodoItem from './TodoItem'
import type { Todo, Source } from '../services/api'

const today = format(new Date(), 'yyyy-MM-dd')

const SOURCE_ORDER: Source[] = ['carry', 'outlook', 'gemini', 'manual', 'ai']

const SOURCE_LABELS: Record<string, string> = {
  carry: 'Carried over',
  outlook: 'From Outlook',
  gemini: 'From Gemini',
  manual: 'Manual',
  ai: 'AI generated',
}

export default function Dashboard() {
  const qc = useQueryClient()
  const [manualText, setManualText] = useState('')
  const [genStatus, setGenStatus] = useState<string | null>(null)

  const { data: todos = [], isLoading } = useQuery({
    queryKey: ['todos', today],
    queryFn: () => getTodos(today),
  })

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
  })

  const generateMut = useMutation({
    mutationFn: async () => {
      setGenStatus('Fetching sources...')
      const maxEmails = parseInt(settings?.max_emails || '10')
      const maxGemini = parseInt(settings?.max_gemini || '15')
      return generateTodos(today, maxEmails, maxGemini)
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['todos', today] })
      const { sources } = result
      setGenStatus(
        `Generated ${result.generated} items · Outlook: ${sources.outlook === 'ok' ? '✓' : sources.outlook} · Gemini: ${sources.gemini === 'ok' ? '✓' : sources.gemini} · Carried: ${sources.carried}`
      )
      setTimeout(() => setGenStatus(null), 6000)
    },
    onError: (e: Error) => {
      setGenStatus(`Error: ${e.message}`)
      setTimeout(() => setGenStatus(null), 8000)
    },
  })

  const carryMut = useMutation({
    mutationFn: carryOver,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['todos', today] }),
  })

  const toggleMut = useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => updateTodo(id, { done }),
    onMutate: async ({ id, done }) => {
      await qc.cancelQueries({ queryKey: ['todos', today] })
      qc.setQueryData<Todo[]>(['todos', today], old =>
        old?.map(t => t.id === id ? { ...t, done } : t) ?? []
      )
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['todos', today] }),
  })

  const deleteMut = useMutation({
    mutationFn: deleteTodo,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['todos', today] })
      qc.setQueryData<Todo[]>(['todos', today], old => old?.filter(t => t.id !== id) ?? [])
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['todos', today] }),
  })

  const addManual = async () => {
    if (!manualText.trim()) return
    await createTodo({ text: manualText.trim(), source: 'manual', date: today })
    setManualText('')
    qc.invalidateQueries({ queryKey: ['todos', today] })
  }

  // Group todos by source
  const grouped = SOURCE_ORDER.reduce<Record<string, Todo[]>>((acc, src) => {
    const items = todos.filter(t => t.source === src)
    if (items.length) acc[src] = items
    return acc
  }, {})

  const doneCount = todos.filter(t => t.done).length
  const totalCount = todos.length
  const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100)

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text3)', letterSpacing: '0.1em', marginBottom: 6 }}>
          {format(new Date(), 'EEEE, d MMMM yyyy').toUpperCase()}
        </p>
        <h1 style={{ fontSize: 28, fontWeight: 300, color: 'var(--text)', letterSpacing: '-0.02em' }}>
          Today's list
        </h1>
      </div>

      {/* Progress bar */}
      {totalCount > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text3)' }}>
              {doneCount}/{totalCount} done
            </span>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: pct === 100 ? 'var(--accent)' : 'var(--text3)' }}>
              {pct}%
            </span>
          </div>
          <div style={{ height: 2, background: 'var(--border)', borderRadius: 1 }}>
            <div style={{
              height: 2,
              width: `${pct}%`,
              background: 'var(--accent)',
              borderRadius: 1,
              transition: 'width 0.4s ease',
            }} />
          </div>
        </div>
      )}

      {/* Generate button */}
      <button
        onClick={() => generateMut.mutate()}
        disabled={generateMut.isPending}
        style={{
          width: '100%',
          padding: '12px 16px',
          background: generateMut.isPending ? 'var(--bg3)' : 'var(--accent)',
          color: generateMut.isPending ? 'var(--text2)' : '#0f0f0f',
          border: 'none',
          borderRadius: 'var(--r2)',
          fontSize: 14,
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          marginBottom: 8,
          cursor: generateMut.isPending ? 'not-allowed' : 'pointer',
          transition: 'opacity 0.15s',
        }}
      >
        {generateMut.isPending
          ? <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Generating...</>
          : <><Sparkles size={15} /> Generate today's list</>
        }
      </button>

      {/* Carry over button (subtle) */}
      <button
        onClick={() => carryMut.mutate()}
        disabled={carryMut.isPending}
        style={{
          width: '100%',
          padding: '8px',
          background: 'transparent',
          border: '1px solid var(--border)',
          borderRadius: 'var(--r)',
          fontSize: 12,
          color: 'var(--text3)',
          marginBottom: '1.5rem',
          transition: 'border-color 0.15s, color 0.15s',
        }}
        onMouseEnter={e => { (e.target as HTMLButtonElement).style.color = 'var(--text2)'; (e.target as HTMLButtonElement).style.borderColor = 'var(--border2)' }}
        onMouseLeave={e => { (e.target as HTMLButtonElement).style.color = 'var(--text3)'; (e.target as HTMLButtonElement).style.borderColor = 'var(--border)' }}
      >
        ↑ Carry undone items from yesterday
      </button>

      {/* Status message */}
      {genStatus && (
        <div style={{
          padding: '10px 14px',
          background: 'var(--bg3)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--r)',
          fontSize: 12,
          fontFamily: 'var(--mono)',
          color: 'var(--text2)',
          marginBottom: '1rem',
          lineHeight: 1.5,
        }}>
          {genStatus}
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text3)', fontSize: 13 }}>
          Loading...
        </div>
      )}

      {/* Grouped todos */}
      {Object.entries(grouped).map(([src, items]) => (
        <div key={src} style={{ marginBottom: '1.5rem' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 8,
          }}>
            <span style={{
              fontFamily: 'var(--mono)',
              fontSize: 10,
              letterSpacing: '0.1em',
              color: 'var(--text3)',
              textTransform: 'uppercase',
            }}>
              {SOURCE_LABELS[src] || src}
            </span>
            <span style={{
              fontFamily: 'var(--mono)',
              fontSize: 10,
              color: 'var(--text3)',
              background: 'var(--bg3)',
              padding: '1px 6px',
              borderRadius: 99,
            }}>
              {items.filter(t => !t.done).length}/{items.length}
            </span>
          </div>
          <div style={{
            background: 'var(--bg2)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r2)',
            overflow: 'hidden',
          }}>
            {items.map((todo, i) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                isLast={i === items.length - 1}
                onToggle={() => toggleMut.mutate({ id: todo.id, done: !todo.done })}
                onDelete={() => deleteMut.mutate(todo.id)}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Empty state */}
      {!isLoading && todos.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '4rem 2rem',
          color: 'var(--text3)',
          border: '1px dashed var(--border)',
          borderRadius: 'var(--r2)',
          marginBottom: '1.5rem',
        }}>
          <p style={{ fontSize: 13, marginBottom: 8 }}>No items for today</p>
          <p style={{ fontSize: 12, fontFamily: 'var(--mono)' }}>
            Click "Generate today's list" or add one manually below
          </p>
        </div>
      )}

      {/* Manual add */}
      <div style={{
        display: 'flex',
        gap: 8,
        marginTop: '0.5rem',
      }}>
        <input
          value={manualText}
          onChange={e => setManualText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && addManual()}
          placeholder="Add a task manually..."
          style={{
            flex: 1,
            padding: '10px 14px',
            background: 'var(--bg2)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r)',
            fontSize: 14,
            color: 'var(--text)',
            outline: 'none',
          }}
          onFocus={e => (e.target.style.borderColor = 'var(--border2)')}
          onBlur={e => (e.target.style.borderColor = 'var(--border)')}
        />
        <button
          onClick={addManual}
          style={{
            padding: '10px 14px',
            background: 'var(--bg3)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r)',
            color: 'var(--text2)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            transition: 'border-color 0.15s, color 0.15s',
          }}
          onMouseEnter={e => { (e.target as HTMLButtonElement).style.color = 'var(--accent)'; (e.target as HTMLButtonElement).style.borderColor = 'var(--border2)' }}
          onMouseLeave={e => { (e.target as HTMLButtonElement).style.color = 'var(--text2)'; (e.target as HTMLButtonElement).style.borderColor = 'var(--border)' }}
        >
          <Plus size={14} /> Add
        </button>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}
