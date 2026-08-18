"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import Container from "@/components/ui/Container";
import Logo from "@/components/Logo";

const courseDropdownItems = [
  { href: "/programmes/certificate-courses", label: "Certificate Courses" },
  { href: "/programmes/executive-education", label: "Executive Education" },
  {
    href: "/programmes/corporate-government-training",
    label: "Corporate & Government Training",
  },
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileCoursesOpen, setMobileCoursesOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-hairline bg-white/95 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-6 lg:h-20">
        <Link href="/" className="flex items-center gap-2">
          <Logo showTagline={true} />
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          <nav className="flex items-center gap-6">
            <Link
              href="/about"
              className="text-sm font-medium text-charcoal hover:text-navy"
            >
              About AIBT
            </Link>

            {/* Courses Dropdown */}
            <div
              ref={dropdownRef}
              className="relative group"
              onMouseEnter={() => setDropdownOpen(true)}
              onMouseLeave={() => setDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="flex items-center gap-1.5 py-2 text-sm font-medium text-charcoal hover:text-navy focus:outline-none"
                aria-expanded={dropdownOpen}
              >
                <span>Courses</span>
                <svg
                  className={`h-4 w-4 transition-transform duration-200 ${
                    dropdownOpen ? "rotate-180 text-navy" : "text-charcoal/60 group-hover:text-navy group-hover:rotate-180"
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              <div
                className={`absolute left-0 top-full z-50 pt-1.5 ${
                  dropdownOpen
                    ? "block"
                    : "hidden group-hover:block group-focus-within:block"
                }`}
              >
                <div className="w-64 rounded-md border border-hairline bg-white py-2 shadow-lg ring-1 ring-black/5">
                  {courseDropdownItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDropdownOpen(false)}
                      className="block px-4 py-2.5 text-sm font-medium text-charcoal hover:bg-offwhite hover:text-navy"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href="/programmes/mita-academy"
              className="text-sm font-medium text-charcoal hover:text-navy"
            >
              MITA Academy
            </Link>

            <Link
              href="/insights"
              className="text-sm font-medium text-charcoal hover:text-navy"
            >
              Insights
            </Link>
          </nav>

          <Link
            href="/lms"
            className="rounded-full border border-navy px-5 py-2.5 text-sm font-medium text-navy hover:bg-offwhite"
          >
            LMS Portal
          </Link>
        </div>

        <button
          type="button"
          className="rounded-full border border-navy px-4 py-2 text-sm font-medium text-navy lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label="Toggle menu"
        >
          {open ? "Close" : "Menu"}
        </button>
      </Container>

      {open && (
        <div id="mobile-menu" className="border-t border-hairline bg-white lg:hidden">
          <Container className="flex flex-col gap-2 py-4">
            <Link
              href="/about"
              className="rounded-2xl px-4 py-2.5 text-base font-medium text-charcoal hover:text-navy"
              onClick={() => setOpen(false)}
            >
              About AIBT
            </Link>

            <div>
              <button
                type="button"
                onClick={() => setMobileCoursesOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-base font-medium text-charcoal hover:text-navy"
              >
                <span>Courses</span>
                <svg
                  className={`h-4 w-4 transition-transform ${
                    mobileCoursesOpen ? "rotate-180 text-navy" : ""
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {mobileCoursesOpen && (
                <div className="ml-4 flex flex-col border-l border-hairline pl-4 my-1 space-y-1">
                  {courseDropdownItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="py-2 text-sm font-medium text-charcoal/80 hover:text-navy"
                      onClick={() => {
                        setOpen(false);
                        setMobileCoursesOpen(false);
                      }}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/programmes/mita-academy"
              className="rounded-2xl px-4 py-2.5 text-base font-medium text-charcoal hover:text-navy"
              onClick={() => setOpen(false)}
            >
              MITA Academy
            </Link>

            <Link
              href="/insights"
              className="rounded-2xl px-4 py-2.5 text-base font-medium text-charcoal hover:text-navy"
              onClick={() => setOpen(false)}
            >
              Insights
            </Link>

            <Link
              href="/lms"
              className="mt-2 rounded-2xl border border-navy px-4 py-2.5 text-center text-base font-medium text-navy hover:bg-offwhite"
              onClick={() => setOpen(false)}
            >
              LMS Portal
            </Link>
          </Container>
        </div>
      )}
    </header>
  );
}

