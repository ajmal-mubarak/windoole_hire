import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import AdminPortal from './pages/AdminPortal'
import HiringPage from './pages/HiringPage'

const CURRENT_YEAR = new Date().getFullYear()

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<HiringPage />} />
            <Route path="/aplfrmadmn" element={<AdminPortal />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <footer className="border-t border-[#e6edf5] bg-white/80 py-5 text-center text-xs text-[#64748b]">
          © {CURRENT_YEAR} <span className="font-semibold text-[#072244]">windoole</span>. All rights reserved.
        </footer>
      </div>
    </BrowserRouter>
  )
}
