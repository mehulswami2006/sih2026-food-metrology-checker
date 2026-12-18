import { useState } from 'react'
import ListingTable from './ListingTable.jsx'
import UploadForm from './UploadForm.jsx'
import ExportButtons from './ExportButtons.jsx'
import AboutModal from './AboutModal.jsx'

const IconFlask = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15M14.25 3.104c.251.023.501.05.75.082M19.8 15a2.25 2.25 0 01.436 1.35v3.15a2.25 2.25 0 01-2.25 2.25H5.8a2.25 2.25 0 01-2.25-2.25v-3.15a2.25 2.25 0 01.436-1.35L9 9" />
  </svg>
)

const IconArrowUpRight = () => (
  <svg className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 12L12 4M6 4h6v6" />
  </svg>
)

// Circular Multi-Color Compliance Donut Chart (Expanded Radius & Width)
function ComplianceDonutChart({ compliant, nonCompliant, total }) {
  const radius = 34
  const circumference = 2 * Math.PI * radius // ~213.63

  const compRate = total > 0 ? (compliant / total) : 0
  const nonCompRate = total > 0 ? (nonCompliant / total) : 0
  const compPercent = Math.round(compRate * 100)
  const nonCompPercent = Math.round(nonCompRate * 100)

  const compDash = compRate * circumference
  const nonCompDash = nonCompRate * circumference
  const nonCompOffset = -compDash

  return (
    <div className="flex items-center gap-3.5 mt-1">
      {/* Expanded SVG Radial Ring */}
      <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
        <svg className="w-20 h-20 -rotate-90" viewBox="0 0 84 84">
          {/* Background Track */}
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="transparent"
            stroke="#E2EAE3"
            strokeWidth="7"
          />
          {/* Compliant Green Segment */}
          {compRate > 0 && (
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="transparent"
              stroke="#1A6B1A"
              strokeWidth="7"
              strokeDasharray={`${compDash} ${circumference}`}
              strokeDashoffset="0"
              className="transition-all duration-700 ease-out"
            />
          )}
          {/* Non-Compliant Red Segment */}
          {nonCompRate > 0 && (
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="transparent"
              stroke="#CC2229"
              strokeWidth="7"
              strokeDasharray={`${nonCompDash} ${circumference}`}
              strokeDashoffset={nonCompOffset}
              className="transition-all duration-700 ease-out"
            />
          )}
        </svg>

        {/* Center Percentage Display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none pointer-events-none">
          <span className="text-sm sm:text-base font-black text-black font-sans tracking-tight">
            {compPercent}%
          </span>
          <span className="text-[9px] font-bold text-ink-500 uppercase tracking-tighter mt-0.5">
            Pass
          </span>
        </div>
      </div>

      {/* Legend Breakdown */}
      <div className="space-y-1.5 text-xs font-bold">
        <div className="flex items-center gap-2 text-[#1A6B1A]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1A6B1A] shrink-0 shadow-xs" />
          <span>{compPercent}% Pass</span>
        </div>
        <div className="flex items-center gap-2 text-[#CC2229]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#CC2229] shrink-0 shadow-xs" />
          <span>{nonCompPercent}% Fail</span>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard({
  listings,
  stats,
  loading,
  samplesLoading,
  statusFilter,
  onFilterChange,
  onProcessSamples,
  onUploadSuccess,
  onDelete,
  onRefresh,
  showNotification,
}) {
  const [aboutOpen, setAboutOpen] = useState(false)

  return (
    <div className="min-h-screen bg-canvas text-black font-sans">
      
      {/* Header Wrapper with exact green #1A6B1A */}
      <div className="bg-[#1A6B1A] text-white">
        
        {/* Top Notice Bar */}
        <div className="bg-[#145514] text-white text-[11px] py-1.5 px-4 text-center border-b border-[#0f440f] font-medium">
          <span>E-Commerce Legal Metrology compliance rules in India: </span>
          <a
            href="https://consumeraffairs.gov.in/pages/legal-metrology-act"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ember-200 underline cursor-pointer hover:text-white ml-1 font-semibold"
          >
            Packaged Commodities Rules 2011 &bull; Department of Consumer Affairs &rarr;
          </a>
        </div>

        {/* Navigation Bar */}
        <nav className="border-b border-white/15 px-4 sm:px-6 py-3">
          <div className="max-w-screen-xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-bold text-white tracking-tight">Compliance Checker</span>
              <span className="text-xs text-white/80 pl-2.5 border-l border-white/25 font-normal hidden sm:inline">
                Legal Metrology (Packaged Commodities) Audit
              </span>
            </div>
            <div className="flex items-center gap-5 text-xs text-white/90 font-semibold">
              <a
                href="https://consumeraffairs.gov.in/pages/legal-metrology-act"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white cursor-pointer flex items-center gap-1"
                title="Official Legal Metrology Act & Rules"
              >
                <span>Rules</span>
                <svg className="w-3 h-3 text-white/70" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h7v7M13 3L7 9" />
                </svg>
              </a>
              <a
                href="https://consumeraffairs.gov.in/pages/legal-metrology-act"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white cursor-pointer flex items-center gap-1"
                title="Legal Metrology Regulations"
              >
                <span>Regulations</span>
                <svg className="w-3 h-3 text-white/70" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h7v7M13 3L7 9" />
                </svg>
              </a>
              <button
                onClick={() => setAboutOpen(true)}
                className="hover:text-white cursor-pointer transition-colors flex items-center gap-1"
                title="About Axelion Group & Project Workflow"
              >
                <span>About</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="py-10 px-4 sm:px-6 shadow-xs">
          <div className="max-w-3xl mx-auto text-center space-y-3.5">
            {/* Title */}
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Legal Metrology Compliance Checker
            </h1>

            {/* Subtitle */}
            <p className="text-xs sm:text-sm text-white/95 max-w-2xl mx-auto leading-relaxed font-normal">
              Check your packaged product listing against India's Legal Metrology (Packaged Commodities) Rules 2011 — mandatory MRP declarations, tax inclusivity, net weight units, manufacturer details, and unit pricing.
            </p>

            {/* Action Buttons Toolbar */}
            <div className="pt-3 flex items-center justify-center gap-2.5 flex-wrap">
              <button
                id="btn-process-samples"
                onClick={onProcessSamples}
                disabled={samplesLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md font-bold text-xs sm:text-sm bg-white hover:bg-forest-50 text-[#1A6B1A] transition-all duration-150 active:scale-95 shadow-xs disabled:opacity-50"
              >
                {samplesLoading ? (
                  <><div className="spinner !border-[#1A6B1A]/30 !border-t-[#1A6B1A] !w-3.5 !h-3.5" /> Auditing…</>
                ) : (
                  <><IconFlask /><span>Load 15 Sample Products</span></>
                )}
              </button>
              <ExportButtons showNotification={showNotification} onDark={true} />
            </div>
          </div>
        </section>
      </div>

      {/* Main Body Container */}
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-6 space-y-6">

        {/* Clickable Stats Cards Filter Strip (Enlarged & Spacious) */}
        <section aria-labelledby="stats-heading">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-stretch">
            {/* Total / All Listings Card */}
            <button
              onClick={() => onFilterChange('ALL')}
              className={`group rounded-lg p-4 sm:p-5 text-left transition-all duration-150 active:scale-98 shadow-xs cursor-pointer flex flex-col justify-between min-h-[110px] ${
                statusFilter === 'ALL'
                  ? 'bg-white ring-2 ring-[#1A6B1A] border border-[#1A6B1A]'
                  : 'bg-white hover:bg-canvas-100/70 border border-ink-200'
              }`}
              title="Click to view all listings"
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-xs sm:text-[13px] font-bold text-black uppercase tracking-wider block">
                  Total Listings
                </span>
                <div className="flex items-center gap-1.5 text-ink-600 group-hover:text-black">
                  {statusFilter === 'ALL' && (
                    <span className="text-[11px] font-bold bg-[#1A6B1A] text-white px-2 py-0.5 rounded">Active</span>
                  )}
                  <IconArrowUpRight />
                </div>
              </div>
              <span className="text-3xl sm:text-4xl font-black text-black font-sans tracking-tight mt-2">
                {stats.total}
              </span>
            </button>

            {/* Compliant Card */}
            <button
              onClick={() => onFilterChange('COMPLIANT')}
              className={`group rounded-lg p-4 sm:p-5 text-left transition-all duration-150 active:scale-98 shadow-xs cursor-pointer flex flex-col justify-between min-h-[110px] ${
                statusFilter === 'COMPLIANT'
                  ? 'bg-[#F4F9F4] ring-2 ring-[#1A6B1A] border border-[#1A6B1A]'
                  : 'bg-white hover:bg-[#F4F9F4]/60 border border-[#B4DAB9]'
              }`}
              title="Click to view compliant listings"
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-xs sm:text-[13px] font-bold text-[#1A6B1A] uppercase tracking-wider block">
                  Compliant
                </span>
                <div className="flex items-center gap-1.5 text-[#1A6B1A]">
                  {statusFilter === 'COMPLIANT' && (
                    <span className="text-[11px] font-bold bg-[#1A6B1A] text-white px-2 py-0.5 rounded">Active</span>
                  )}
                  <IconArrowUpRight />
                </div>
              </div>
              <span className="text-3xl sm:text-4xl font-black text-[#1A6B1A] font-sans tracking-tight mt-2">
                {stats.compliant}
              </span>
            </button>

            {/* Non-Compliant Card */}
            <button
              onClick={() => onFilterChange('NON_COMPLIANT')}
              className={`group rounded-lg p-4 sm:p-5 text-left transition-all duration-150 active:scale-98 shadow-xs cursor-pointer flex flex-col justify-between min-h-[110px] ${
                statusFilter === 'NON_COMPLIANT'
                  ? 'bg-[#FFF5F5] ring-2 ring-[#CC2229] border border-[#CC2229]'
                  : 'bg-white hover:bg-[#FFF5F5]/60 border border-[#FCA5A5]'
              }`}
              title="Click to view non-compliant listings"
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-xs sm:text-[13px] font-bold text-[#CC2229] uppercase tracking-wider block">
                  Non-Compliant
                </span>
                <div className="flex items-center gap-1.5 text-[#CC2229]">
                  {statusFilter === 'NON_COMPLIANT' && (
                    <span className="text-[11px] font-bold bg-[#CC2229] text-white px-2 py-0.5 rounded">Active</span>
                  )}
                  <IconArrowUpRight />
                </div>
              </div>
              <span className="text-3xl sm:text-4xl font-black text-[#CC2229] font-sans tracking-tight mt-2">
                {stats.non_compliant}
              </span>
            </button>

            {/* Compliance Rate Card with Enlarged Circular Donut Chart */}
            <div className="bg-white rounded-lg p-4 sm:p-5 border border-ink-200 shadow-xs flex flex-col justify-between min-h-[110px]">
              <span className="text-xs sm:text-[13px] font-bold text-black uppercase tracking-wider block">
                Compliance Breakdown
              </span>
              <ComplianceDonutChart
                compliant={stats.compliant}
                nonCompliant={stats.non_compliant}
                total={stats.total}
              />
            </div>
          </div>
        </section>

        {/* Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-6 items-start">
          
          {/* Section 1: Upload / Audit Form */}
          <aside className="space-y-2">
            <div className="flex items-center gap-2 pb-2 border-b border-ink-200">
              <span className="section-badge">1</span>
              <h2 className="section-title text-black">Product Details &amp; Label</h2>
            </div>
            <UploadForm onSuccess={onUploadSuccess} showNotification={showNotification} />
          </aside>

          {/* Section 2: Audit Records & Findings Table */}
          <main className="space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-ink-200">
              <div className="flex items-center gap-2">
                <span className="section-badge">2</span>
                <h2 className="section-title text-black">Label Compliance Checklist &amp; Audit Records</h2>
              </div>
              {statusFilter !== 'ALL' && (
                <button
                  onClick={() => onFilterChange('ALL')}
                  className="text-xs font-bold text-ink-600 hover:text-black underline cursor-pointer"
                >
                  Clear Filter (Show All)
                </button>
              )}
            </div>

            <ListingTable
              listings={listings}
              loading={loading}
              onDelete={onDelete}
              onRefresh={onRefresh}
            />
          </main>
        </div>
      </div>

      {/* About Modal Component */}
      <AboutModal isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  )
}
