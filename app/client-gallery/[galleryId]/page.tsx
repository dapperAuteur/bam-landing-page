// app/client-gallery/[galleryId]/page.tsx
'use client'

import { useState, useEffect, use } from 'react';
import type { ClientGallery, ClientMedia, MediaType } from '@/types/client-gallery'
import AccessCodeForm from '@/components/client-gallery/AccessCodeForm'
import GalleryHeader from '@/components/client-gallery/GalleryHeader'
import MediaFilter from '@/components/client-gallery/MediaFilter'
import MediaCard from '@/components/client-gallery/MediaCard'
import Lightbox from '@/components/client-gallery/Lightbox'
import PhotoCarousel from '@/components/ui/PhotoCarousel'
import { tooManyTriesMessage } from '@/lib/access/rules'
import { extensionFromDisposition } from '@/lib/client-gallery/downloads'

// Must match ACCESS_CODE_HEADER in lib/client-gallery/access.ts (a server-only module).
const ACCESS_CODE_HEADER = 'x-gallery-access-code'

interface ClientGalleryPageProps {
  params: Promise<{ galleryId: string }>
}

export default function ClientGalleryPage(props: ClientGalleryPageProps) {
  const params = use(props.params);
  const [gallery, setGallery] = useState<ClientGallery | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [authenticated, setAuthenticated] = useState(false)
  const [selectedItem, setSelectedItem] = useState<ClientMedia | null>(null)
  const [downloadingAll, setDownloadingAll] = useState(false)
  const [activeFilter, setActiveFilter] = useState<MediaType | 'all'>('all')
  const [showSlideshow, setShowSlideshow] = useState(false)
  const [reviewer, setReviewer] = useState('')
  // The code that unlocked this gallery. Kept in memory only (never localStorage) and sent on
  // every photo action and download, because the API checks it on each call.
  const [accessCode, setAccessCode] = useState<string | null>(null)
  const [lockNotice, setLockNotice] = useState<string | null>(null)
  // The server saw a signed-in admin and sent a protected gallery whole (no code needed).
  const [adminView, setAdminView] = useState(false)

  const galleryHeaders = (extra: Record<string, string> = {}): Record<string, string> =>
    accessCode ? { ...extra, [ACCESS_CODE_HEADER]: encodeURIComponent(accessCode) } : extra

  // A 401 means the code is missing or no longer matches (BAM changed it, or turned the
  // password on). Hide the photos and send the viewer back to the code form.
  const lockGallery = () => {
    setAccessCode(null)
    setAdminView(false)
    setAuthenticated(false)
    setSelectedItem(null)
    setShowSlideshow(false)
    setGallery(prev =>
      prev ? { ...prev, photos: [], settings: { ...prev.settings, requirePassword: true } } : prev
    )
    setLockNotice('Enter your access code again to keep viewing this gallery.')
  }

  // Remember the reviewer's name per gallery so approvals are attributed.
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(`gallery-reviewer-${params.galleryId}`) : null
    if (saved) setReviewer(saved)
  }, [params.galleryId])
  useEffect(() => {
    if (typeof window !== 'undefined' && reviewer) window.localStorage.setItem(`gallery-reviewer-${params.galleryId}`, reviewer)
  }, [reviewer, params.galleryId])

  useEffect(() => {
    fetchGallery()
  }, [params.galleryId])

  const fetchGallery = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/client-gallery/${params.galleryId}`)

      if (!response.ok) {
        if (response.status === 404) setError('Gallery not found or expired')
        else if (response.status === 410) setError('Gallery has expired')
        else setError('Failed to load gallery')
        return
      }

      const data = await response.json()
      setGallery(data.gallery)

      // adminView: the server checked the admin session (app/api/client-gallery/[galleryId]/route.ts).
      const isAdminView = data.adminView === true
      setAdminView(isAdminView)
      if (!data.gallery.settings?.requirePassword || isAdminView) {
        setAuthenticated(true)
      }
    } catch {
      setError('Failed to load gallery')
    } finally {
      setLoading(false)
    }
  }

  // 429: too many wrong codes lately (lib/access/guess-limit.ts). The message says how long to wait.
  const showTooManyTries = async (response: Response) => {
    setError(await tooManyTriesMessage(response))
  }

  const handleAuthenticate = async (code: string): Promise<boolean | string> => {
    try {
      const response = await fetch(`/api/client-gallery/${params.galleryId}/authenticate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: code })
      })

      if (response.status === 429) return tooManyTriesMessage(response)
      if (response.status === 410) return 'Gallery has expired'
      if (response.ok) {
        const data = await response.json()
        if (!data.gallery) return false
        setGallery(data.gallery)
        setAccessCode(code)
        setLockNotice(null)
        setAuthenticated(true)
        return true
      }
      return false
    } catch {
      return false
    }
  }

  // Returns false when the download loop should stop (the gallery locked itself).
  const handleDownload = async (item: ClientMedia): Promise<boolean> => {
    if (!gallery?.settings.allowDownloads) return false

    try {
      const mediaId = item.cloudinaryId || item.id
      const response = await fetch(`/api/client-gallery/${params.galleryId}/download/${encodeURIComponent(mediaId)}`, {
        method: 'POST',
        headers: galleryHeaders()
      })

      if (response.status === 401) {
        lockGallery()
        return false
      }
      if (response.status === 429) {
        await showTooManyTries(response)
        return false
      }

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        // The server names the file: a laptop-size copy can be a JPEG when the original is not.
        const ext = extensionFromDisposition(response.headers.get('Content-Disposition'))
          || item.metadata?.format || item.mimeType?.split('/').pop() || 'jpg'
        a.download = `${gallery.eventName}-${item.title || item.id}.${ext}`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        setError('Download failed. Please try again.')
      }
    } catch {
      setError('Download failed. Please try again.')
    }
    return true
  }

  const downloadAll = async () => {
    if (!gallery?.settings.allowDownloads || !gallery.photos?.length) return

    setDownloadingAll(true)
    try {
      for (const item of gallery.photos) {
        if (!(await handleDownload(item))) break
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } catch {
      setError('Failed to download all files')
    } finally {
      setDownloadingAll(false)
    }
  }

  const setApproval = async (itemId: string, status: 'approved' | 'rejected') => {
    // Optimistic update first so the client gets instant feedback.
    const apply = (p: ClientMedia) =>
      p.id === itemId ? { ...p, approvalStatus: status } : p
    setGallery(prev => (prev ? { ...prev, photos: prev.photos.map(apply) } : prev))
    setSelectedItem(prev => (prev && prev.id === itemId ? { ...prev, approvalStatus: status } : prev))
    try {
      const response = await fetch(`/api/client-gallery/${params.galleryId}/photos/${itemId}`, {
        method: 'POST',
        headers: galleryHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: status === 'approved' ? 'approve' : 'reject', reviewer })
      })
      if (response.status === 401) lockGallery()
      else if (response.status === 429) await showTooManyTries(response)
    } catch {
      // Optimistic update stays; client can retry.
    }
  }

  const toggleFavorite = async (itemId: string) => {
    try {
      const response = await fetch(`/api/client-gallery/${params.galleryId}/photos/${itemId}`, {
        method: 'POST',
        headers: galleryHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'like' })
      })

      if (response.status === 401) {
        lockGallery()
      } else if (response.status === 429) {
        await showTooManyTries(response)
      } else if (response.ok) {
        setGallery(prev => {
          if (!prev) return prev
          const updatedPhotos = prev.photos.map(p =>
            p.id === itemId
              ? { ...p, likes: (p.likes || 0) + 1, isFavorite: !p.isFavorite }
              : p
          )
          return { ...prev, photos: updatedPhotos }
        })
        // Also update selected item if it's the one being liked
        setSelectedItem(prev => {
          if (!prev || prev.id !== itemId) return prev
          return { ...prev, likes: (prev.likes || 0) + 1, isFavorite: !prev.isFavorite }
        })
      }
    } catch {
      // Silently fail for likes
    }
  }

  const addComment = async (itemId: string, text: string) => {
    try {
      const response = await fetch(`/api/client-gallery/${params.galleryId}/photos/${itemId}`, {
        method: 'POST',
        headers: galleryHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'comment', comment: text, reviewer })
      })

      if (response.status === 401) {
        lockGallery()
      } else if (response.status === 429) {
        await showTooManyTries(response)
      } else if (response.ok) {
        const newComment = { id: Date.now().toString(), text, timestamp: new Date() }
        setGallery(prev => {
          if (!prev) return prev
          return {
            ...prev,
            photos: prev.photos.map(p =>
              p.id === itemId
                ? { ...p, comments: [...(p.comments || []), newComment] }
                : p
            )
          }
        })
        setSelectedItem(prev => {
          if (!prev || prev.id !== itemId) return prev
          return { ...prev, comments: [...(prev.comments || []), newComment] }
        })
      }
    } catch {
      // Silently fail for comments
    }
  }

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600" role="status">
            <span className="sr-only">Loading</span>
          </div>
          <p className="mt-4 text-gray-600">Loading your gallery...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (error && !gallery) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4" role="alert">{error}</p>
          <button
            onClick={() => { setError(null); fetchGallery() }}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!gallery) return null

  // Password protection
  if (gallery.settings.requirePassword && !authenticated) {
    return (
      <AccessCodeForm
        eventName={gallery.eventName}
        clientName={gallery.clientName}
        onAuthenticate={handleAuthenticate}
        notice={lockNotice}
      />
    )
  }

  // Filter media
  const filteredMedia = activeFilter === 'all'
    ? gallery.photos
    : gallery.photos.filter(p => (p.mediaType || 'image') === activeFilter)

  return (
    <div className="min-h-screen bg-gray-50">
      <GalleryHeader
        gallery={gallery}
        downloadingAll={downloadingAll}
        onDownloadAll={downloadAll}
      />

      {/* Error toast */}
      {error && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md flex justify-between items-center" role="alert">
            <p>{error}</p>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700" aria-label="Dismiss">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {adminView && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <p className="bg-amber-50 border border-amber-200 text-amber-900 rounded-md px-4 py-3 text-sm">
            Admin view: you are signed in as admin, so this gallery opened without its access code. Clients still need the code.
          </p>
        </div>
      )}

      {/* Reviewer identity (for approvals) */}
      {gallery.settings.allowApprovals && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="bg-blue-50 border border-blue-200 rounded-md px-4 py-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-blue-900 font-medium">Reviewing as:</span>
            <input
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              placeholder={gallery.clientName || 'Your name'}
              className="flex-1 min-w-[180px] border border-gray-300 rounded px-3 py-1.5"
              aria-label="Your name (for approvals)"
            />
            <span className="text-blue-800/70">Your name is saved with the photos you approve or reject.</span>
          </div>
        </div>
      )}

      {/* Media Grid */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between gap-4">
          <MediaFilter
            media={gallery.photos}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
          />
          {gallery.photos.some(p => (p.mediaType || 'image') === 'image') && (
            <button
              onClick={() => setShowSlideshow(true)}
              className="shrink-0 px-4 py-2 rounded-md bg-gray-900 text-white text-sm hover:bg-gray-700"
            >
              🎠 Slideshow
            </button>
          )}
        </div>

        {!filteredMedia || filteredMedia.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No content has been uploaded yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredMedia.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                allowDownloads={gallery.settings.allowDownloads}
                onSelect={setSelectedItem}
                onDownload={handleDownload}
                onToggleFavorite={toggleFavorite}
                onApprove={setApproval}
                allowApprovals={gallery.settings.allowApprovals}
              />
            ))}
          </div>
        )}
      </div>

      {/* Lightbox */}
      {selectedItem && (
        <Lightbox
          item={selectedItem}
          allowDownloads={gallery.settings.allowDownloads}
          allowApprovals={gallery.settings.allowApprovals}
          onClose={() => setSelectedItem(null)}
          onDownload={handleDownload}
          onToggleFavorite={toggleFavorite}
          onAddComment={addComment}
          onApprove={setApproval}
        />
      )}

      {/* Slideshow */}
      {showSlideshow && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Slideshow"
          onClick={() => setShowSlideshow(false)}
        >
          <button
            onClick={() => setShowSlideshow(false)}
            aria-label="Close slideshow"
            className="absolute top-4 right-4 text-white bg-black/50 rounded-full w-11 h-11 flex items-center justify-center"
          >
            ✕
          </button>
          <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <PhotoCarousel
              images={gallery.photos
                .filter(p => (p.mediaType || 'image') === 'image')
                .map(p => ({ url: p.originalUrl, alt: p.title, title: p.title }))}
            />
          </div>
        </div>
      )}
    </div>
  )
}
