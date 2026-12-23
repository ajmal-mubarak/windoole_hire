import { Link } from 'react-router-dom'

export default function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e6edf5] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <img
            src="/LogoAnimate.gif"
            alt="windoole logo"
            className="h-10 w-10 object-contain"
          />
          <span className="font-display text-xl font-extrabold tracking-tight text-[#072244]">
            windoole
          </span>
        </Link>
      </div>
    </header>
  )
}
