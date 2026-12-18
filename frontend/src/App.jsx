import { useState, useEffect, useCallback } from 'react'
import Dashboard from './components/Dashboard.jsx'

const API_BASE = '/api'

export default function App() {
  const [listings, setListings] = useState([])
  const [stats, setStats] = useState({ total: 0, compliant: 0, non_compliant: 0 })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [samplesLoading, setSamplesLoading] = useState(false)
  const [notification, setNotification] = useState(null)

  const showNotification = (message, type = 'info') => {
    setNotification({ message, type })
    setTimeout(() => setNotification(null), 4000)
  }

  const fetchListings = useCallback(async (filter = statusFilter) => {
    setLoading(true)
    try {
      const url = filter === 'ALL'
        ? `${API_BASE}/listings`
        : `${API_BASE}/listings?status=${filter}`
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setListings(data)
    } catch (err) {
      showNotification(`Failed to load listings: ${err.message}`, 'error')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/stats`)
      if (!res.ok) return
      const data = await res.json()
      setStats(data)
    } catch (err) {
      console.warn('Stats fetch failed:', err)
    }
  }, [])

  useEffect(() => {
    fetchListings()
    fetchStats()
  }, [])

  const handleFilterChange = (newFilter) => {
    setStatusFilter(newFilter)
    fetchListings(newFilter)
  }

  const handleProcessSamples = async () => {
    setSamplesLoading(true)
    try {
      const res = await fetch(`${API_BASE}/process-samples`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Failed to process samples')
      showNotification(
        `Audited ${data.processed} listings (${data.skipped} already loaded).`,
        'success'
      )
      await fetchListings('ALL')
      setStatusFilter('ALL')
      await fetchStats()
    } catch (err) {
      showNotification(`Error: ${err.message}`, 'error')
    } finally {
      setSamplesLoading(false)
    }
  }

  const handleUploadSuccess = async () => {
    await fetchListings('ALL')
    setStatusFilter('ALL')
    await fetchStats()
    showNotification('Product audited successfully and added to records!', 'success')
  }

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/listings/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      showNotification('Record deleted.', 'info')
      await fetchListings()
      await fetchStats()
    } catch (err) {
      showNotification(`Delete error: ${err.message}`, 'error')
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-900 font-sans">
      {/* Global Notification Toast (Warm Light Palette) */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 animate-slide-up px-4 py-2.5 rounded-lg shadow-md border text-xs font-semibold max-w-sm flex items-center gap-2 ${
          notification.type === 'success'
            ? 'bg-forest-50 border-forest-300 text-forest-800'
            : notification.type === 'error'
            ? 'bg-violation-50 border-violation-300 text-violation-800'
            : 'bg-ember-50 border-ember-300 text-ember-800'
        }`}>
          <span>{notification.message}</span>
        </div>
      )}

      <Dashboard
        listings={listings}
        stats={stats}
        loading={loading}
        samplesLoading={samplesLoading}
        statusFilter={statusFilter}
        onFilterChange={handleFilterChange}
        onProcessSamples={handleProcessSamples}
        onUploadSuccess={handleUploadSuccess}
        onDelete={handleDelete}
        onRefresh={() => { fetchListings(); fetchStats() }}
        showNotification={showNotification}
      />
    </div>
  )
}
