'use client';
import { useState, useEffect, useCallback, useRef } from 'react';

// ─── Helpers ───────────────────────────────────────────────────────────────
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function getISOWeek(d) {
  const jan4 = new Date(d.getFullYear(), 0, 4);
  const start = new Date(jan4);
  start.setDate(jan4.getDate() - jan4.getDay() + 1);
  return Math.ceil(((d - start) / 86400000 + 1) / 7);
}
function weekKey(offset) {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + 1 + offset * 7);
  return `${d.getFullYear()}-W${String(getISOWeek(d)).padStart(2, '0')}`;
}
function weekDates(offset) {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + 1 + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const dd = new Date(d); dd.setDate(d.getDate() + i); return dd;
  });
}
function fmtDate(d) { return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
function quarterKey(offset) {
  const d = new Date();
  const total = d.getMonth() + d.getFullYear() * 12 + offset * 3;
  return `${Math.floor(total / 12)}-Q${Math.floor((total % 12) / 3) + 1}`;
}
function timeAgo(ms) {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
}
function escHtml(str) {
  return (str || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}
function confetti(x, y) {
  const colors = ['#b8e8a0', '#3a6840', '#a8a490', '#d0c8b4', '#7ab050', '#1c4d37'];
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-particle';
    p.style.cssText = `left:${x + (Math.random() - 0.5) * 40}px;top:${y}px;background:${colors[i % colors.length]};transform:rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1300);
  }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = 'sine'; o.frequency.setValueAtTime(600, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.15);
    g.gain.setValueAtTime(0.3, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    o.start(); o.stop(ctx.currentTime + 0.2);
  } catch (_) {}
}

const S = {
  wrap: { maxWidth: 1100, margin: '0 auto', padding: '28px 24px' },
  card: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '22px 24px', boxShadow: 'var(--shadow)', marginBottom: 20 },
  title: { fontSize: '1rem', fontWeight: 'bold', color: 'var(--brown)', marginBottom: 16, letterSpacing: '.03em', borderLeft: '3px solid var(--pink)', paddingLeft: 10 },
  grid2: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 },
  input: { border: '1px solid var(--border)', borderRadius: 8, padding: '7px 12px', fontSize: '.9rem', background: 'var(--bg)', color: 'var(--text)', outline: 'none', fontFamily: 'inherit' },
  btn: { background: 'var(--brown)', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 16px', fontSize: '.88rem', cursor: 'pointer', fontFamily: 'inherit' },
  btnOutline: { background: 'none', border: '1px solid var(--border)', color: 'var(--brown)', borderRadius: 8, padding: '6px 14px', fontSize: '.88rem', cursor: 'pointer', fontFamily: 'inherit' },
  empty: { textAlign: 'center', color: 'var(--text3)', padding: '30px 0', fontSize: '.9rem' },
  textarea: { width: '100%', minHeight: 80, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--bg)', padding: '10px 14px', fontSize: '.9rem', color: 'var(--text)', resize: 'vertical', outline: 'none', fontFamily: 'inherit', lineHeight: 1.5 },
};

// ─── Default data shape ────────────────────────────────────────────────────
const DEFAULT_DATA = {
  weeks: {},
  habits: [
    { id: 'h1', label: 'Exercise', icon: '🏃', section: 'daily', goal: 5 },
    { id: 'h2', label: 'Read', icon: '📚', section: 'daily', goal: 7 },
    { id: 'h3', label: 'Hydrate', icon: '💧', section: 'daily', goal: 7 },
    { id: 'h4', label: 'Meditate', icon: '🧘', section: 'devotional', goal: 5 },
  ],
  habitLogs: [],
  quarters: {},
  bucket: [],
  gnewsKey: '',
  introQuotes: [
    'the grass is greener wherever I\'m at',
    'she believed she could, so she did',
    'new era. new me.',
  ],
};

// ─── Intro subcomponents (defined outside to prevent focus loss) ────────────
function IntroPhoto({ n, imgErrors, onError, style }) {
  if (imgErrors[n]) {
    return (
      <div style={{ ...style, background: 'var(--card)', border: '1px dashed var(--border)', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
        <span style={{ fontSize: '1.2rem' }}>🌿</span>
        <span style={{ fontSize: '.6rem', color: 'var(--text3)', textAlign: 'center', padding: '0 6px' }}>photo{n}.jpg</span>
      </div>
    );
  }
  return <img src={`/photo${n}.jpg`} alt="" onError={() => onError(n)} style={{ ...style, objectFit: 'cover', borderRadius: 8, display: 'block' }} />;
}

function IntroQuoteBlock({ index, quote, editing, draft, onDraftChange, style }) {
  if (editing) {
    return (
      <div style={{ ...style, background: 'var(--sand)', border: '1px solid var(--border)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 10 }}>
        <textarea value={draft} onChange={e => onDraftChange(index, e.target.value)}
          placeholder="Type a quote…"
          style={{ width: '100%', height: '100%', background: 'none', border: 'none', outline: 'none', color: 'var(--text2)', fontSize: '.78rem', fontStyle: 'italic', fontFamily: 'Georgia, serif', resize: 'none', textAlign: 'center', lineHeight: 1.5 }} />
      </div>
    );
  }
  return (
    <div style={{ ...style, background: 'var(--sand)', border: '1px solid var(--border)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <div style={{ fontStyle: 'italic', color: 'var(--text2)', fontSize: '.8rem', textAlign: 'center', lineHeight: 1.55, fontFamily: 'Georgia, serif' }}>
        {quote ? `"${quote}"` : <span style={{ color: 'var(--text3)', fontSize: '.7rem' }}>click ✎ edit quotes to add</span>}
      </div>
    </div>
  );
}

// ─── Intro Page ────────────────────────────────────────────────────────────
function IntroPage({ onEnter, quotes, onSaveQuotes }) {
  const [imgErrors, setImgErrors] = useState({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(quotes || ['', '', '']);

  function handleDraftChange(index, value) {
    setDraft(d => d.map((v, i) => i === index ? value : v));
  }
  function handleImgError(n) {
    setImgErrors(e => ({ ...e, [n]: true }));
  }

  const cellBase = { width: '100%', height: '100%' };
  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: '1fr 1.2fr 1fr',
    gridTemplateRows: '140px 105px 130px',
    gap: 8,
    width: 'min(620px, 92vw)',
    marginBottom: 32,
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--bg)', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '44px 24px 48px', zIndex: 9999 }}>

      {/* Name */}
      <div style={{ fontFamily: "'Satisfy', cursive", fontSize: 'clamp(2.4rem, 7vw, 4.2rem)', color: 'var(--brown)', marginBottom: 32, textAlign: 'center', lineHeight: 1.2 }}>
        Suchetha Yarlagadda
      </div>

      {/* Mood board grid */}
      <div style={gridStyle}>
        <IntroPhoto n={1} imgErrors={imgErrors} onError={handleImgError} style={{ ...cellBase, gridColumn: '1/2', gridRow: '1/3' }} />
        <IntroPhoto n={2} imgErrors={imgErrors} onError={handleImgError} style={{ ...cellBase, gridColumn: '2/3', gridRow: '1/2' }} />
        <IntroQuoteBlock index={0} quote={quotes?.[0]} editing={editing} draft={draft[0]} onDraftChange={handleDraftChange} style={{ gridColumn: '3/4', gridRow: '1/2' }} />
        <IntroQuoteBlock index={1} quote={quotes?.[1]} editing={editing} draft={draft[1]} onDraftChange={handleDraftChange} style={{ gridColumn: '2/3', gridRow: '2/3' }} />
        <IntroPhoto n={3} imgErrors={imgErrors} onError={handleImgError} style={{ ...cellBase, gridColumn: '3/4', gridRow: '2/3' }} />
        <IntroQuoteBlock index={2} quote={quotes?.[2]} editing={editing} draft={draft[2]} onDraftChange={handleDraftChange} style={{ gridColumn: '1/2', gridRow: '3/4' }} />
        <IntroPhoto n={4} imgErrors={imgErrors} onError={handleImgError} style={{ ...cellBase, gridColumn: '2/3', gridRow: '3/4' }} />
        <IntroPhoto n={5} imgErrors={imgErrors} onError={handleImgError} style={{ ...cellBase, gridColumn: '3/4', gridRow: '3/4' }} />
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {editing ? (
          <>
            <button onClick={() => { onSaveQuotes(draft); setEditing(false); }} style={{ background: 'var(--sage)', color: '#fff', border: 'none', borderRadius: 4, padding: '10px 28px', letterSpacing: '.1em', fontSize: '.78rem', cursor: 'pointer', fontFamily: 'inherit' }}>Save Quotes</button>
            <button onClick={() => { setDraft(quotes); setEditing(false); }} style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--text3)', borderRadius: 4, padding: '10px 20px', fontSize: '.78rem', cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
          </>
        ) : (
          <>
            <button onClick={onEnter} style={{ background: 'none', border: '1px solid var(--brown)', color: 'var(--brown)', padding: '12px 48px', letterSpacing: '.18em', fontSize: '.8rem', cursor: 'pointer', borderRadius: 2, fontFamily: 'inherit', textTransform: 'uppercase' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--brown)'; e.currentTarget.style.color = 'var(--bg)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--brown)'; }}>
              Enter
            </button>
            <button onClick={() => { setDraft(quotes || ['','','']); setEditing(true); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: '.75rem', cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '.05em' }}>
              ✎ edit quotes
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Root component ────────────────────────────────────────────────────────
export default function Dashboard() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('week');
  const [showIntro, setShowIntro] = useState(true);
  const [saveStatus, setSaveStatus] = useState('saved'); // saving | saved | error
  const saveTimer = useRef(null);
  const briefCache = useRef({ time: 0, loaded: false });

  // Load from server on mount
  useEffect(() => {
    fetch('/api/dashboard')
      .then(r => r.json())
      .then(d => setData({ ...DEFAULT_DATA, ...d }))
      .catch(() => setData({ ...DEFAULT_DATA }));
  }, []);

  // Auto-save with 800ms debounce
  const save = useCallback((newData) => {
    clearTimeout(saveTimer.current);
    setSaveStatus('saving');
    saveTimer.current = setTimeout(async () => {
      try {
        await fetch('/api/dashboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newData),
        });
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 800);
  }, []);

  const update = useCallback((patch) => {
    setData(prev => {
      const next = { ...prev, ...patch };
      save(next);
      return next;
    });
  }, [save]);

  if (!data) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--text2)' }}>
      Loading your dashboard…
    </div>
  );

  const statusLabel = saveStatus === 'saving' ? 'Saving…' : saveStatus === 'error' ? 'Save failed' : 'All saved';

  if (showIntro) return (
    <IntroPage
      onEnter={() => setShowIntro(false)}
      quotes={data.introQuotes}
      onSaveQuotes={q => update({ introQuotes: q })}
    />
  );

  return (
    <>
      {/* Header */}
      <header style={{ background: 'var(--brown)', color: '#fff', padding: '16px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 'normal', letterSpacing: '.04em' }}>✦ Suchi's Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '.82rem', opacity: 0.85 }}>
          <span className={`save-dot ${saveStatus}`}></span>
          <span>{statusLabel}</span>
          <span style={{ marginLeft: 12 }}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
        </div>
      </header>

      {/* Nav */}
      <nav style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)', display: 'flex', padding: '0 24px', gap: 4 }}>
        {['week', 'habits', 'quarter', 'bucket', 'brief'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            background: 'none', border: 'none', padding: '13px 20px', fontSize: '.9rem',
            color: tab === t ? 'var(--brown)' : 'var(--text2)',
            borderBottom: tab === t ? '3px solid var(--brown)' : '3px solid transparent',
            fontWeight: tab === t ? 'bold' : 'normal', cursor: 'pointer', fontFamily: 'inherit',
          }}>
            {{ week: 'Week', habits: 'Habits', quarter: 'Quarter', bucket: 'Bucket List', brief: 'Daily Brief' }[t]}
          </button>
        ))}
      </nav>

      <main style={S.wrap}>
        {tab === 'week'    && <WeekView    data={data} update={update} />}
        {tab === 'habits'  && <HabitsView  data={data} update={update} />}
        {tab === 'quarter' && <QuarterView data={data} update={update} />}
        {tab === 'bucket'  && <BucketView  data={data} update={update} />}
        {tab === 'brief'   && <BriefView   data={data} update={update} briefCache={briefCache} />}
      </main>
    </>
  );
}

// ─── Book Cover ────────────────────────────────────────────────────────────
function BookCover({ url, title, size = 'md' }) {
  const [failed, setFailed] = useState(false);
  const sizes = { sm: { width: 40, height: 58 }, md: { width: 52, height: 74 }, lg: { width: 80, height: 114 } };
  const dim = sizes[size];
  const boxStyle = { ...dim, borderRadius: 4, flexShrink: 0, boxShadow: '0 2px 8px rgba(0,0,0,.18)' };
  if (url && !failed) {
    return <img src={url} alt={title} style={{ ...boxStyle, objectFit: 'cover' }} onError={() => setFailed(true)} />;
  }
  return <div style={{ ...boxStyle, background: 'var(--bg2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size === 'lg' ? '2rem' : '1.2rem' }}>📖</div>;
}

// ─── Book Search Modal ─────────────────────────────────────────────────────
const BOOK_STATUSES = ['Currently Reading', 'Want to Read', 'Finished'];
const STATUS_COLORS = { 'Currently Reading': 'var(--green)', 'Want to Read': 'var(--gold)', 'Finished': 'var(--sage)' };

function BookSearchModal({ onAdd, onClose }) {
  const [query, setQuery]     = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [status, setStatus]   = useState('Currently Reading');

  async function search() {
    if (!query.trim()) return;
    setLoading(true); setResults([]); setSelected(null);
    try {
      const res  = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&fields=key,title,author_name,cover_i,first_publish_year&limit=8`);
      const json = await res.json();
      setResults(json.docs || []);
    } catch (_) {}
    setLoading(false);
  }

  function confirmAdd() {
    if (!selected) return;
    const coverUrl = selected.cover_i ? `https://covers.openlibrary.org/b/id/${selected.cover_i}-M.jpg` : null;
    onAdd({ id: uid(), title: selected.title, author: selected.author_name?.[0] || '', coverUrl, status });
    onClose();
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(8,30,15,.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: 'var(--card)', borderRadius: 'var(--radius)', padding: 28, width: 'min(560px, 95vw)', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 8px 40px rgba(80,40,10,.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h3 style={{ color: 'var(--brown)' }}>📚 Search Books</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '1.2rem', color: 'var(--text3)', cursor: 'pointer' }}>✕</button>
        </div>

        {/* Search bar */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <input
            style={{ ...S.input, flex: 1 }}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && search()}
            placeholder="Search by title or author…"
            autoFocus
          />
          <button style={S.btn} onClick={search} disabled={loading}>{loading ? '…' : 'Search'}</button>
        </div>

        {/* Results */}
        {loading && <div style={S.empty}>Searching Open Library…</div>}
        {!loading && results.length === 0 && query && <div style={S.empty}>No results found</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: selected ? 16 : 0 }}>
          {results.map((book, i) => {
            const coverUrl = book.cover_i ? `https://covers.openlibrary.org/b/id/${book.cover_i}-S.jpg` : null;
            const isSelected = selected?.key === book.key;
            return (
              <div key={i} onClick={() => setSelected(isSelected ? null : book)}
                style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 12px', borderRadius: 8, cursor: 'pointer', background: isSelected ? 'var(--bg2)' : 'transparent', border: `2px solid ${isSelected ? 'var(--brown)' : 'transparent'}`, transition: 'all .12s' }}>
                <BookCover url={coverUrl} title={book.title} size="sm" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '.9rem', fontWeight: 500, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</div>
                  <div style={{ fontSize: '.78rem', color: 'var(--text3)', marginTop: 2 }}>{book.author_name?.[0] || 'Unknown'}{book.first_publish_year ? ` · ${book.first_publish_year}` : ''}</div>
                </div>
                {isSelected && <span style={{ color: 'var(--brown)', fontSize: '1rem' }}>✓</span>}
              </div>
            );
          })}
        </div>

        {/* Status picker + confirm */}
        {selected && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, marginTop: 4 }}>
            <div style={{ fontSize: '.82rem', color: 'var(--text2)', marginBottom: 8 }}>Mark as:</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {BOOK_STATUSES.map(s => (
                <button key={s} onClick={() => setStatus(s)} style={{ background: status === s ? STATUS_COLORS[s] : 'var(--bg2)', border: `1px solid ${status === s ? STATUS_COLORS[s] : 'var(--border)'}`, borderRadius: 99, padding: '5px 14px', fontSize: '.82rem', color: status === s ? '#fff' : 'var(--text2)', cursor: 'pointer' }}>{s}</button>
              ))}
            </div>
            <button style={{ ...S.btn, width: '100%', padding: '10px' }} onClick={confirmAdd}>
              Add &ldquo;{selected.title.length > 35 ? selected.title.slice(0, 35) + '…' : selected.title}&rdquo;
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Week View ─────────────────────────────────────────────────────────────
function WeekView({ data, update }) {
  const [offset, setOffset] = useState(0);
  const [newTask, setNewTask] = useState('');
  const [newPri, setNewPri]   = useState('');
  const [showBookSearch, setShowBookSearch] = useState(false);

  const key = weekKey(offset);
  const days = weekDates(offset);
  const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const wk = data.weeks?.[key] || { tasks: [], gym: [], focus: '', priorities: [], reflectWell: '', reflectBetter: '', books: [] };

  function patchWeek(patch) {
    update({ weeks: { ...data.weeks, [key]: { ...wk, ...patch } } });
  }

  function addTask() {
    if (!newTask.trim()) return;
    patchWeek({ tasks: [...(wk.tasks || []), { id: uid(), text: newTask.trim(), done: false }] });
    setNewTask('');
  }
  function toggleTask(id, cb) {
    const updatedTasks = wk.tasks.map(t => t.id === id ? { ...t, done: cb } : t);
    patchWeek({ tasks: updatedTasks });
    if (cb) {
      const el = document.getElementById('task_' + id);
      if (el) { const r = el.getBoundingClientRect(); confetti(r.left, r.top); }
      // Big celebration if all tasks are now done
      const allDone = updatedTasks.length > 0 && updatedTasks.every(t => t.done);
      if (allDone) {
        setTimeout(() => {
          for (let i = 0; i < 6; i++) {
            setTimeout(() => confetti(Math.random() * window.innerWidth, Math.random() * window.innerHeight * 0.5), i * 120);
          }
        }, 200);
      }
    }
  }
  function addPriority() {
    if (!newPri.trim()) return;
    patchWeek({ priorities: [...(wk.priorities || []), { id: uid(), text: newPri.trim(), done: false }] });
    setNewPri('');
  }
  function togglePri(id, cb) {
    patchWeek({ priorities: wk.priorities.map(p => p.id === id ? { ...p, done: cb } : p) });
    if (cb) { const el = document.getElementById('pri_' + id); if (el) { const r = el.getBoundingClientRect(); confetti(r.left, r.top); } }
  }
  function toggleGym(ds) {
    const gym = wk.gym || [];
    patchWeek({ gym: gym.includes(ds) ? gym.filter(d => d !== ds) : [...gym, ds] });
  }
  function addBook(book) {
    patchWeek({ books: [...(wk.books || []), book] });
  }

  return (
    <div>
      {/* Week nav */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <button style={S.btnOutline} onClick={() => setOffset(o => o - 1)}>← Prev</button>
        <span style={{ flex: 1, textAlign: 'center', fontSize: '.95rem', color: 'var(--text2)' }}>
          {fmtDate(days[0])} – {fmtDate(days[6])}
        </span>
        <button style={S.btnOutline} onClick={() => setOffset(o => o + 1)}>Next →</button>
        <button style={S.btnOutline} onClick={() => setOffset(0)}>Today</button>
      </div>

      <div style={S.grid2}>
        {/* Tasks */}
        <div style={S.card}>
          <div style={S.title}>📝 This Week&apos;s Tasks</div>
          {!(wk.tasks?.length) && <div style={S.empty}>No tasks yet!</div>}
          {wk.tasks?.map(t => (
            <div key={t.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <input id={'task_' + t.id} type="checkbox" checked={t.done} onChange={e => toggleTask(t.id, e.target.checked)} style={{ accentColor: 'var(--brown)', width: 17, height: 17, marginTop: 2, flexShrink: 0 }} />
              <label htmlFor={'task_' + t.id} style={{ flex: 1, fontSize: '.93rem', textDecoration: t.done ? 'line-through' : 'none', color: t.done ? 'var(--text3)' : 'var(--text)', cursor: 'pointer' }}>{t.text}</label>
              <button onClick={() => patchWeek({ tasks: wk.tasks.filter(x => x.id !== t.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '.85rem' }}>✕</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input style={{ ...S.input, flex: 1 }} value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTask()} placeholder="Add a task…" />
            <button style={S.btn} onClick={addTask}>Add</button>
          </div>
        </div>

        {/* Gym */}
        <div style={S.card}>
          <div style={S.title}>🏋️ Gym Sessions</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {days.map((d, i) => {
              const ds = d.toISOString().slice(0, 10);
              const on = (wk.gym || []).includes(ds);
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <div onClick={() => toggleGym(ds)} style={{ width: 36, height: 36, borderRadius: '50%', border: `2px solid ${on ? 'var(--green)' : 'var(--border)'}`, background: on ? 'var(--green)' : 'var(--bg2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.85rem', color: 'white' }}>
                    {on ? '✓' : ''}
                  </div>
                  <span style={{ fontSize: '.72rem', color: 'var(--text3)' }}>{DAY_NAMES[i]}</span>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 12, fontSize: '.82rem', color: 'var(--text2)' }}>
            {(wk.gym || []).length} session{(wk.gym || []).length !== 1 ? 's' : ''} this week
          </div>
        </div>

        {/* Focus & Priorities */}
        <div style={S.card}>
          <div style={S.title}>🎯 Weekly Focus</div>
          <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginBottom: 6 }}>Main focus this week</div>
          <textarea style={S.textarea} value={wk.focus || ''} onChange={e => patchWeek({ focus: e.target.value })} placeholder="What&apos;s your main focus this week?" />
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginBottom: 6 }}>3 priorities</div>
            {wk.priorities?.map(p => (
              <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '7px 0', borderBottom: '1px solid var(--border)' }}>
                <input id={'pri_' + p.id} type="checkbox" checked={p.done} onChange={e => togglePri(p.id, e.target.checked)} style={{ accentColor: 'var(--brown)', width: 16, height: 16, flexShrink: 0 }} />
                <label htmlFor={'pri_' + p.id} style={{ flex: 1, fontSize: '.9rem', textDecoration: p.done ? 'line-through' : 'none', color: p.done ? 'var(--text3)' : 'var(--text)', cursor: 'pointer' }}>{p.text}</label>
                <button onClick={() => patchWeek({ priorities: wk.priorities.filter(x => x.id !== p.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>✕</button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input style={{ ...S.input, flex: 1 }} value={newPri} onChange={e => setNewPri(e.target.value)} onKeyDown={e => e.key === 'Enter' && addPriority()} placeholder="Add a priority…" />
              <button style={S.btn} onClick={addPriority}>Add</button>
            </div>
          </div>
        </div>

        {/* Reflections + Reading */}
        <div>
          <div style={S.card}>
            <div style={S.title}>💭 Reflections</div>
            <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginBottom: 6 }}>What went well?</div>
            <textarea style={{ ...S.textarea, minHeight: 60 }} value={wk.reflectWell || ''} onChange={e => patchWeek({ reflectWell: e.target.value })} placeholder="Write here…" />
            <div style={{ fontSize: '.8rem', color: 'var(--text2)', margin: '10px 0 6px' }}>What could be better?</div>
            <textarea style={{ ...S.textarea, minHeight: 60 }} value={wk.reflectBetter || ''} onChange={e => patchWeek({ reflectBetter: e.target.value })} placeholder="Write here…" />
          </div>
          <div style={S.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={S.title}>📚 Reading List</div>
              <button style={S.btn} onClick={() => setShowBookSearch(true)}>+ Search Books</button>
            </div>
            {!(wk.books?.length) && <div style={S.empty}>Search for a book to add it!</div>}
            {wk.books?.map(b => (
              <div key={b.id} style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                <BookCover url={b.coverUrl} title={b.title} size="md" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 'bold', fontSize: '.92rem', marginBottom: 3 }}>{b.title}</div>
                  <div style={{ fontSize: '.8rem', color: 'var(--text3)', marginBottom: 6 }}>{b.author || 'Unknown author'}</div>
                  {b.status && (
                    <span style={{ fontSize: '.72rem', padding: '2px 10px', borderRadius: 99, background: STATUS_COLORS[b.status] || 'var(--sage)', color: '#fff' }}>{b.status}</span>
                  )}
                </div>
                <button onClick={() => patchWeek({ books: wk.books.filter(x => x.id !== b.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', flexShrink: 0 }}>✕</button>
              </div>
            ))}
          </div>
          {showBookSearch && <BookSearchModal onAdd={addBook} onClose={() => setShowBookSearch(false)} />}
        </div>
      </div>
    </div>
  );
}

// ─── Habits View ───────────────────────────────────────────────────────────
function HabitsView({ data, update }) {
  const [showModal, setShowModal] = useState(false);
  const [newName, setNewName]     = useState('');
  const [newIcon, setNewIcon]     = useState('');
  const [newSec, setNewSec]       = useState('daily');
  const [newGoal, setNewGoal]     = useState(5);

  const d = new Date(); d.setDate(d.getDate() - d.getDay() + 1);
  const dates = Array.from({ length: 7 }, (_, i) => { const dd = new Date(d); dd.setDate(d.getDate() + i); return dd.toISOString().slice(0, 10); });
  const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const habits = data.habits || [];
  const logs   = data.habitLogs || [];

  const isChecked = (hid, date) => logs.some(l => l.habitId === hid && l.date === date);
  const total = habits.length * 7;
  const checked = habits.reduce((acc, h) => acc + dates.filter(d => isChecked(h.id, d)).length, 0);
  const pct = total ? Math.round(checked / total * 100) : 0;

  function toggleHabit(habitId, date, el) {
    const on = isChecked(habitId, date);
    const newLogs = on ? logs.filter(l => !(l.habitId === habitId && l.date === date)) : [...logs, { habitId, date }];
    update({ habitLogs: newLogs });
    if (!on && el) { const r = el.getBoundingClientRect(); confetti(r.left + 14, r.top); }
  }
  function addHabit() {
    if (!newName.trim()) return;
    update({ habits: [...habits, { id: uid(), label: newName.trim(), icon: newIcon.trim() || '•', section: newSec, goal: newGoal }] });
    setNewName(''); setNewIcon('');
  }

  return (
    <div style={S.card}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={S.title}>📅 Habit Tracker</div>
        <button style={S.btn} onClick={() => setShowModal(true)}>+ Manage Habits</button>
      </div>

      {/* Score bar */}
      <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginBottom: 6 }}>Weekly score: {pct}%</div>
      <div style={{ height: 8, background: 'var(--bg2)', borderRadius: 99, overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ height: '100%', width: pct + '%', background: 'linear-gradient(90deg, var(--sage), var(--green))', borderRadius: 99, transition: 'width .4s' }} />
      </div>

      {/* Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.88rem' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '4px 10px 4px 0', color: 'var(--text3)', fontWeight: 'normal', fontSize: '.78rem', minWidth: 130 }}>Habit</th>
              {DAY_LABELS.map((l, i) => <th key={i} style={{ textAlign: 'center', padding: '4px 6px', color: 'var(--text3)', fontWeight: 'normal', fontSize: '.78rem', width: 36 }}>{l}</th>)}
              <th style={{ textAlign: 'center', color: 'var(--text3)', fontWeight: 'normal', fontSize: '.78rem' }}>Goal</th>
            </tr>
          </thead>
          <tbody>
            {['daily', 'devotional'].map(sec => {
              const sh = habits.filter(h => h.section === sec);
              if (!sh.length) return null;
              return [
                <tr key={sec + '_label'}>
                  <td colSpan={9} style={{ fontSize: '.72rem', letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text3)', padding: '10px 0 4px' }}>{sec.charAt(0).toUpperCase() + sec.slice(1)}</td>
                </tr>,
                ...sh.map(h => {
                  const done = dates.filter(d => isChecked(h.id, d)).length;
                  return (
                    <tr key={h.id}>
                      <td style={{ padding: '5px 10px 5px 0', textAlign: 'left' }}>
                        <span style={{ marginRight: 6 }}>{h.icon}</span>
                        <span style={{ fontSize: '.88rem' }}>{h.label}</span>
                      </td>
                      {dates.map(date => {
                        const on = isChecked(h.id, date);
                        return (
                          <td key={date} style={{ padding: '5px 4px', textAlign: 'center' }}>
                            <div id={`hc_${h.id}_${date}`} onClick={e => toggleHabit(h.id, date, e.currentTarget)} style={{ width: 28, height: 28, borderRadius: 6, border: `1.5px solid ${on ? 'var(--sage)' : 'var(--border)'}`, background: on ? 'var(--sage)' : 'var(--bg2)', cursor: 'pointer', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.75rem', color: 'white' }}>
                              {on ? '✓' : ''}
                            </div>
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'center', fontSize: '.78rem', color: 'var(--text2)' }}>{done}/{h.goal}</td>
                    </tr>
                  );
                })
              ];
            })}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(8,30,15,.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'var(--card)', borderRadius: 'var(--radius)', padding: 28, width: 'min(480px, 95vw)', maxHeight: '80vh', overflowY: 'auto', boxShadow: '0 8px 40px rgba(8,30,15,.35)' }}>
            <h3 style={{ color: 'var(--brown)', marginBottom: 18 }}>Manage Habits</h3>
            {habits.map(h => (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: '1.2rem' }}>{h.icon}</span>
                <span style={{ flex: 1, fontSize: '.9rem' }}>{h.label}</span>
                <span style={{ fontSize: '.72rem', padding: '2px 8px', borderRadius: 99, background: 'var(--bg2)', border: '1px solid var(--border)' }}>{h.section}</span>
                <button onClick={() => update({ habits: habits.filter(x => x.id !== h.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>✕</button>
              </div>
            ))}
            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '16px 0' }} />
            <div style={{ fontSize: '.85rem', color: 'var(--text2)', marginBottom: 12 }}>Add new habit</div>
            {[
              { label: 'Habit name', node: <input style={{ ...S.input, width: '100%' }} value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Journal" /> },
              { label: 'Emoji icon', node: <input style={{ ...S.input, width: '100%' }} value={newIcon} onChange={e => setNewIcon(e.target.value)} placeholder="e.g. 📓" maxLength={4} /> },
              { label: 'Section', node: <select style={{ ...S.input, width: '100%' }} value={newSec} onChange={e => setNewSec(e.target.value)}><option value="daily">Daily</option><option value="devotional">Devotional</option></select> },
              { label: 'Weekly goal', node: <input style={{ ...S.input, width: '100%' }} type="number" min={1} max={7} value={newGoal} onChange={e => setNewGoal(+e.target.value)} /> },
            ].map(({ label, node }) => (
              <div key={label} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginBottom: 4 }}>{label}</div>
                {node}
              </div>
            ))}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
              <button style={S.btnOutline} onClick={() => setShowModal(false)}>Done</button>
              <button style={S.btn} onClick={() => { addHabit(); }}>Add Habit</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Quarter View ──────────────────────────────────────────────────────────
function QuarterView({ data, update }) {
  const [offset, setOffset]     = useState(0);
  const [showFin, setShowFin]   = useState(false);
  const [finName, setFinName]   = useState('');
  const [finCur,  setFinCur]    = useState('');
  const [finTgt,  setFinTgt]    = useState('');
  const [finColor, setFinColor] = useState('var(--green)');
  const [newGoal, setNewGoal]   = useState('');
  const [newCat,  setNewCat]    = useState('Finance');
  const [newAch,  setNewAch]    = useState('');

  const qk = quarterKey(offset);
  const q  = data.quarters?.[qk] || { finances: [], goals: [], achievements: [] };
  function patchQ(patch) { update({ quarters: { ...data.quarters, [qk]: { ...q, ...patch } } }); }

  const CATS = ['Finance', 'Health', 'Business', 'Personal'];
  const CAT_COLORS = { Finance: 'var(--gold)', Health: 'var(--green)', Business: 'var(--brown)', Personal: 'var(--pink)' };

  function addGoal() {
    if (!newGoal.trim()) return;
    patchQ({ goals: [...(q.goals || []), { id: uid(), text: newGoal.trim(), category: newCat, done: false }] });
    setNewGoal('');
  }
  function toggleGoal(id, cb) {
    patchQ({ goals: q.goals.map(g => g.id === id ? { ...g, done: cb } : g) });
    if (cb) { const el = document.getElementById('goal_' + id); if (el) { const r = el.getBoundingClientRect(); confetti(r.left, r.top); } }
  }
  function addFin() {
    if (!finName.trim()) return;
    patchQ({ finances: [...(q.finances || []), { id: uid(), name: finName.trim(), current: +finCur || 0, target: +finTgt || 0, color: finColor }] });
    setFinName(''); setFinCur(''); setFinTgt(''); setShowFin(false);
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontSize: '1rem', color: 'var(--text2)' }}>📅 {qk}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={S.btnOutline} onClick={() => setOffset(o => o - 1)}>←</button>
          <button style={S.btnOutline} onClick={() => setOffset(o => o + 1)}>→</button>
          <button style={S.btnOutline} onClick={() => setOffset(0)}>Now</button>
        </div>
      </div>

      <div style={S.grid2}>
        {/* Finances */}
        <div style={S.card}>
          <div style={S.title}>💰 Finances</div>
          {!(q.finances?.length) && <div style={S.empty}>No finance items yet</div>}
          {q.finances?.map(f => {
            const pct = f.target ? Math.min(100, Math.round(f.current / f.target * 100)) : 0;
            return (
              <div key={f.id} style={{ background: 'var(--bg2)', borderRadius: 10, padding: '14px 16px', marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: '.9rem' }}>{f.name}</span>
                  <span style={{ fontSize: '.85rem', color: 'var(--text2)' }}>${f.current.toLocaleString()} / ${f.target.toLocaleString()}</span>
                </div>
                <div style={{ height: 7, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: pct + '%', background: f.color, borderRadius: 99 }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
                  <span style={{ fontSize: '.75rem', color: 'var(--text3)' }}>{pct}%</span>
                  <button onClick={() => patchQ({ finances: q.finances.filter(x => x.id !== f.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '.8rem' }}>✕ Remove</button>
                </div>
              </div>
            );
          })}
          <button style={{ ...S.btn, marginTop: 4 }} onClick={() => setShowFin(true)}>+ Add</button>
        </div>

        {/* Goals */}
        <div style={S.card}>
          <div style={S.title}>🏆 Quarterly Goals</div>
          {CATS.map(cat => {
            const cg = (q.goals || []).filter(g => g.category === cat);
            if (!cg.length) return null;
            return (
              <div key={cat} style={{ marginBottom: 14 }}>
                <span style={{ fontSize: '.72rem', padding: '2px 8px', borderRadius: 99, background: CAT_COLORS[cat], color: '#fff', display: 'inline-block', marginBottom: 6 }}>{cat}</span>
                {cg.map(g => (
                  <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: '1px solid var(--border)' }}>
                    <input id={'goal_' + g.id} type="checkbox" checked={g.done} onChange={e => toggleGoal(g.id, e.target.checked)} style={{ accentColor: 'var(--brown)', width: 16, height: 16, flexShrink: 0 }} />
                    <label htmlFor={'goal_' + g.id} style={{ flex: 1, fontSize: '.9rem', textDecoration: g.done ? 'line-through' : 'none', color: g.done ? 'var(--text3)' : 'var(--text)', cursor: 'pointer' }}>{g.text}</label>
                    <button onClick={() => patchQ({ goals: q.goals.filter(x => x.id !== g.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>✕</button>
                  </div>
                ))}
              </div>
            );
          })}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            <input style={{ ...S.input, flex: 1, minWidth: 140 }} value={newGoal} onChange={e => setNewGoal(e.target.value)} onKeyDown={e => e.key === 'Enter' && addGoal()} placeholder="New goal…" />
            <select style={{ ...S.input }} value={newCat} onChange={e => setNewCat(e.target.value)}>
              {CATS.map(c => <option key={c}>{c}</option>)}
            </select>
            <button style={S.btn} onClick={addGoal}>Add</button>
          </div>
        </div>
      </div>

      {/* Achievements */}
      <div style={S.card}>
        <div style={S.title}>🌟 Achievements</div>
        {!(q.achievements?.length) && <div style={S.empty}>Log something you&apos;re proud of!</div>}
        {q.achievements?.map(a => (
          <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
            <span>🌟</span>
            <span style={{ flex: 1, fontSize: '.9rem' }}>{a.text}</span>
            <button onClick={() => patchQ({ achievements: q.achievements.filter(x => x.id !== a.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>✕</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input style={{ ...S.input, flex: 1 }} value={newAch} onChange={e => setNewAch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newAch.trim()) { patchQ({ achievements: [...(q.achievements || []), { id: uid(), text: newAch.trim() }] }); setNewAch(''); } }} placeholder="Something you&apos;re proud of…" />
          <button style={S.btn} onClick={() => { if (newAch.trim()) { patchQ({ achievements: [...(q.achievements || []), { id: uid(), text: newAch.trim() }] }); setNewAch(''); } }}>Add</button>
        </div>
      </div>

      {/* Finance modal */}
      {showFin && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(8,30,15,.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'var(--card)', borderRadius: 'var(--radius)', padding: 28, width: 'min(420px, 95vw)', boxShadow: '0 8px 40px rgba(8,30,15,.35)' }}>
            <h3 style={{ color: 'var(--brown)', marginBottom: 18 }}>Add Finance Item</h3>
            {[
              { label: 'Name', node: <input style={{ ...S.input, width: '100%' }} value={finName} onChange={e => setFinName(e.target.value)} placeholder="e.g. Emergency Fund" /> },
              { label: 'Current ($)', node: <input style={{ ...S.input, width: '100%' }} type="number" value={finCur} onChange={e => setFinCur(e.target.value)} placeholder="0" /> },
              { label: 'Target ($)', node: <input style={{ ...S.input, width: '100%' }} type="number" value={finTgt} onChange={e => setFinTgt(e.target.value)} placeholder="0" /> },
              { label: 'Color', node: <select style={{ ...S.input, width: '100%' }} value={finColor} onChange={e => setFinColor(e.target.value)}><option value="var(--green)">Green (savings)</option><option value="var(--red)">Red (debt)</option><option value="var(--gold)">Gold</option><option value="var(--sage)">Sage</option><option value="var(--pink)">Pink</option></select> },
            ].map(({ label, node }) => (
              <div key={label} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginBottom: 4 }}>{label}</div>
                {node}
              </div>
            ))}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
              <button style={S.btnOutline} onClick={() => setShowFin(false)}>Cancel</button>
              <button style={S.btn} onClick={addFin}>Add</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Bucket List ───────────────────────────────────────────────────────────
const BUCKET_CATS = ['All', 'Travel', 'Experience', 'Career', 'Personal', 'Health', 'Creative', 'Financial'];
const CAT_COLORS  = { Travel: '#3a6840', Experience: '#b8e8a0', Career: '#a8a490', Personal: '#b89030', Health: '#7ab050', Creative: '#bab6a0', Financial: '#4a7850' };

function BucketView({ data, update }) {
  const [filter, setFilter] = useState('All');
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat]   = useState('Travel');
  const items = data.bucket || [];
  const filtered = filter === 'All' ? items : items.filter(i => i.category === filter);
  const done = items.filter(i => i.completed).length;
  const pct  = items.length ? Math.round(done / items.length * 100) : 0;

  function add() {
    if (!newText.trim()) return;
    update({ bucket: [...items, { id: uid(), text: newText.trim(), category: newCat, completed: false }] });
    setNewText('');
  }
  function toggle(id, cb) {
    update({ bucket: items.map(i => i.id === id ? { ...i, completed: cb } : i) });
    if (cb) { const el = document.getElementById('bk_' + id); if (el) { const r = el.getBoundingClientRect(); confetti(r.left, r.top); } }
  }

  return (
    <div style={S.card}>
      <div style={S.title}>🌎 Bucket List</div>
      {/* Progress */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.82rem', color: 'var(--text2)', marginBottom: 5 }}>
          <span>{done} / {items.length} completed</span><span>{pct}%</span>
        </div>
        <div style={{ height: 7, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: pct + '%', background: 'var(--brown)', borderRadius: 99, transition: 'width .4s' }} />
        </div>
      </div>
      {/* Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {BUCKET_CATS.map(c => (
          <button key={c} onClick={() => setFilter(c)} style={{ background: filter === c ? 'var(--brown)' : 'var(--bg2)', border: `1px solid ${filter === c ? 'var(--brown)' : 'var(--border)'}`, borderRadius: 99, padding: '4px 14px', fontSize: '.8rem', color: filter === c ? '#fff' : 'var(--text2)', cursor: 'pointer' }}>{c}</button>
        ))}
      </div>
      {/* Items */}
      {!filtered.length && <div style={S.empty}>No items in this category yet!</div>}
      {filtered.map(item => (
        <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--border)' }}>
          <input id={'bk_' + item.id} type="checkbox" checked={item.completed} onChange={e => toggle(item.id, e.target.checked)} style={{ accentColor: 'var(--brown)', width: 16, height: 16, flexShrink: 0 }} />
          <label htmlFor={'bk_' + item.id} style={{ flex: 1, fontSize: '.9rem', textDecoration: item.completed ? 'line-through' : 'none', color: item.completed ? 'var(--text3)' : 'var(--text)', cursor: 'pointer' }}>{item.text}</label>
          <span style={{ fontSize: '.74rem', padding: '2px 8px', borderRadius: 99, background: CAT_COLORS[item.category] || 'var(--sand)', color: '#fff', whiteSpace: 'nowrap' }}>{item.category}</span>
          <button onClick={() => update({ bucket: items.filter(i => i.id !== item.id) })} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}>✕</button>
        </div>
      ))}
      {/* Add */}
      <div style={{ display: 'flex', gap: 6, marginTop: 14, flexWrap: 'wrap' }}>
        <input style={{ ...S.input, flex: 1, minWidth: 180 }} value={newText} onChange={e => setNewText(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Dream, goal, or adventure…" />
        <select style={S.input} value={newCat} onChange={e => setNewCat(e.target.value)}>
          {BUCKET_CATS.slice(1).map(c => <option key={c}>{c}</option>)}
        </select>
        <button style={S.btn} onClick={add}>Add</button>
      </div>
    </div>
  );
}

// ─── Daily Brief ───────────────────────────────────────────────────────────
const BRIEF_FEEDS = [
  { id: 'world',   label: '🌍 World News',        color: 'var(--sage)',  category: 'world',      country: null, search: null },
  { id: 'nation',  label: '🇺🇸 US News',           color: 'var(--pink)',  category: null,         country: null, search: '"United States" OR Congress OR "White House" OR Senate OR "American"' },
  { id: 'tech',    label: '💻 Tech & AI',          color: 'var(--brown)', category: 'technology', country: null, search: null },
  { id: 'biz',     label: '📈 Business & Finance', color: 'var(--gold)',  category: 'business',   country: null, search: null },
  { id: 'science', label: '🔬 Science & Health',   color: 'var(--green)', category: 'science',    country: null, search: null },
];

function BriefView({ data, update, briefCache }) {
  const [key, setKey]         = useState(data.gnewsKey || '');
  const [keyInput, setKeyInput] = useState('');
  const [articles, setArticles] = useState({});
  const [loading, setLoading]   = useState(false);
  const [timestamp, setTimestamp] = useState('');
  const [feedError, setFeedError] = useState({});

  useEffect(() => {
    if (key && !briefCache.current.loaded) loadBrief();
  }, [key]);

  function saveKey() {
    const k = keyInput.trim();
    if (!k) return;
    update({ gnewsKey: k });
    setKey(k);
  }

  async function loadBrief(force) {
    const now = Date.now();
    if (!force && briefCache.current.loaded && (now - briefCache.current.time) < 15 * 60 * 1000) return;
    setLoading(true);
    briefCache.current = { time: now, loaded: true };
    const results = {};
    const errors  = {};

    // Stagger requests 800ms apart — GNews free tier rate-limits simultaneous calls
    for (let i = 0; i < BRIEF_FEEDS.length; i++) {
      const feed = BRIEF_FEEDS[i];
      if (i > 0) await new Promise(r => setTimeout(r, 1500));
      try {
        let endpoint = 'top-headlines';
        const paramObj = { lang: 'en', max: 5, token: key };
        if (feed.search) {
          endpoint = 'search';
          paramObj.q = feed.search;
          paramObj.sortby = 'publishedAt';
        } else {
          paramObj.category = feed.category;
        }
        const params = new URLSearchParams(paramObj);
        const res  = await fetch(`https://gnews.io/api/v4/${endpoint}?${params}`);
        const json = await res.json();
        if (json.errors) {
          const msg = (json.errors[0] || '').toLowerCase();
          errors[feed.id] = msg.includes('token') ? 'Invalid API key' : 'Rate limited — wait a moment and refresh';
        } else {
          results[feed.id] = (json.articles || []).slice(0, 5);
        }
      } catch {
        errors[feed.id] = 'Network error';
      }
    }

    setArticles(results);
    setFeedError(errors);
    setLoading(false);
    const d = new Date();
    setTimestamp(`Last updated ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`);
  }

  if (!key) return (
    <div style={{ ...S.card, textAlign: 'center', padding: '40px 28px' }}>
      <div style={{ fontSize: '2rem', marginBottom: 14 }}>🗝️</div>
      <div style={{ fontSize: '1rem', color: 'var(--brown)', fontWeight: 'bold', marginBottom: 10 }}>Connect a free GNews API key</div>
      <div style={{ fontSize: '.88rem', color: 'var(--text2)', maxWidth: 480, margin: '0 auto 22px', lineHeight: 1.6 }}>
        Get headlines from real news outlets with a free key from GNews.io (100 requests/day, no credit card):
      </div>
      <ol style={{ textAlign: 'left', maxWidth: 400, margin: '0 auto 24px', fontSize: '.88rem', color: 'var(--text2)', lineHeight: 2.2, listStyle: 'none', padding: 0 }}>
        <li>1 · Go to <a href="https://gnews.io/register" target="_blank" rel="noopener" style={{ color: 'var(--brown)' }}>gnews.io/register</a></li>
        <li>2 · Sign up with your email (free)</li>
        <li>3 · Confirm your email</li>
        <li>4 · Copy the API key from your dashboard</li>
        <li>5 · Paste it below</li>
      </ol>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <input style={{ ...S.input, width: 300 }} value={keyInput} onChange={e => setKeyInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveKey()} placeholder="Paste your GNews API key…" />
        <button style={S.btn} onClick={saveKey}>Save & Load</button>
      </div>
      <div style={{ marginTop: 14, fontSize: '.78rem', color: 'var(--text3)' }}>Saved to your dashboard — only sent to GNews.io</div>
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: '1.1rem', color: 'var(--brown)', fontWeight: 'bold' }}>🌍 Daily Brief</div>
          <div style={{ fontSize: '.8rem', color: 'var(--text3)', marginTop: 3 }}>{loading ? 'Fetching headlines…' : timestamp}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={S.btn} onClick={() => loadBrief(true)} disabled={loading}>{loading ? '…' : '↻ Refresh'}</button>
          <button style={S.btnOutline} onClick={() => { update({ gnewsKey: '' }); setKey(''); }}>Change Key</button>
        </div>
      </div>

      <div style={S.grid2}>
        {BRIEF_FEEDS.map(feed => (
          <div key={feed.id} style={S.card}>
            <div style={{ ...S.title, borderLeftColor: feed.color }}>{feed.label}</div>
            {loading && <div style={S.empty}>Loading…</div>}
            {!loading && feedError[feed.id] && (
              <div style={{ color: 'var(--red)', fontSize: '.85rem', textAlign: 'center', padding: '16px 0' }}>
                {feedError[feed.id]}<br />
                <button style={{ ...S.btnOutline, marginTop: 10 }} onClick={() => loadBrief(true)}>Try again</button>
              </div>
            )}
            {!loading && !feedError[feed.id] && (articles[feed.id] || []).map((a, i) => (
              <div key={i} style={{ padding: '11px 0', borderBottom: i < (articles[feed.id].length - 1) ? '1px solid var(--border)' : 'none' }}>
                <a href={a.url} target="_blank" rel="noopener" style={{ color: 'var(--text)', textDecoration: 'none', fontSize: '.92rem', fontWeight: 500, lineHeight: 1.45, display: 'block' }}
                  onMouseEnter={e => e.target.style.color = 'var(--brown)'}
                  onMouseLeave={e => e.target.style.color = 'var(--text)'}>
                  {escHtml(a.title)}
                </a>
                <div style={{ display: 'flex', gap: 10, fontSize: '.74rem', color: 'var(--text3)', marginTop: 4 }}>
                  <span style={{ color: 'var(--brown2)', fontWeight: 500 }}>{a.source?.name}</span>
                  <span>{timeAgo(new Date(a.publishedAt).getTime())}</span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ fontSize: '.75rem', color: 'var(--text3)', marginTop: 16, textAlign: 'center' }}>
        Headlines sourced from GNews · click any headline to read the full story
      </div>
    </div>
  );
}
