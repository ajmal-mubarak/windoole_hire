import {
  AlertCircle,
  Briefcase,
  Camera,
  CheckCircle2,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  Send,
  Upload,
  User,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const MAX_FILE_SIZE = 4 * 1024 * 1024

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function HiringPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [currentlyWorking, setCurrentlyWorking] = useState('')
  const [currentEducation, setCurrentEducation] = useState('')
  const [cvFile, setCvFile] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('')
  const [isDraggingCv, setIsDraggingCv] = useState(false)

  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedApp, setSubmittedApp] = useState(null)

  const cvInputRef = useRef(null)
  const photoInputRef = useRef(null)
  const photoPreviewRef = useRef('')

  useEffect(() => {
    return () => {
      if (photoPreviewRef.current) {
        URL.revokeObjectURL(photoPreviewRef.current)
      }
    }
  }, [])

  function clearPhotoSelection() {
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current)
      photoPreviewRef.current = ''
    }
    setPhotoFile(null)
    setPhotoPreviewUrl('')
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  function handleCvSelect(file) {
    if (!file) return
    if (!/\.(pdf|doc|docx)$/i.test(file.name)) {
      setErrors((prev) => ({
        ...prev,
        cv: 'Please upload a PDF, DOC, or DOCX file.',
      }))
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setErrors((prev) => ({
        ...prev,
        cv: 'CV file size must be under 4 MB.',
      }))
      return
    }
    setCvFile(file)
    setErrors((prev) => ({ ...prev, cv: '' }))
  }

  function handlePhotoSelect(file) {
    if (!file) return
    if (!/\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
      setErrors((prev) => ({
        ...prev,
        photo: 'Photo must be JPG, PNG, WEBP, or GIF.',
      }))
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setErrors((prev) => ({
        ...prev,
        photo: 'Photo size must be under 4 MB.',
      }))
      return
    }
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current)
    }
    const nextUrl = URL.createObjectURL(file)
    photoPreviewRef.current = nextUrl
    setPhotoFile(file)
    setPhotoPreviewUrl(nextUrl)
    setErrors((prev) => ({ ...prev, photo: '' }))
  }

  function validateForm() {
    const nextErrors = {}

    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = 'Please enter your full name.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.'
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 7) {
      nextErrors.phone = 'Please enter a valid phone number.'
    }
    if (currentlyWorking !== 'yes' && currentlyWorking !== 'no') {
      nextErrors.currentlyWorking = 'Please choose Yes or No.'
    }
    if (currentlyWorking === 'no' && !currentEducation.trim()) {
      nextErrors.currentEducation = 'Please enter your current education.'
    }
    if (!cvFile) {
      nextErrors.cv = 'Please upload your CV / Resume.'
    } else if (cvFile.size + (photoFile?.size || 0) > 4.3 * 1024 * 1024) {
      nextErrors.cv = 'Combined CV and photo size must stay under 4.3 MB.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitError('')

    if (!validateForm()) return

    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('name', name.trim())
      formData.append('email', email.trim())
      formData.append('phone', phone.trim())
      formData.append('currentlyWorking', currentlyWorking)
      if (currentlyWorking === 'no') {
        formData.append('currentEducation', currentEducation.trim())
      }
      formData.append('cv', cvFile)
      if (photoFile) {
        formData.append('photo', photoFile)
      }

      const res = await fetch('/api/applications', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit application.')
      }

      setSubmittedApp(data.application)
    } catch (err) {
      setSubmitError(err.message || 'Something went wrong while submitting.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleReset() {
    setName('')
    setEmail('')
    setPhone('')
    setCurrentlyWorking('')
    setCurrentEducation('')
    setCvFile(null)
    clearPhotoSelection()
    setErrors({})
    setSubmitError('')
    setSubmittedApp(null)
    if (cvInputRef.current) cvInputRef.current.value = ''
  }

  if (submittedApp) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-[24px] border border-[#e3ebf4] bg-white p-8 text-center shadow-[0_14px_40px_rgba(7,34,68,0.06)] sm:p-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e8f4ff] text-[#086cd4]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f8f0] px-3 py-1 text-xs font-semibold text-[#15803d]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" />
            Application Received
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#072244] sm:text-3xl">
            Thanks for applying, {submittedApp.name}!
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5c6f84]">
            Your application and CV (<span className="font-medium text-[#072244]">{submittedApp.cv_filename}</span>) have been saved. Our team at{' '}
            <span className="font-semibold text-[#086cd4]">windoole</span> will review it and reach out to{' '}
            <span className="font-medium text-[#072244]">{submittedApp.email}</span>.
          </p>

          <div className="mt-7 rounded-2xl border border-[#e6edf5] bg-[#f8fbff] p-4 text-left text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#64748b]">Phone</p>
                <p className="font-semibold text-[#072244]">{submittedApp.phone}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748b]">Currently Working</p>
                <p className="font-semibold text-[#072244]">
                  {submittedApp.currently_working ? 'Yes' : 'No'}
                </p>
              </div>
              {!submittedApp.currently_working && submittedApp.current_education && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-[#64748b]">Current Education</p>
                  <p className="font-semibold text-[#072244]">
                    {submittedApp.current_education}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center rounded-xl bg-[#086cd4] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#0659b2]"
            >
              Submit Another Application
            </button>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Header Banner */}
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#072244] sm:text-4xl">
          Apply to join <span className="text-[#086cd4]">windoole</span>
        </h1>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#5c6f84] sm:text-base">
          Tell us a bit about yourself, upload your CV, and our hiring team will get back to you quickly.
        </p>
      </div>

      {/* Application Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-[24px] border border-[#e3ebf4] bg-white p-6 shadow-[0_12px_36px_rgba(7,34,68,0.06)] sm:p-9"
      >
        <div className="mb-6 flex items-center gap-3 border-b border-[#eef3f8] pb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#e3ebf4] bg-white">
            <img
              src="/LogoAnimate.gif"
              alt="windoole"
              className="h-8 w-8 object-contain"
            />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#072244]">
              Candidate Application
            </h2>
            <p className="text-xs text-[#5c6f84]">
              Fields marked with <span className="text-[#dc2626]">*</span> are required
            </p>
          </div>
        </div>

        {submitError && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="space-y-5">
          {/* Full Name */}
          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block text-sm font-semibold text-[#072244]"
            >
              Full Name <span className="text-[#dc2626]">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7a8ea3]" />
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (errors.name) setErrors((prev) => ({ ...prev, name: '' }))
                }}
                placeholder="e.g. Sarah Chen"
                className={`w-full rounded-xl border bg-[#f9fbfd] py-3 pr-4 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] transition-all focus:bg-white focus:ring-3 focus:outline-none ${
                  errors.name
                    ? 'border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]/15'
                    : 'border-[#dce6f2] focus:border-[#086cd4] focus:ring-[#086cd4]/15'
                }`}
              />
            </div>
            {errors.name && (
              <p className="mt-1.5 text-xs font-medium text-[#dc2626]">{errors.name}</p>
            )}
          </div>

          {/* Email & Number */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-semibold text-[#072244]"
              >
                Email Address <span className="text-[#dc2626]">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7a8ea3]" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }))
                  }}
                  placeholder="you@example.com"
                  className={`w-full rounded-xl border bg-[#f9fbfd] py-3 pr-4 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] transition-all focus:bg-white focus:ring-3 focus:outline-none ${
                    errors.email
                      ? 'border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]/15'
                      : 'border-[#dce6f2] focus:border-[#086cd4] focus:ring-[#086cd4]/15'
                  }`}
                />
              </div>
              {errors.email && (
                <p className="mt-1.5 text-xs font-medium text-[#dc2626]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="phone"
                className="mb-1.5 block text-sm font-semibold text-[#072244]"
              >
                Phone Number <span className="text-[#dc2626]">*</span>
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7a8ea3]" />
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }))
                  }}
                  placeholder="+1 (555) 234-5678"
                  className={`w-full rounded-xl border bg-[#f9fbfd] py-3 pr-4 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] transition-all focus:bg-white focus:ring-3 focus:outline-none ${
                    errors.phone
                      ? 'border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]/15'
                      : 'border-[#dce6f2] focus:border-[#086cd4] focus:ring-[#086cd4]/15'
                  }`}
                />
              </div>
              {errors.phone && (
                <p className="mt-1.5 text-xs font-medium text-[#dc2626]">
                  {errors.phone}
                </p>
              )}
            </div>
          </div>

          {/* Currently Working (Yes / No) */}
          <div>
            <span className="mb-2 block text-sm font-semibold text-[#072244]">
              Currently Working? <span className="text-[#dc2626]">*</span>
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCurrentlyWorking('yes')
                  setErrors((prev) => ({
                    ...prev,
                    currentlyWorking: '',
                    currentEducation: '',
                  }))
                }}
                className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3.5 text-sm font-semibold transition-all ${
                  currentlyWorking === 'yes'
                    ? 'border-[#086cd4] bg-[#eef6ff] text-[#086cd4] ring-3 ring-[#086cd4]/15'
                    : 'border-[#dce6f2] bg-[#f9fbfd] text-[#334155] hover:border-[#b7cce4] hover:bg-white'
                }`}
              >
                <Briefcase className="h-4 w-4" />
                <span>Yes</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCurrentlyWorking('no')
                  setErrors((prev) => ({ ...prev, currentlyWorking: '' }))
                }}
                className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3.5 text-sm font-semibold transition-all ${
                  currentlyWorking === 'no'
                    ? 'border-[#086cd4] bg-[#eef6ff] text-[#086cd4] ring-3 ring-[#086cd4]/15'
                    : 'border-[#dce6f2] bg-[#f9fbfd] text-[#334155] hover:border-[#b7cce4] hover:bg-white'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>No</span>
              </button>
            </div>
            {errors.currentlyWorking && (
              <p className="mt-1.5 text-xs font-medium text-[#dc2626]">
                {errors.currentlyWorking}
              </p>
            )}
          </div>

          {/* Conditional Current Education when No is selected */}
          {currentlyWorking === 'no' && (
            <div className="rounded-2xl border border-[#cfe2f8] bg-[#f4f9ff] p-4 transition-all">
              <label
                htmlFor="currentEducation"
                className="mb-1.5 block text-sm font-semibold text-[#072244]"
              >
                Current Education <span className="text-[#dc2626]">*</span>
              </label>
              <div className="relative">
                <GraduationCap className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#086cd4]" />
                <input
                  id="currentEducation"
                  type="text"
                  value={currentEducation}
                  onChange={(e) => {
                    setCurrentEducation(e.target.value)
                    if (errors.currentEducation) {
                      setErrors((prev) => ({ ...prev, currentEducation: '' }))
                    }
                  }}
                  placeholder="e.g. B.S. Computer Science (Final Year) — State University"
                  className={`w-full rounded-xl border bg-white py-3 pr-4 pl-10 text-sm text-[#072244] placeholder-[#94a3b8] transition-all focus:ring-3 focus:outline-none ${
                    errors.currentEducation
                      ? 'border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]/15'
                      : 'border-[#bfd7f2] focus:border-[#086cd4] focus:ring-[#086cd4]/15'
                  }`}
                />
              </div>
              {errors.currentEducation && (
                <p className="mt-1.5 text-xs font-medium text-[#dc2626]">
                  {errors.currentEducation}
                </p>
              )}
            </div>
          )}

          {/* CV Upload */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#072244]">
              Upload CV / Resume <span className="text-[#dc2626]">*</span>
            </label>
            <input
              ref={cvInputRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => handleCvSelect(e.target.files?.[0])}
            />

            {cvFile ? (
              <div className="flex items-center justify-between rounded-2xl border border-[#bfd7f2] bg-[#f4f9ff] px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#086cd4] text-white">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#072244]">
                      {cvFile.name}
                    </p>
                    <p className="text-xs text-[#5c6f84]">{formatBytes(cvFile.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCvFile(null)
                    if (cvInputRef.current) cvInputRef.current.value = ''
                  }}
                  className="ml-3 rounded-lg p-1.5 text-[#5c6f84] transition-colors hover:bg-white hover:text-[#dc2626]"
                  aria-label="Remove CV"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => cvInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    cvInputRef.current?.click()
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDraggingCv(true)
                }}
                onDragLeave={() => setIsDraggingCv(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDraggingCv(false)
                  handleCvSelect(e.dataTransfer.files?.[0])
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-7 text-center transition-all ${
                  isDraggingCv
                    ? 'border-[#086cd4] bg-[#eef6ff]'
                    : errors.cv
                      ? 'border-[#ef4444] bg-[#fef2f2]'
                      : 'border-[#cfe0f0] bg-[#f9fbfd] hover:border-[#086cd4] hover:bg-[#f4f9ff]'
                }`}
              >
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-[#eef6ff] text-[#086cd4]">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-[#072244]">
                  Click to upload or drag &amp; drop your CV
                </p>
                <p className="mt-1 text-xs text-[#64748b]">
                  PDF, DOC, or DOCX (max 4 MB)
                </p>
              </div>
            )}
            {errors.cv && (
              <p className="mt-1.5 text-xs font-medium text-[#dc2626]">{errors.cv}</p>
            )}
          </div>

          {/* Optional Photo Upload */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-semibold text-[#072244]">
                Photo <span className="font-normal text-[#64748b]">(Optional)</span>
              </label>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
            />

            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#e3ebf4] bg-[#f9fbfd] p-4">
              {photoPreviewUrl ? (
                <img
                  src={photoPreviewUrl}
                  alt="Applicant preview"
                  className="h-14 w-14 rounded-full border-2 border-[#086cd4] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#dce6f2] bg-white text-[#7a8ea3]">
                  <Camera className="h-6 w-6" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#072244]">
                  {photoFile ? photoFile.name : 'Add a profile photo'}
                </p>
                <p className="text-xs text-[#64748b]">
                  {photoFile
                    ? formatBytes(photoFile.size)
                    : 'Optional headshot (JPG, PNG, or WEBP)'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="rounded-xl border border-[#dce6f2] bg-white px-3.5 py-2 text-xs font-semibold text-[#072244] transition-colors hover:border-[#086cd4] hover:text-[#086cd4]"
                >
                  {photoFile ? 'Change' : 'Choose Photo'}
                </button>
                {photoFile && (
                  <button
                    type="button"
                    onClick={clearPhotoSelection}
                    className="rounded-xl border border-[#fecaca] bg-white px-3 py-2 text-xs font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2]"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {errors.photo && (
              <p className="mt-1.5 text-xs font-medium text-[#dc2626]">{errors.photo}</p>
            )}
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#086cd4] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(8,108,212,0.28)] transition-all hover:bg-[#0659b2] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Submitting Application...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Submit Application</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </main>
  )
}
