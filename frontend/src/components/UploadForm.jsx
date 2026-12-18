import { useState, useRef } from 'react'
import ScreenCapture from './ScreenCapture'

const IconUpload = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
  </svg>
)

const IconImage = () => (
  <svg className="w-8 h-8 text-ink-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
  </svg>
)

export default function UploadForm({ onSuccess, showNotification }) {
  const [dragging, setDragging] = useState(false)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [productName, setProductName] = useState('')
  const [listingText, setListingText] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef(null)

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      showNotification('Please select a valid image file.', 'error')
      return
    }
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    if (!productName) {
      setProductName(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '))
    }
  }

  const handleCapture = (file) => {
  handleFile(file)
  showNotification('Screen region captured! Add a product name and run the audit.', 'success')
}

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    handleFile(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragging(true)
  }

  const handleDragLeave = () => setDragging(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!imageFile) {
      showNotification('Please select a product label image.', 'error')
      return
    }
    if (!productName.trim()) {
      showNotification('Please enter a product name.', 'error')
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('image', imageFile)
      formData.append('product_name', productName.trim())
      if (listingText.trim()) {
        formData.append('listing_text', listingText.trim())
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Upload failed')

      // Reset form
      setImageFile(null)
      setImagePreview(null)
      setProductName('')
      setListingText('')
      if (fileInputRef.current) fileInputRef.current.value = ''

      onSuccess()
    } catch (err) {
      showNotification(`Audit failed: ${err.message}`, 'error')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="bg-white rounded-md p-5 border border-ink-200 shadow-xs">
      <form onSubmit={handleSubmit} className="space-y-4" id="upload-form">
        {/* Screen capture button */}
<ScreenCapture onCapture={handleCapture} showNotification={showNotification} />
<div className="flex items-center gap-2 my-1">
  <div className="flex-1 h-px bg-ink-200" />
  <span className="text-xs text-ink-400 font-medium">or</span>
  <div className="flex-1 h-px bg-ink-200" />
</div>
        {/* Drop zone */}
        <div>
          <label className="label text-xs font-bold text-ink-900 uppercase tracking-wider block mb-1.5">
            Product Label Photo *
          </label>
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`
              relative border-2 border-dashed rounded-md cursor-pointer
              flex flex-col items-center justify-center p-4 text-center
              transition-all duration-150 min-h-[140px]
              ${dragging
                ? 'border-[#E87B2A] bg-[#FDF4EC]'
                : imagePreview
                ? 'border-ink-200 bg-canvas-50'
                : 'border-ink-200 hover:border-[#E87B2A] bg-canvas-50 hover:bg-[#FDF4EC]/40'
              }
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              id="image-file-input"
              onChange={(e) => handleFile(e.target.files[0])}
            />

            {imagePreview ? (
              <div className="relative w-full">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full rounded object-contain max-h-40 border-2 border-[#E87B2A]/70 shadow-xs bg-white"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setImageFile(null)
                    setImagePreview(null)
                  }}
                  className="absolute top-1.5 right-1.5 bg-black text-white rounded-full p-1 shadow-sm transition-colors hover:bg-ink-800"
                  title="Remove image"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
            ) : (
              <>
                <IconImage />
                <p className="text-xs text-ink-900 font-medium mt-2">
                  <span className="text-[#E87B2A] font-bold hover:underline">Click to upload</span> or drag image here
                </p>
                <p className="text-[11px] text-ink-600 font-medium mt-0.5">JPG, PNG, WebP up to 10MB</p>
              </>
            )}
          </div>
        </div>

        {/* Product name */}
        <div>
          <label className="label text-xs font-bold text-ink-900 uppercase tracking-wider block mb-1.5" htmlFor="product-name-input">
            Product Title *
          </label>
          <input
            id="product-name-input"
            type="text"
            className="input-field font-medium"
            placeholder="e.g. Britannia Good Day Cookies 600g"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            required
          />
        </div>

        {/* Listing text */}
        <div>
          <label className="label text-xs font-bold text-ink-900 uppercase tracking-wider block mb-1.5" htmlFor="listing-text-input">
            Listing Description <span className="text-ink-500 font-normal lowercase">(optional)</span>
          </label>
          <textarea
            id="listing-text-input"
            className="input-field resize-none font-normal"
            rows={3}
            placeholder="Paste title, description, or bullet points from Amazon/Flipkart listing…"
            value={listingText}
            onChange={(e) => setListingText(e.target.value)}
          />
          <p className="text-[11px] text-ink-600 mt-1 font-medium leading-relaxed">
            Helps verify unit price, MRP tax inclusivity, and manufacturer address if packaging label photo is low resolution.
          </p>
        </div>

        <button
          id="submit-upload-btn"
          type="submit"
          disabled={uploading || !imageFile}
          className="btn-primary w-full justify-center py-2.5 font-bold"
        >
          {uploading ? (
            <><div className="spinner !border-white/30 !border-t-white" /> Analyzing Compliance…</>
          ) : (
            <><IconUpload /><span>Run Compliance Audit</span></>
          )}
        </button>
      </form>
    </div>
  )
}
