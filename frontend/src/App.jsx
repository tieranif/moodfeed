import React, { useEffect, useRef, useState } from 'react'
import { api, apiUrl } from './api'

const expressions = {
  angry: { name: 'Angry', emoji: '😠' },
  disgust: { name: 'Disgust', emoji: '😖' },
  fear: { name: 'Fear', emoji: '😨' },
  happy: { name: 'Happy', emoji: '😊' },
  sad: { name: 'Sad', emoji: '😢' },
  surprise: { name: 'Surprised', emoji: '😮' },
  neutral: { name: 'Neutral', emoji: '😐' },
}
const avatarColors = ['lavender', 'peach', 'mint', 'blue', 'yellow']

function Icon({ name, size = 22 }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    camera: <><rect x="3" y="6" width="18" height="14" rx="3" /><circle cx="12" cy="13" r="4" /><path d="m8 6 1-3h6l1 3" /></>,
    heart: <path d="M20.8 8.7c0 5.2-8.8 10.3-8.8 10.3S3.2 13.9 3.2 8.7A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z" />,
    message: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h.01M12 11h.01M16 11h.01" /></>,
    repeat: <><path d="m17 1 4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    sparkle: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
    bookmark: <path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4Z" />,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6" /><path d="M10 11v6m4-6v6" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function initials(user) {
  return (user?.display_name || user?.username || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function Avatar({ user, size = 'regular' }) {
  const color = avatarColors.includes(user?.avatar_color) ? user.avatar_color : 'lavender'
  const image = user?.avatar_url?.startsWith('blob:') ? user.avatar_url : user?.avatar_url ? apiUrl(user.avatar_url) : null
  return <span className={`avatar avatar-${color} avatar-${size}`} aria-label={user?.display_name || user?.username}>{image ? <img src={image} alt="" crossOrigin={image.startsWith('blob:') ? undefined : 'use-credentials'} /> : initials(user)}</span>
}

function relativeTime(value) {
  const timestamp = new Date(value).getTime()
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000))
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  return days < 7 ? `${days}d` : new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function ErrorNotice({ error }) {
  return error ? <p className="message error-message" role="alert">{error}</p> : null
}

function AuthPage({ onAuthenticate, error, busy, backendError }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')

  const submit = (event) => {
    event.preventDefault()
    onAuthenticate(mode, { username, display_name: displayName, password })
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><Icon name="sparkle" size={24} /></span><span>MoodFeed</span></div>
        <span className="eyebrow">A LITTLE MORE HUMAN</span>
        <h1>{mode === 'login' ? 'Welcome back' : 'Find your people'}</h1>
        <p className="auth-subtitle">{mode === 'login' ? 'Sign in to your corner of the conversation.' : 'Create an account to start sharing and saving your threads.'}</p>
        {backendError && <ErrorNotice error={backendError} />}
        <form className="auth-form" onSubmit={submit}>
          {mode === 'register' && (
            <label>Your name<input autoComplete="name" required maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Morgan Lee" /></label>
          )}
          <label>Username<input autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_.]+" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="yourname" /></label>
          <label>Password<input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" required minLength={mode === 'login' ? 1 : 10} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'login' ? 'Your password' : 'At least 10 characters'} /></label>
          <ErrorNotice error={error} />
          <button className="auth-submit" disabled={busy || Boolean(backendError)}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="auth-switch">
          {mode === 'login' ? 'New to MoodFeed?' : 'Already have an account?'}
          <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setPassword('') }}>
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
        <p className="auth-privacy"><Icon name="lock" size={14} /> Your expression history is private to your account.</p>
      </section>
    </main>
  )
}

function Sidebar({ view, setView, openComposer, user, unreadCount, onLogout }) {
  const navItems = [
    { id: 'feed', label: 'Home', icon: 'home' },
    { id: 'search', label: 'Search', icon: 'search' },
    { id: 'activity', label: 'Activity', icon: 'activity', count: unreadCount },
    { id: 'check-in', label: 'Expression check-in', icon: 'camera' },
    { id: 'recap', label: 'Expression history', icon: 'calendar' },
    { id: 'bookmarks', label: 'Bookmarks', icon: 'bookmark' },
    { id: 'profile', label: 'Profile', icon: 'profile' },
  ]
  return (
    <aside className="left-sidebar">
      <button className="brand" onClick={() => setView('feed')} aria-label="MoodFeed home">
        <span className="brand-mark"><Icon name="sparkle" size={24} /></span><span>MoodFeed</span>
      </button>
      <nav className="side-nav" aria-label="Main navigation">
        {navItems.map((item) => (
          <button key={item.id} className={`nav-item ${view === item.id || (view === 'history' && item.id === 'recap') ? 'nav-active' : ''}`} onClick={() => setView(item.id)}>
            <Icon name={item.icon} size={22} /><span>{item.label}</span>
            {item.count > 0 && <span className="nav-count">{item.count > 9 ? '9+' : item.count}</span>}
          </button>
        ))}
      </nav>
      <button className="new-thread-button" onClick={openComposer}><Icon name="plus" size={19} /> New thread</button>
      <div className="sidebar-profile">
        <button className="sidebar-profile-main" onClick={() => setView('profile')}>
          <Avatar user={user} />
          <span className="sidebar-profile-copy"><strong>{user.display_name || user.username}</strong><small>@{user.username}</small></span>
        </button>
        <button className="logout-hover" onClick={onLogout} aria-label="Sign out">Sign out</button>
      </div>
    </aside>
  )
}

function ThreadComposer({ user, draft, setDraft, onSubmit, onCancel, modal = false }) {
  return (
    <form className={`composer ${modal ? 'composer-modal' : ''}`} onSubmit={(event) => { event.preventDefault(); onSubmit() }}>
      {modal && <><button type="button" className="icon-button composer-close" onClick={onCancel} aria-label="Close composer"><Icon name="close" /></button><h2>New thread</h2></>}
      <div className="composer-row">
        <Avatar user={user} />
        <textarea aria-label="Write a thread" placeholder="What's on your mind?" value={draft} maxLength={500} onChange={(event) => setDraft(event.target.value)} rows={modal ? 5 : 2} />
      </div>
      <div className="composer-footer"><span className="composer-hint">{draft.length > 400 ? `${500 - draft.length} characters left` : 'Share a thought with your circle'}</span><button type="submit" className="post-button" disabled={!draft.trim()}>Post</button></div>
    </form>
  )
}

function PostCard({ post, user, checkins, onLike, onRepost, onBookmark, onDelete, onReply }) {
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [sharedCheckin, setSharedCheckin] = useState('')
  const [notice, setNotice] = useState('')
  const mine = post.author.id === user.id

  const submitReply = async (event) => {
    event.preventDefault()
    const text = replyText.trim()
    if (!text) return
    try {
      await onReply(post.id, text, sharedCheckin || null)
      setReplyText('')
      setSharedCheckin('')
      setReplyOpen(false)
    } catch (error) {
      setNotice(error.message)
      window.setTimeout(() => setNotice(''), 3500)
    }
  }

  const sharePost = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'MoodFeed thread', text: post.content })
      else {
        await navigator.clipboard.writeText(post.content)
        setNotice('Copied to clipboard')
        window.setTimeout(() => setNotice(''), 2200)
      }
    } catch (error) {
      if (error.name !== 'AbortError') setNotice('Could not share this thread')
      window.setTimeout(() => setNotice(''), 2200)
    }
  }

  return (
    <article className="thread">
      <div className="thread-avatar"><Avatar user={post.author} /></div>
      <div className="thread-main">
        <div className="thread-heading">
          <div className="thread-identity"><strong>{post.author.username}</strong><time>{relativeTime(post.created_at)}</time></div>
          {mine
            ? <button className="icon-button thread-more delete-thread" aria-label="Delete your thread" onClick={() => onDelete(post.id)}><Icon name="trash" size={17} /></button>
            : <button className={`icon-button thread-more ${post.bookmarked ? 'bookmark-active' : ''}`} aria-label={post.bookmarked ? 'Remove bookmark' : 'Bookmark thread'} onClick={() => onBookmark(post.id)}><Icon name="bookmark" size={18} /></button>}
        </div>
        <p className="thread-text">{post.content}</p>
        <div className="thread-actions">
          <button className={`action-button ${post.liked ? 'is-liked' : ''}`} onClick={() => onLike(post.id)} aria-label={post.liked ? 'Unlike thread' : 'Like thread'}><Icon name="heart" size={19} /><span>{post.likes || ''}</span></button>
          <button className="action-button" onClick={() => setReplyOpen(!replyOpen)} aria-label="Reply to thread"><Icon name="message" size={19} /><span>{post.replies_count || ''}</span></button>
          <button className={`action-button ${post.reposted ? 'is-reposted' : ''}`} onClick={() => onRepost(post.id)} aria-label={post.reposted ? 'Undo repost' : 'Repost'}><Icon name="repeat" size={18} /><span>{post.reposts || ''}</span></button>
          <button className="action-button" onClick={sharePost} aria-label="Share thread"><Icon name="send" size={18} /></button>
          {mine && <button className={`action-button ${post.bookmarked ? 'bookmark-active' : ''}`} onClick={() => onBookmark(post.id)} aria-label={post.bookmarked ? 'Remove bookmark' : 'Bookmark thread'}><Icon name="bookmark" size={18} /></button>}
        </div>
        {notice && <span className="share-notice" role="status">{notice}</span>}
        {post.replies.map((reply) => (
          <div className="thread-reply" key={reply.id}>
            <Avatar user={reply.author} size="small" />
            <p><strong>@{reply.author.username}</strong> {reply.content}{reply.shared_expression && <span className="shared-expression">{expressions[reply.shared_expression]?.emoji} Expression check-in: {expressions[reply.shared_expression]?.name || reply.shared_expression}</span>}</p>
          </div>
        ))}
        {replyOpen && (
          <form className="reply-form" onSubmit={submitReply}>
            <Avatar user={user} size="small" />
            <div className="reply-fields">
              <input aria-label={`Reply to ${post.author.username}`} placeholder="Write a reply..." maxLength={500} value={replyText} onChange={(event) => setReplyText(event.target.value)} />
              {checkins.length > 0 && (
                <label className="reply-checkin">
                  <Icon name="camera" size={14} />
                  <select aria-label="Optionally share an expression check-in" value={sharedCheckin} onChange={(event) => setSharedCheckin(event.target.value)}>
                    <option value="">Attach an expression check-in (optional)</option>
                    {checkins.slice(0, 30).map((item) => <option value={item.id} key={item.id}>{expressions[item.emotion]?.emoji} {expressions[item.emotion]?.name || item.emotion} · {new Date(item.created_at).toLocaleDateString()}</option>)}
                  </select>
                </label>
              )}
            </div>
            <button type="submit" disabled={!replyText.trim()}>Reply</button>
          </form>
        )}
      </div>
    </article>
  )
}

function Suggestions({ users, onFollow, setView }) {
  return (
    <aside className="right-sidebar">
      <section className="suggestion-panel">
        <h2>People to follow</h2>
        {users.length === 0 && <p className="suggestion-empty">More people will show up as they join MoodFeed.</p>}
        {users.map((person) => (
          <div className="suggestion" key={person.id}>
            <Avatar user={person} size="small" />
            <div className="suggestion-copy">
              <strong>{person.username}</strong><span>{person.bio || 'New to MoodFeed'}</span>
            </div>
            <button className={`follow-button ${person.following ? 'following' : ''}`} onClick={() => onFollow(person.id)}>{person.following ? 'Following' : 'Follow'}</button>
          </div>
        ))}
        <button className="see-more" onClick={() => setView('search')}>Find conversations <Icon name="chevron" size={15} /></button>
      </section>
      <section className="mood-prompt">
        <span className="prompt-sparkle"><Icon name="sparkle" size={20} /></span>
        <h2>Check in with yourself</h2>
        <p>Notice an expression, then decide for yourself what you’re feeling.</p>
        <button onClick={() => setView('check-in')}>Take a moment</button>
      </section>
      <footer className="sidebar-footer">About · Privacy · Terms · © 2026 MoodFeed</footer>
    </aside>
  )
}

function CheckinPage({ videoRef, canvasRef, streaming, cameraError, detecting, result, note, setNote, error, saved, saving, captureAndSend, saveCheckin }) {
  return (
    <section className="checkin-page">
      <div className="page-intro"><span className="eyebrow">A MOMENT FOR YOU</span><h1>Notice your expression</h1><p>This is an estimate of a visible expression, not a measure of how you feel. Your image is used for detection and isn’t saved.</p></div>
      <section className="camera-panel" aria-label="Webcam">
        <video ref={videoRef} autoPlay muted playsInline />
        <canvas ref={canvasRef} hidden />
        {!streaming && <div className="camera-placeholder"><span><Icon name="camera" size={28} /></span><p>{cameraError || 'Starting camera…'}</p></div>}
      </section>
      {cameraError && <ErrorNotice error={cameraError} />}
      <div className="camera-actions"><button className="capture-button" onClick={captureAndSend} disabled={!streaming || detecting}>{detecting ? 'Checking expression…' : 'Capture expression'}</button><span>Nothing is saved until you choose to save a check-in.</span></div>
      <ErrorNotice error={error} />
      {result && (
        <section className="results" aria-live="polite">
          <h2>Detected expression</h2>
          {result.faces.length ? (
            <div className="emotion-cards">
              {result.faces.map((face, index) => {
                const detail = expressions[face.label] || { name: face.label || 'Unknown', emoji: '🙂' }
                return (
                  <article className="emotion-card" key={index}>
                    <div className="top-emotion"><span className="top-emotion-emoji" aria-hidden="true">{detail.emoji}</span><div><span className="result-label">Most detected expression</span><h3>{detail.name}</h3></div><span className="confidence">{Math.round(face.confidence * 100)}% match</span></div>
                    {Object.entries(face.emotions || {}).sort(([, a], [, b]) => b - a).map(([emotion, score]) => (
                      <div className="emotion-row" key={emotion}><span className="emotion-name">{expressions[emotion]?.name || emotion}</span><div className="emotion-track" role="meter" aria-label={`${emotion} score`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(score * 100)}><span className="emotion-fill" style={{ width: `${Math.round(score * 100)}%` }} /></div><span className="emotion-percent">{Math.round(score * 100)}%</span></div>
                    ))}
                  </article>
                )
              })}
              <label className="note-field"><span>Add an optional private note</span><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="What’s going on for you right now?" maxLength={500} /></label>
              <button className="save-button" onClick={saveCheckin} disabled={saving || saved}>{saved ? 'Saved to your expression history' : saving ? 'Saving…' : 'Save expression check-in'}</button>
            </div>
          ) : <div className="empty-result"><span aria-hidden="true">👀</span><p>No face detected. Try facing the camera with better lighting.</p></div>}
          <p className="disclaimer">Facial expressions don’t define how you feel. These estimates are private unless you choose to share a check-in in a reply.</p>
        </section>
      )}
    </section>
  )
}

function HistoryPage({ checkins, loading, error, onDelete, onSetView }) {
  return (
    <section className="history-page">
      <p className="history-description">Your saved expression estimates and optional notes. This history is private to your account.</p>
      {loading && <p className="history-status">Loading your history…</p>}
      <ErrorNotice error={error} />
      {!loading && !error && checkins.length === 0 && <div className="empty-result"><span>🌱</span><p>No check-ins saved yet. Your history starts whenever you choose to save one.</p><button className="text-button" onClick={() => onSetView('check-in')}>Take a check-in</button></div>}
      <div className="history-list">
        {checkins.map((item) => {
          const detail = expressions[item.emotion] || { name: item.emotion, emoji: '🙂' }
          return (
            <article className="history-card" key={item.id}>
              <div className="history-mood"><span aria-hidden="true">{detail.emoji}</span><div><h2>{detail.name}</h2><time>{new Date(item.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time></div></div>
              {item.note && <p className="history-note">{item.note}</p>}
              <div className="history-actions"><span>{Math.round(item.confidence * 100)}% expression match</span><button onClick={() => onDelete(item.id)}>Delete</button></div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function RecapPage({ recap, year, setYear, loading, error }) {
  const monthName = (month) => new Date(year, month - 1, 1).toLocaleString([], { month: 'short' })
  const maxCount = Math.max(1, ...(recap?.months || []).map((month) => month.count))
  return (
    <section className="recap-page">
      <div className="page-intro"><span className="eyebrow">YOUR YEAR, IN REFLECTION</span><h1>Expression recap</h1><p>A private summary of expressions you chose to save. This isn’t a summary of your feelings or wellbeing.</p></div>
      <label className="year-select">Year <select value={year} onChange={(event) => setYear(Number(event.target.value))}>{Array.from({ length: new Date().getFullYear() - 2019 }, (_, index) => new Date().getFullYear() - index).map((value) => <option key={value}>{value}</option>)}</select></label>
      {loading && <p className="history-status">Putting your recap together…</p>}
      <ErrorNotice error={error} />
      {!loading && recap && (
        <>
          <div className="recap-highlight">
            <span className="recap-emoji">{recap.top_expression ? expressions[recap.top_expression]?.emoji : '🌱'}</span>
            <span className="eyebrow">YOUR MOST SAVED EXPRESSION</span>
            <h2>{recap.top_expression ? expressions[recap.top_expression]?.name || recap.top_expression : 'A fresh start'}</h2>
            <p>{recap.total_checkins} check-in{recap.total_checkins === 1 ? '' : 's'} saved in {year}</p>
          </div>
          <div className="recap-months">
            <h2>Month by month</h2>
            <div className="month-grid">{recap.months.map((month) => (
              <div className="month-item" key={month.month}>
                <span className="month-label">{monthName(month.month)}</span>
                <div className="month-bar-track"><span className="month-bar" style={{ height: `${month.count ? Math.max(5, (month.count / maxCount) * 100) : 0}%` }} /></div>
                <strong>{month.count}</strong>
                {month.top_expression && <span className="month-emotion">{expressions[month.top_expression]?.emoji}</span>}
              </div>
            ))}</div>
            <p className="recap-legend">Bars show saved check-ins; emoji marks that month’s most frequently detected expression.</p>
          </div>
        </>
      )}
      {!loading && recap?.total_checkins === 0 && <div className="empty-result"><span>📅</span><p>Save a few expression check-ins this year and your recap will grow over time.</p></div>}
    </section>
  )
}

function ProfilePage({ user, posts, editing, setEditing, onSave, onDelete, onLike, onRepost, onBookmark, onReply, checkins, error, onNavigate, onLogout }) {
  const [displayName, setDisplayName] = useState(user.display_name || '')
  const [bio, setBio] = useState(user.bio || '')
  const [avatarColor, setAvatarColor] = useState(user.avatar_color || 'lavender')
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarError, setAvatarError] = useState('')
  const [avatarPreview, setAvatarPreview] = useState('')
  useEffect(() => {
    setDisplayName(user.display_name || '')
    setBio(user.bio || '')
    setAvatarColor(user.avatar_color || 'lavender')
    setAvatarFile(null)
    setAvatarError('')
  }, [user, editing])
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('')
      return undefined
    }
    const preview = URL.createObjectURL(avatarFile)
    setAvatarPreview(preview)
    return () => URL.revokeObjectURL(preview)
  }, [avatarFile])
  const submit = (event) => {
    event.preventDefault()
    onSave({ display_name: displayName, bio, avatar_color: avatarColor }, avatarFile)
  }
  return (
    <section className="profile-page">
      <div className="profile-banner" />
      <div className="profile-details">
        <Avatar user={avatarPreview ? { ...user, avatar_url: avatarPreview } : user} size="large" />
        <button className="profile-edit" onClick={() => setEditing(!editing)}>{editing ? 'Cancel edit' : 'Edit profile'}</button>
        <h2>{user.display_name || user.username}</h2><p>@{user.username}</p>
        <p className="profile-bio">{user.bio || 'A little more human, one thread at a time.'}</p>
        <span className="profile-followers"><strong>{user.followers_count || 0}</strong> followers</span>
      </div>
      <div className="profile-shortcuts">
        <button onClick={() => onNavigate('bookmarks')}>Bookmarks</button>
        <button onClick={() => onNavigate('recap')}>Expression recap</button>
        <button onClick={() => onNavigate('history')}>Check-in history</button>
        <button onClick={onLogout}>Sign out</button>
      </div>
      {editing && <form className="profile-edit-form" onSubmit={submit}>
        <label>Display name<input value={displayName} maxLength={80} onChange={(event) => setDisplayName(event.target.value)} required /></label>
        <label>Bio<textarea value={bio} maxLength={280} onChange={(event) => setBio(event.target.value)} /></label>
        <fieldset><legend>Avatar color</legend><div className="avatar-choices">{avatarColors.map((color) => <button type="button" key={color} className={`avatar-choice avatar-${color} ${avatarColor === color ? 'chosen' : ''}`} aria-label={`${color} avatar`} aria-pressed={avatarColor === color} onClick={() => setAvatarColor(color)} />)}</div></fieldset>
        <label className="avatar-upload">Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          const file = event.target.files?.[0]
          setAvatarError('')
          if (file && file.size > 2_000_000) {
            setAvatarError('Choose an image that is 2 MB or smaller.')
            event.target.value = ''
            return
          }
          setAvatarFile(file || null)
        }} /><span>Choose a JPEG, PNG, or WebP (2 MB max)</span></label>
        <ErrorNotice error={avatarError || error} /><button className="save-button">Save profile</button>
      </form>}
      <div className="feed-tabs profile-tabs"><button className="selected">Threads</button></div>
      <section className="feed-list">
        {posts.length ? posts.map((post) => <PostCard key={post.id} post={post} user={user} checkins={checkins} onLike={onLike} onRepost={onRepost} onBookmark={onBookmark} onDelete={onDelete} onReply={onReply} />) : <div className="empty-result"><span>✎</span><p>Your threads will show up here.</p></div>}
      </section>
    </section>
  )
}

export default function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [user, setUser] = useState(null)
  const [initializing, setInitializing] = useState(true)
  const [backendError, setBackendError] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [view, setView] = useState('feed')
  const [feedTab, setFeedTab] = useState('for-you')
  const [activityFilter, setActivityFilter] = useState('All')
  const [posts, setPosts] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [checkins, setCheckins] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [pageError, setPageError] = useState('')
  const [loading, setLoading] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [result, setResult] = useState(null)
  const [note, setNote] = useState('')
  const [cameraError, setCameraError] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [savingCheckin, setSavingCheckin] = useState(false)
  const [checkinSaved, setCheckinSaved] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [recap, setRecap] = useState(null)
  const [recapYear, setRecapYear] = useState(new Date().getFullYear())
  const [recapLoading, setRecapLoading] = useState(false)
  const [profileEditing, setProfileEditing] = useState(false)

  useEffect(() => {
    let active = true
    api('/auth/me')
      .then((account) => { if (active) setUser(account) })
      .catch((error) => {
        if (active && error.status !== 401) setBackendError(error.message)
      })
      .finally(() => { if (active) setInitializing(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!user) return
    let active = true
    setLoading(true)
    setPageError('')
    const tasks = []
    if (view === 'feed' || view === 'profile') {
      const scope = view === 'feed' ? feedTab : 'for-you'
      tasks.push(api(`/posts?scope=${scope}`).then((items) => {
        if (active) setPosts(view === 'profile' ? items.filter((post) => post.author.id === user.id) : items)
      }))
    } else if (view === 'bookmarks') {
      tasks.push(api('/bookmarks').then((items) => { if (active) setPosts(items) }))
    } else if (view === 'search' && search.trim()) {
      tasks.push(api(`/search?q=${encodeURIComponent(search.trim())}`).then((items) => { if (active) setPosts(items) }))
    } else if (view === 'search') {
      setPosts([])
    }
    if (view === 'check-in' || view === 'history' || view === 'recap' || view === 'feed') {
      setHistoryLoading(true)
      tasks.push(api('/check-ins').then((items) => { if (active) setCheckins(items) }))
        .finally(() => { if (active) setHistoryLoading(false) })
    }
    if (tasks.length === 0) setLoading(false)
    Promise.all(tasks)
      .catch((error) => { if (active) setPageError(error.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user, view, feedTab, search])

  useEffect(() => {
    if (!user) return
    let active = true
    api('/users/suggestions')
      .then((items) => { if (active) setSuggestions(items) })
      .catch((error) => { if (active) setPageError(error.message) })
    return () => { active = false }
  }, [user, user?.id])

  useEffect(() => {
    if (!user) return
    let active = true
    api('/notifications')
      .then((items) => { if (active) setUnreadCount(items.filter((item) => !item.read).length) })
      .catch((error) => { if (active) setPageError(error.message) })
    return () => { active = false }
  }, [user, user?.id])

  useEffect(() => {
    if (!user || view !== 'recap') return
    let active = true
    setRecapLoading(true)
    setPageError('')
    api(`/check-ins/recap?year=${recapYear}`)
      .then((value) => { if (active) setRecap(value) })
      .catch((error) => { if (active) setPageError(error.message) })
      .finally(() => { if (active) setRecapLoading(false) })
    return () => { active = false }
  }, [user, view, recapYear])

  useEffect(() => {
    if (view !== 'activity' || !user) return
    let active = true
    api('/notifications')
      .then(async (items) => {
        if (active) setNotifications(items)
        if (items.some((item) => !item.read)) {
        await api('/notifications/read', { method: 'POST' })
        }
        if (active) {
        setUnreadCount(0)
        setNotifications(items.map((item) => ({ ...item, read: true })))
        }
      })
      .catch((error) => { if (active) setPageError(error.message) })
    return () => { active = false }
  }, [view, user])

  useEffect(() => {
    if (view !== 'check-in' || !user) return undefined
    let active = true
    let stream
    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is not available in this browser.')
        stream = await navigator.mediaDevices.getUserMedia({ video: true })
        if (!active) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        if (active) setStreaming(true)
      } catch (error) {
        if (active) setCameraError(error.message || 'Could not start the webcam. Check browser camera permissions.')
      }
    }
    setCameraError('')
    setStreaming(false)
    startCamera()
    return () => {
      active = false
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [view, user])

  async function authenticate(mode, credentials) {
    setAuthBusy(true)
    setAuthError('')
    setBackendError('')
    try {
      const account = await api(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      })
      setUser(account)
      setView('feed')
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthBusy(false)
    }
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' })
      setUser(null)
      setPosts([])
      setCheckins([])
      setSuggestions([])
      setView('feed')
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function publishThread() {
    if (!draft.trim()) return
    try {
      await api('/posts', { method: 'POST', body: JSON.stringify({ content: draft.trim() }) })
      setDraft('')
      setComposerOpen(false)
      setView('feed')
      setFeedTab('for-you')
      setPageError('')
      const items = await api('/posts?scope=for-you')
      setPosts(items)
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function toggleLike(id) {
    const post = posts.find((item) => item.id === id)
    if (!post) return
    try {
      const result = await api(`/posts/${id}/like`, { method: 'POST' })
      setPosts((items) => items.map((item) => item.id === id ? { ...item, liked: result.liked, likes: item.likes + (result.liked ? 1 : -1) } : item))
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function toggleRepost(id) {
    const post = posts.find((item) => item.id === id)
    if (!post) return
    try {
      const result = await api(`/posts/${id}/repost`, { method: 'POST' })
      setPosts((items) => items.map((item) => item.id === id ? { ...item, reposted: result.reposted, reposts: item.reposts + (result.reposted ? 1 : -1) } : item))
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function toggleBookmark(id) {
    const post = posts.find((item) => item.id === id)
    if (!post) return
    try {
      const result = await api(`/posts/${id}/bookmark`, { method: 'POST' })
      setPosts((items) => view === 'bookmarks' && !result.bookmarked
        ? items.filter((item) => item.id !== id)
        : items.map((item) => item.id === id ? { ...item, bookmarked: result.bookmarked } : item))
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function deletePost(id) {
    if (!window.confirm('Delete this thread? This can’t be undone.')) return
    try {
      await api(`/posts/${id}`, { method: 'DELETE' })
      setPosts((items) => items.filter((post) => post.id !== id))
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function addReply(postId, content, sharedCheckinId) {
    const reply = await api(`/posts/${postId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ content, shared_checkin_id: sharedCheckinId ? Number(sharedCheckinId) : null }),
    })
    setPosts((items) => items.map((post) => post.id === postId
      ? { ...post, replies: [...post.replies, reply], replies_count: post.replies_count + 1 }
      : post))
  }

  async function toggleFollow(id) {
    try {
      const { following } = await api(`/users/${id}/follow`, { method: 'POST' })
      setSuggestions((items) => items.map((person) => person.id === id ? { ...person, following } : person))
      if (view === 'feed' && feedTab === 'following') {
        setPosts(await api('/posts?scope=following'))
      }
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function saveProfile(changes, avatarFile) {
    try {
      let updated = await api('/users/me', { method: 'PUT', body: JSON.stringify(changes) })
      if (avatarFile) {
        const formData = new FormData()
        formData.append('file', avatarFile)
        updated = await api('/users/me/avatar', { method: 'POST', body: formData })
      }
      setUser(updated)
      setProfileEditing(false)
      setPageError('')
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function captureAndSend() {
    setPageError('')
    setResult(null)
    setDetecting(true)
    try {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || !video.videoWidth || !video.videoHeight) throw new Error('The webcam is not ready yet. Wait for the video to appear, then try again.')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Could not capture an image from the webcam.')
      context.drawImage(video, 0, 0)
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((image) => image ? resolve(image) : reject(new Error('Could not create an image from the webcam frame.')), 'image/jpeg')
      })
      const formData = new FormData()
      formData.append('file', blob, 'capture.jpg')
      setResult(await api('/detect', { method: 'POST', body: formData }))
      setCheckinSaved(false)
      setNote('')
    } catch (error) {
      setPageError(error.message)
    } finally {
      setDetecting(false)
    }
  }

  async function saveCheckin() {
    const face = result?.faces?.[0]
    if (!face) return
    setSavingCheckin(true)
    setPageError('')
    try {
      const checkin = await api('/check-ins', {
        method: 'POST',
        body: JSON.stringify({ emotion: face.label, confidence: face.confidence, note }),
      })
      setCheckins((items) => [checkin, ...items])
      setCheckinSaved(true)
    } catch (error) {
      setPageError(error.message)
    } finally {
      setSavingCheckin(false)
    }
  }

  async function deleteCheckin(id) {
    try {
      await api(`/check-ins/${id}`, { method: 'DELETE' })
      setCheckins((items) => items.filter((item) => item.id !== id))
    } catch (error) {
      setPageError(error.message)
    }
  }

  const onPostLike = async (id) => { await toggleLike(id) }
  const onPostRepost = async (id) => { await toggleRepost(id) }
  const onPostBookmark = async (id) => { await toggleBookmark(id) }
  const onPostDelete = async (id) => { await deletePost(id) }
  const onPostReply = async (id, text, checkinId) => { await addReply(id, text, checkinId) }
  const postActions = { user, checkins, onLike: onPostLike, onRepost: onPostRepost, onBookmark: onPostBookmark, onDelete: onPostDelete, onReply: onPostReply }

  if (initializing) return <main className="auth-loading"><span className="brand-mark"><Icon name="sparkle" size={24} /></span><p>Opening your MoodFeed…</p></main>
  if (!user) return <AuthPage onAuthenticate={authenticate} error={authError} busy={authBusy} backendError={backendError} />

  const titles = { feed: 'Home', search: 'Search', activity: 'Activity', profile: 'Profile', 'check-in': 'Expression check-in', history: 'Your expression history', recap: 'Your year', bookmarks: 'Bookmarks' }

  return (
    <div className="app-layout">
      <Sidebar view={view} setView={setView} openComposer={() => setComposerOpen(true)} user={user} unreadCount={unreadCount} onLogout={logout} />
      <main className="main-column">
        <header className="mobile-header"><span className="brand-mark"><Icon name="sparkle" size={22} /></span><strong>MoodFeed</strong><Avatar user={user} size="small" /></header>
        <header className="content-header"><h1>{titles[view]}</h1>{view === 'feed' && <button className="icon-button header-action" aria-label="New thread" onClick={() => setComposerOpen(true)}><Icon name="plus" /></button>}</header>

        {view === 'feed' && <>
          <div className="feed-tabs" role="tablist" aria-label="Feed selection">
            <button role="tab" aria-selected={feedTab === 'for-you'} className={feedTab === 'for-you' ? 'selected' : ''} onClick={() => setFeedTab('for-you')}>For you</button>
            <button role="tab" aria-selected={feedTab === 'following'} className={feedTab === 'following' ? 'selected' : ''} onClick={() => setFeedTab('following')}>Following</button>
          </div>
          <button className="quick-composer" onClick={() => setComposerOpen(true)}><Avatar user={user} /><span>What's new?</span><span className="quick-post">Post</span></button>
          <ErrorNotice error={pageError} />
          <section className="feed-list" aria-label={`${feedTab} threads`}>
            {posts.map((post) => <PostCard key={post.id} post={post} {...postActions} />)}
            {!loading && posts.length === 0 && <div className="empty-result"><span>🌿</span><p>{feedTab === 'following' ? 'Follow a few people and their threads will show up here.' : 'No threads yet. Start the conversation with your first post.'}</p><button className="text-button" onClick={() => setComposerOpen(true)}>Start a thread</button></div>}
            {loading && <p className="history-status">Loading threads…</p>}
          </section>
        </>}

        {view === 'search' && <>
          <form className="search-field" onSubmit={(event) => { event.preventDefault(); setPageError('') }}><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search threads" aria-label="Search threads" /></form>
          <ErrorNotice error={pageError} />
          <section className="feed-list search-results">{posts.map((post) => <PostCard key={post.id} post={post} {...postActions} />)}{!search.trim() && <div className="empty-result"><span>⌕</span><p>Search conversations across MoodFeed.</p></div>}{search.trim() && posts.length === 0 && !loading && <div className="empty-result"><span>⌕</span><p>No threads match “{search}”.</p></div>}</section>
        </>}

        {view === 'bookmarks' && <>
          <p className="history-description page-side-padding">Threads you’ve bookmarked for later.</p><ErrorNotice error={pageError} />
          <section className="feed-list">{posts.map((post) => <PostCard key={post.id} post={post} {...postActions} />)}{!loading && posts.length === 0 && <div className="empty-result"><span>🔖</span><p>Your saved threads will appear here.</p></div>}</section>
        </>}

        {view === 'profile' && <>
          <ErrorNotice error={pageError} />
          <ProfilePage user={user} posts={posts} editing={profileEditing} setEditing={setProfileEditing} onSave={saveProfile} error={pageError} onNavigate={setView} onLogout={logout} {...postActions} />
        </>}

        {view === 'activity' && <>
          <div className="activity-filter" aria-label="Filter activity">
            {['All', 'Replies', 'Likes'].map((filter) => <button key={filter} className={activityFilter === filter ? 'selected' : ''} aria-pressed={activityFilter === filter} onClick={() => setActivityFilter(filter)}>{filter}</button>)}
          </div>
          <ErrorNotice error={pageError} />
          {notifications.filter((item) => activityFilter === 'All' || (activityFilter === 'Replies' ? item.kind === 'reply' : item.kind === 'like')).map((item) => (
            <article className="activity-item" key={item.id}>
              <span className={`activity-icon ${item.kind === 'like' ? 'icon-peach' : 'icon-lavender'}`}><Icon name={item.kind === 'like' ? 'heart' : 'message'} size={18} /></span>
              <Avatar user={item.actor} />
              <div className="activity-copy"><p><strong>{item.actor.username}</strong> {item.kind === 'like' ? 'liked your thread' : 'replied to your thread'} <time>{relativeTime(item.created_at)}</time></p><span>{item.post_preview}</span></div>
            </article>
          ))}
          {notifications.filter((item) => activityFilter === 'All' || (activityFilter === 'Replies' ? item.kind === 'reply' : item.kind === 'like')).length === 0 && !pageError && <div className="empty-result"><span>♡</span><p>You’re all caught up. New replies and likes will show up here.</p></div>}
        </>}

        {view === 'check-in' && <>
          <ErrorNotice error={pageError} />
          <CheckinPage videoRef={videoRef} canvasRef={canvasRef} streaming={streaming} cameraError={cameraError} detecting={detecting} result={result} note={note} setNote={setNote} error="" saved={checkinSaved} saving={savingCheckin} captureAndSend={captureAndSend} saveCheckin={saveCheckin} />
        </>}

        {view === 'history' && <HistoryPage checkins={checkins} loading={historyLoading} error={pageError} onDelete={deleteCheckin} onSetView={setView} />}

        {view === 'recap' && <>
          <RecapPage recap={recap} year={recapYear} setYear={setRecapYear} loading={recapLoading} error={pageError} />
          <button className="text-button recap-history-link" onClick={() => setView('history')}>See your saved check-ins</button>
        </>}

        <nav className="mobile-nav" aria-label="Mobile navigation">
          <button className={view === 'feed' ? 'mobile-active' : ''} onClick={() => setView('feed')} aria-label="Home"><Icon name="home" /></button>
          <button className={view === 'search' ? 'mobile-active' : ''} onClick={() => setView('search')} aria-label="Search"><Icon name="search" /></button>
          <button className="mobile-create" onClick={() => setComposerOpen(true)} aria-label="New thread"><Icon name="plus" /></button>
          <button className={view === 'check-in' ? 'mobile-active' : ''} onClick={() => setView('check-in')} aria-label="Expression check-in"><Icon name="camera" /></button>
          <button className={view === 'activity' ? 'mobile-active' : ''} onClick={() => setView('activity')} aria-label="Activity"><Icon name="heart" /></button>
          <button className={view === 'profile' ? 'mobile-active' : ''} onClick={() => setView('profile')} aria-label="Profile"><Icon name="profile" /></button>
        </nav>
      </main>
      <Suggestions users={suggestions} onFollow={toggleFollow} setView={setView} />
      {composerOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false) }}><ThreadComposer user={user} draft={draft} setDraft={setDraft} onSubmit={publishThread} onCancel={() => setComposerOpen(false)} modal /></div>}
    </div>
  )
}
