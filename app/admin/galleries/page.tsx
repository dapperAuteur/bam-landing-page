// src/app/admin/galleries/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { ClientGallery, ClientMedia, GallerySettings } from '../../../types/client-gallery'
import PhotoPicker from '@/components/ui/PhotoPicker'
import AccessCodeField from '@/components/admin/AccessCodeField'
import RevealAccessCode from '@/components/admin/RevealAccessCode'
import type { Photo } from '@/types/photo'
import { LAPTOP_LONG_EDGE } from '@/lib/client-gallery/downloads'

function getMediaSummary(photos: ClientMedia[]): string {
  if (!photos || photos.length === 0) return '0 items'
  const images = photos.filter(p => !p.mediaType || p.mediaType === 'image').length
  const videos = photos.filter(p => p.mediaType === 'video').length
  const docs = photos.filter(p => p.mediaType === 'document').length
  const parts: string[] = []
  if (images > 0) parts.push(`${images} photo${images !== 1 ? 's' : ''}`)
  if (videos > 0) parts.push(`${videos} video${videos !== 1 ? 's' : ''}`)
  if (docs > 0) parts.push(`${docs} doc${docs !== 1 ? 's' : ''}`)
  return parts.join(', ')
}

export default function AdminGalleriesPage() {
  const [galleries, setGalleries] = useState<ClientGallery[]>([])
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingGallery, setEditingGallery] = useState<ClientGallery | null>(null)
  const [libraryPickerGalleryId, setLibraryPickerGalleryId] = useState<string | null>(null)
  const [sendingGallery, setSendingGallery] = useState<ClientGallery | null>(null)
  const [sendMessage, setSendMessage] = useState('')
  const [sendBusy, setSendBusy] = useState(false)
  // A send that delivered nothing: the reason, and the link so BAM can send it himself.
  const [sendFailure, setSendFailure] = useState<{ message: string; url?: string } | null>(null)
  const [linkCopied, setLinkCopied] = useState(false)

  useEffect(() => {
    fetchGalleries()
  }, [])

  const closeSendDialog = () => {
    setSendingGallery(null)
    setSendMessage('')
    setSendFailure(null)
    setLinkCopied(false)
  }

  const handleSendGallery = async () => {
    if (!sendingGallery) return
    setSendBusy(true)
    setSendFailure(null)
    setLinkCopied(false)
    try {
      const res = await fetch(`/api/admin/galleries/${sendingGallery.galleryId}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: sendMessage }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        alert(
          `Sent to ${sendingGallery.clientEmail}.` +
            (data.inboxLogged ? ' Logged to the Inbox.' : ' (Inbox logging unavailable.)')
        )
        closeSendDialog()
        fetchGalleries()
      } else {
        setSendFailure({
          message: data.error || 'Failed to send the gallery link. Nothing was sent.',
          url: typeof data.galleryUrl === 'string' ? data.galleryUrl : undefined,
        })
      }
    } catch {
      setSendFailure({ message: 'Failed to send the gallery link. Check the connection and try again.' })
    } finally {
      setSendBusy(false)
    }
  }

  const copyGalleryLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
    } catch {
      setLinkCopied(false)
      alert('Could not copy. Select the link and copy it by hand.')
    }
  }

  const addFromLibrary = async (photos: Photo[]) => {
    const galleryId = libraryPickerGalleryId
    setLibraryPickerGalleryId(null)
    if (!galleryId || photos.length === 0) return
    const res = await fetch(`/api/admin/galleries/${galleryId}/photos/from-library`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoIds: photos.map(p => p.id) }),
    })
    if (res.ok) fetchGalleries()
    else alert('Failed to add photos from library')
  }

  const handlePhotoUpload = async (galleryId: string, files: FileList) => {
    setUploadingPhotos(true)
    const formData = new FormData()
    Array.from(files).forEach(file => formData.append('photos', file))
    
    try {
      const response = await fetch(`/api/admin/galleries/${galleryId}/photos`, {
        method: 'POST',
        body: formData
      })
      if (response.ok) fetchGalleries()
    } finally {
      setUploadingPhotos(false)
    }
  }

  const fetchGalleries = async () => {
    try {
      const response = await fetch('/api/admin/galleries')
      const data = await response.json()
      setGalleries(data.galleries)
    } catch (error) {
      console.error('Failed to fetch galleries:', error)
    } finally {
      setLoading(false)
    }
  }

  // FIXED: handleDeletePhoto now properly receives both galleryId and photoId
  const handleDeletePhoto = async (galleryId: string, photoId: string) => {
    if (!confirm('Are you sure you want to delete this photo?')) return
    
    try {
      const response = await fetch(`/api/admin/galleries/${galleryId}/photos/${photoId}`, { 
        method: 'DELETE' 
      })
      if (response.ok) {
        fetchGalleries()
      } else {
        console.error('Failed to delete photo')
      }
    } catch (error) {
      console.error('Error deleting photo:', error)
    }
  }

  const GalleryForm = ({ gallery, onSave, onCancel }: {
    gallery?: ClientGallery
    onSave: (gallery: Partial<ClientGallery>) => void
    onCancel: () => void
  }) => {
    const [formData, setFormData] = useState({
      type: gallery?.type || 'client',
      clientName: gallery?.clientName || '',
      clientEmail: gallery?.clientEmail || '',
      eventName: gallery?.eventName || '',
      eventDate: gallery?.eventDate || '',
      description: gallery?.description || '',
      accessCode: gallery?.accessCode || '',
      expiresAt: gallery?.expiresAt ? new Date(gallery.expiresAt).toISOString().split('T')[0] : '',
      settings: gallery?.settings || {
        allowDownloads: true,
        allowFullSize: false,
        allowSocialSharing: false,
        requirePassword: false,
        showMetadata: false,
        allowApprovals: false,
        layout: 'grid' as const
      }
    })

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      onSave({
        ...formData,
        expiresAt: formData.expiresAt ? new Date(formData.expiresAt) : undefined
      })
    }

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Gallery Type</label>
          <select
            value={formData.type}
            onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as 'client' | 'marketing' }))}
            className="w-full border border-gray-300 rounded-md px-3 py-2"
          >
            <option value="client">Client (private delivery / approval)</option>
            <option value="marketing">Marketing (public showcase at /galleries)</option>
          </select>
          {formData.type === 'marketing' && (
            <p className="text-xs text-gray-500 mt-1">Listed publicly at /galleries for prospective clients. Leave "Require Password" off.</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Client Name</label>
            <input
              type="text"
              value={formData.clientName}
              onChange={(e) => setFormData(prev => ({ ...prev, clientName: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Client Email</label>
            <input
              type="email"
              value={formData.clientEmail}
              onChange={(e) => setFormData(prev => ({ ...prev, clientEmail: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Event Name</label>
            <input
              type="text"
              value={formData.eventName}
              onChange={(e) => setFormData(prev => ({ ...prev, eventName: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Event Date</label>
            <input
              type="date"
              value={formData.eventDate}
              onChange={(e) => setFormData(prev => ({ ...prev, eventDate: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            className="w-full border border-gray-300 rounded-md px-3 py-2"
            rows={3}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <AccessCodeField
            id="gallery-access-code"
            value={formData.accessCode}
            onChange={(accessCode) => setFormData(prev => ({ ...prev, accessCode }))}
            required={formData.settings.requirePassword}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Expires On (Optional)</label>
            <input
              type="date"
              value={formData.expiresAt}
              onChange={(e) => setFormData(prev => ({ ...prev, expiresAt: e.target.value }))}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>
        </div>

        {/* Gallery Settings */}
        <div className="border-t pt-4">
          <h3 className="text-lg font-medium mb-4">Gallery Settings</h3>
          <div className="grid grid-cols-2 gap-4">
            {/* Full size is a kind of download, so it lives under Allow Downloads and turns off with it
                (the server applies the same rule: lib/client-gallery/settings.ts). */}
            <div className="col-span-2 space-y-2">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={formData.settings.allowDownloads}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      allowDownloads: e.target.checked,
                      allowFullSize: e.target.checked ? prev.settings.allowFullSize : false,
                    }
                  }))}
                  className="rounded border-gray-300 mr-2"
                />
                Allow Downloads
              </label>
              <label
                className={`ml-6 flex items-center ${formData.settings.allowDownloads ? '' : 'text-gray-400'}`}
              >
                <input
                  type="checkbox"
                  checked={formData.settings.allowDownloads && formData.settings.allowFullSize}
                  disabled={!formData.settings.allowDownloads}
                  aria-describedby="full-size-note"
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    settings: { ...prev.settings, allowFullSize: e.target.checked }
                  }))}
                  className="rounded border-gray-300 mr-2 disabled:opacity-50"
                />
                Allow Full Size Downloads
              </label>
              <p id="full-size-note" className="ml-6 text-xs text-gray-500">
                {!formData.settings.allowDownloads
                  ? 'Turn on Allow Downloads first.'
                  : formData.settings.allowFullSize
                    ? 'Clients get the original files.'
                    : `Clients get photos sized for a laptop screen (${LAPTOP_LONG_EDGE} px on the long edge). Videos and documents are always the original files.`}
              </p>
            </div>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.settings.requirePassword}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  settings: { ...prev.settings, requirePassword: e.target.checked }
                }))}
                className="rounded border-gray-300 mr-2"
              />
              Require Password
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.settings.showMetadata}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  settings: { ...prev.settings, showMetadata: e.target.checked }
                }))}
                className="rounded border-gray-300 mr-2"
              />
              Show Photo Metadata
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.settings.allowApprovals || false}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  settings: { ...prev.settings, allowApprovals: e.target.checked }
                }))}
                className="rounded border-gray-300 mr-2"
              />
              Let Client Approve / Reject Photos
            </label>
          </div>
        </div>
        <div className="flex justify-end space-x-3 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            {gallery ? 'Update Gallery' : 'Create Gallery'}
          </button>
        </div>
      </form>
    )
  }

  const handleCreateGallery = async (galleryData: Partial<ClientGallery>) => {
    try {
      const response = await fetch('/api/admin/galleries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(galleryData)
      })
      
      if (response.ok) {
        fetchGalleries()
        setShowCreateForm(false)
      } else {
        const data = await response.json().catch(() => ({}))
        alert(data.error || 'Failed to create the gallery.')
      }
    } catch (error) {
      console.error('Failed to create gallery:', error)
    }
  }

  const handleUpdateGallery = async (galleryData: Partial<ClientGallery>) => {
    if (!editingGallery) return
    
    try {
      const response = await fetch(`/api/admin/galleries/${editingGallery.galleryId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(galleryData)
      })
      
      if (response.ok) {
        fetchGalleries()
        setEditingGallery(null)
      } else {
        const data = await response.json().catch(() => ({}))
        alert(data.error || 'Failed to update the gallery.')
      }
    } catch (error) {
      console.error('Failed to update gallery:', error)
    }
  }

  const handleDeleteGallery = async (galleryId: string) => {
    if (!confirm('Are you sure you want to delete this gallery?')) return
    
    try {
      const response = await fetch(`/api/admin/galleries/${galleryId}`, {
        method: 'DELETE'
      })
      
      if (response.ok) {
        fetchGalleries()
      }
    } catch (error) {
      console.error('Failed to delete gallery:', error)
    }
  }

  if (loading) {
    return <div className="p-6">Loading galleries...</div>
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Client Galleries</h1>
        <button
          onClick={() => setShowCreateForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          Create Gallery
        </button>
      </div>

      {/* Create/Edit Form Modal */}
      {(showCreateForm || editingGallery) && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">
              {editingGallery ? 'Edit Gallery' : 'Create New Gallery'}
            </h2>
            <GalleryForm
              gallery={editingGallery || undefined}
              onSave={editingGallery ? handleUpdateGallery : handleCreateGallery}
              onCancel={() => {
                setShowCreateForm(false)
                setEditingGallery(null)
              }}
            />
          </div>
        </div>
      )}

      {/* Send-to-client modal */}
      {sendingGallery && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full">
            <h2 className="text-xl font-bold mb-1">Send gallery to client</h2>
            <p className="text-sm text-gray-600 mb-4">
              Emails the gallery link to <strong>{sendingGallery.clientEmail}</strong>
              {sendingGallery.settings?.requirePassword && sendingGallery.accessCode
                ? ' (the access code is included)'
                : ''}
              . The share is also logged to your WitUS Inbox, and client replies/comments route back there.
            </p>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Optional message
            </label>
            <textarea
              value={sendMessage}
              onChange={(e) => setSendMessage(e.target.value)}
              rows={4}
              placeholder="Hi! Here are your photos from the shoot. Let me know your favorites."
              className="w-full border border-gray-300 rounded-md px-3 py-2 mb-4"
            />
            {sendFailure && (
              <div role="alert" className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p>{sendFailure.message}</p>
                {sendFailure.url && (
                  <div className="mt-2 space-y-2">
                    <p className="break-all font-mono text-xs">{sendFailure.url}</p>
                    {sendingGallery.settings?.requirePassword && sendingGallery.accessCode ? (
                      <p>
                        The gallery needs its access code: <span className="font-mono">{sendingGallery.accessCode}</span>
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => copyGalleryLink(sendFailure.url as string)}
                        className="min-h-11 rounded-md border border-amber-400 bg-white px-4 text-sm font-medium text-amber-900 hover:bg-amber-100"
                      >
                        Copy link
                      </button>
                      <span role="status" aria-live="polite">{linkCopied ? 'Copied.' : ''}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={closeSendDialog}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendBusy}
                onClick={handleSendGallery}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                {sendBusy ? 'Sending…' : 'Send email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Galleries List */}
      <div className="grid gap-6">
        {galleries.map((gallery) => (
          <div key={gallery.galleryId} className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <h3 className="text-lg font-semibold">{gallery.eventName}</h3>
                <p className="text-gray-600">{gallery.clientName} • {gallery.clientEmail}</p>
                <p className="text-sm text-gray-500">
                  {new Date(gallery.eventDate).toLocaleDateString()} &bull; {getMediaSummary(gallery.photos)}
                </p>
                {gallery.settings.allowApprovals && (
                  <p className="text-sm mt-1">
                    <span className="text-green-700 font-medium">
                      ✅ {gallery.photos?.filter(p => p.approvalStatus === 'approved').length || 0} approved
                    </span>
                    {' · '}
                    <span className="text-red-700 font-medium">
                      ❌ {gallery.photos?.filter(p => p.approvalStatus === 'rejected').length || 0} rejected
                    </span>
                    {' · '}
                    <span className="text-gray-500">
                      {gallery.photos?.filter(p => !p.approvalStatus || p.approvalStatus === 'pending').length || 0} pending
                    </span>
                  </p>
                )}
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*,application/pdf,.pptx,.docx,.doc,.xlsx,.xls"
                  onChange={(e) => e.target.files && handlePhotoUpload(gallery.galleryId, e.target.files)}
                  className="hidden"
                  id={`upload-${gallery.galleryId}`}
                />
                <label
                  htmlFor={`upload-${gallery.galleryId}`}
                  className="inline-block mt-2 px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 cursor-pointer"
                >
                  Upload Media
                </label>
                <button
                  type="button"
                  onClick={() => setLibraryPickerGalleryId(gallery.galleryId)}
                  className="inline-block mt-2 ml-2 px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                >
                  Add from library
                </button>
                <div className="mt-2 flex space-x-4 text-sm">
                  <span className={`px-2 py-1 rounded-full ${
                    gallery.settings.allowDownloads ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    Downloads: {gallery.settings.allowDownloads ? 'Enabled' : 'Disabled'}
                  </span>
                  {gallery.settings.requirePassword && (
                    <span className="px-2 py-1 rounded-full bg-yellow-100 text-yellow-800">
                      Password Protected
                    </span>
                  )}
                  {gallery.expiresAt && new Date(gallery.expiresAt) < new Date() && (
                    <span className="px-2 py-1 rounded-full bg-red-100 text-red-800">
                      Expired
                    </span>
                  )}
                </div>
                {gallery.settings.requirePassword && gallery.accessCode && (
                  <RevealAccessCode code={gallery.accessCode} label={gallery.eventName} />
                )}

                {/* FIXED: Photo management section */}
                {gallery.photos && gallery.photos.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Manage Media</h4>
                    <div className="grid grid-cols-6 gap-2">
                      {gallery.photos.slice(0, 6).map((photo) => (
                        <div key={photo.id} className="relative group">
                          {photo.mediaType === 'document' ? (
                            <div className="w-full h-16 bg-gray-100 rounded flex items-center justify-center">
                              <span className="text-xs text-gray-500 uppercase">{photo.metadata?.format || 'doc'}</span>
                            </div>
                          ) : (
                            <img
                              src={photo.thumbnailUrl}
                              alt={photo.title || 'Media'}
                              className="w-full h-16 object-cover rounded"
                            />
                          )}
                          {photo.mediaType === 'video' && (
                            <div className="absolute bottom-0 left-0 bg-black/60 text-white text-[10px] px-1 rounded-tr">
                              VID
                            </div>
                          )}
                          <button
                            onClick={() => handleDeletePhoto(gallery.galleryId, photo.id)}
                            className="absolute top-0 right-0 bg-red-500 text-white text-xs p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Delete"
                          >
                            &times;
                          </button>
                        </div>
                      ))}
                      {gallery.photos.length > 6 && (
                        <div className="flex items-center justify-center bg-gray-100 rounded text-xs text-gray-500">
                          +{gallery.photos.length - 6} more
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  onClick={() => window.open(`/client-gallery/${gallery.galleryId}`, '_blank')}
                  className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                >
                  View
                </button>
                {gallery.type !== 'marketing' && gallery.clientEmail && (
                  <button
                    onClick={() => { setSendingGallery(gallery); setSendMessage('') }}
                    className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200"
                    title={gallery.lastSharedAt ? `Last sent ${new Date(gallery.lastSharedAt).toLocaleString()}` : 'Email the gallery link to the client'}
                  >
                    {gallery.lastSharedAt ? 'Resend link' : 'Send to client'}
                  </button>
                )}
                <button
                  onClick={() => setEditingGallery(gallery)}
                  className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDeleteGallery(gallery.galleryId)}
                  className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {galleries.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">No galleries created yet.</p>
          <button
            onClick={() => setShowCreateForm(true)}
            className="mt-2 text-blue-600 hover:text-blue-700"
          >
            Create your first gallery
          </button>
        </div>
      )}

      <PhotoPicker
        isOpen={libraryPickerGalleryId !== null}
        onClose={() => setLibraryPickerGalleryId(null)}
        allowMultiple
        onSelectMultiple={addFromLibrary}
        title="Add photos from library"
        description="Pick library photos to add to this gallery."
      />
    </div>
  )
}