// app/academics/college/page.tsx
'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Container } from '@/components/layout/container'
import Image from 'next/image'
import Link from 'next/link'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  GraduationCap, BookOpen, Atom, Trophy, Code2, Globe, ShieldCheck,
  CheckCircle2, ArrowRight, ChevronRight, ChevronLeft, Clock, X, ZoomIn, Play,
  LayoutGrid, List, Sparkles, Phone, Mail, MapPin, Sun, CloudSun, Sunset,
  Moon, ChevronDown, Laptop, Dumbbell, Award, Building2,
  Compass, Microscope, Briefcase, Scale, Calculator, Cpu, Target,
} from 'lucide-react'

/* ───────────────────────── DATA ───────────────────────── */

interface GalleryImage {
  src: string
  alt: string
  category: 'Science & Labs' | 'Tech & Robotics' | 'Leadership & Arts' | 'Athletics & Campus'
}

const galleryImages: GalleryImage[] = [
  { src: '/images/hero-college.jpeg', alt: 'Advanced chemistry laboratory titration and analytical experiment', category: 'Science & Labs' },
  { src: '/images/hero-primary.jpg', alt: 'Senior secondary software engineering and AI algorithms lecture', category: 'Tech & Robotics' },
  { src: '/images/hero-nursery.jpg', alt: 'Inter-house athletic track championships and relay finals', category: 'Athletics & Campus' },
  { src: '/images/hero-creche.jpeg', alt: 'Senior physics electronics and circuit prototyping bench', category: 'Science & Labs' },
  { src: '/images/hero-college.jpeg', alt: 'Model United Nations collegiate debate and diplomatic assembly', category: 'Leadership & Arts' },
  { src: '/images/hero-primary.jpg', alt: 'Collegiate media studio and digital cinematography masterclass', category: 'Leadership & Arts' },
  { src: '/images/hero-nursery.jpg', alt: 'Biology microbiology microscope cell morphology analysis', category: 'Science & Labs' },
  { src: '/images/hero-creche.jpeg', alt: 'Commercial department simulated financial trading floor session', category: 'Leadership & Arts' },
  { src: '/images/hero-college.jpeg', alt: 'Robotics team preparing autonomous rovers for national contest', category: 'Tech & Robotics' },
  { src: '/images/hero-primary.jpg', alt: 'Quiet research and SAT prep study pods in the university e-library', category: 'Athletics & Campus' },
  { src: '/images/hero-nursery.jpg', alt: 'Basketball championship finals at the indoor sports complex', category: 'Athletics & Campus' },
  { src: '/images/hero-creche.jpeg', alt: 'Valedictory graduation ceremony and academic prize awards', category: 'Leadership & Arts' },
]

const categories = ['All', 'Science & Labs', 'Tech & Robotics', 'Leadership & Arts', 'Athletics & Campus'] as const

const academicTracks = [
  {
    icon: Atom,
    title: 'Pure & Applied Sciences',
    badge: 'STEM & Medical Track',
    description: 'Advanced Physics, Chemistry, Biology, Further Mathematics, Technical Drawing, and Computer Science preparing future engineers, surgeons, and data scientists.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Calculator,
    title: 'Commercial & Financial Studies',
    badge: 'Business & FinTech',
    description: 'Financial Accounting, Economics, Commerce, Business Management, and Entrepreneurship featuring hands-on financial literacy and investment simulation.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Scale,
    title: 'Arts, Law & Humanities',
    badge: 'Diplomacy & Media',
    description: 'Literature in English, Government, History, Civic Education, Visual Arts, and French developing future jurists, diplomats, authors, and media executives.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
]

const features = [
  {
    icon: Award,
    title: 'Dual Qualification Excellence',
    description: 'Comprehensive preparation for both national (WASSCE, NECO, UTME/JAMB) and international credentials (Cambridge IGCSE, SAT, IELTS) with a proven 100% distinction record.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Cpu,
    title: 'AI, Coding & Innovation Hub',
    description: 'Embedded curriculum in Python programming, web development, data science, and IoT robotics preparing students for international tech olympiads and university majors.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Briefcase,
    title: 'Financial Literacy & Enterprise',
    description: 'Real-world business planning, financial literacy workshops, and annual young entrepreneurs exhibitions that build practical wealth-creation mastery.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Globe,
    title: 'University & Career Placement',
    description: 'Dedicated college admissions counselors offering bespoke guidance for Ivy League, Russell Group, top Canadian, and prestigious Nigerian university admissions and scholarships.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Trophy,
    title: 'Elite Athletics & Leadership',
    description: 'Competitive sports training in football, basketball, track & field, and swimming, alongside student government, prefectorial councils, and Duke of Edinburgh awards.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: ShieldCheck,
    title: 'Pastoral Care & Mentorship',
    description: 'A disciplined, values-anchored environment with house masters, life-skills coaches, character formation seminars, and emotional resilience mentoring.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
]

const dailySchedule = [
  { time: '7:30 – 8:00', activity: 'Morning Assembly & Executive Leadership Devotion', icon: Sun, description: 'National anthem, inspirational keynote, moral reflection, and collegiate administrative announcements.' },
  { time: '8:00 – 9:20', activity: 'Advanced STEM & Mathematical Logic Block', icon: Atom, description: 'Advanced Pure Mathematics, Physics, Further Mathematics, and Analytical Reasoning clinics.' },
  { time: '9:20 – 10:40', activity: 'Languages, Literature & Humanities Colloquium', icon: BookOpen, description: 'English Diction, Rhetoric, World Literature, French Immersion, and Critical Essay Drafting.' },
  { time: '10:40 – 11:15', activity: 'Collegiate Brunch & Academic Networking', icon: Sparkles, description: 'Nutritious cafeteria dining, student club committee meetings, and faculty office hours.' },
  { time: '11:15 – 12:35', activity: 'Specialized Track Laboratories & Commercial Practicals', icon: Microscope, description: 'Chemistry/Biology wet labs, accounting ledgers, and technical design drawing studios.' },
  { time: '12:35 – 13:45', activity: 'Computer Science, AI & Computational Coding', icon: Laptop, description: 'Algorithm design, web engineering, microcontroller programming, and digital simulations.' },
  { time: '13:45 – 14:25', activity: 'Warm Lunch & Senior Common Room Recess', icon: CloudSun, description: 'Wholesome hot lunch, chess strategy matches, and peer collaborative revision.' },
  { time: '14:25 – 15:30', activity: 'Civic Governance, Economics & Global Affairs', icon: Sunset, description: 'Macroeconomics, Nigerian history, Model UN diplomacy debates, and ethics seminars.' },
  { time: '15:30 – 16:45', activity: 'WAEC/SAT Clinics, Varsity Sports & Co-Curriculars', icon: Moon, description: 'Exam mastery tutorials, basketball/football team training, robotics guild, and orchestra.' },
]

/* Facilities / Specialized Collegiate Infrastructure (Replacing Testimonials) */
const facilities = [
  {
    icon: Microscope,
    title: 'Triple Advanced Science Laboratories',
    tag: 'Physics, Chemistry & Biology',
    description: 'Custom-built wet labs with individual gas lines, digital spectrophotometers, fume extractors, and micro-pipetting equipment meeting Cambridge International and WAEC standards.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Laptop,
    title: 'AI & Cloud Computing Center',
    tag: 'High-Performance Workstations',
    description: 'High-speed fiber-backed computer lab outfitted with dual-monitor developer stations, local server clusters, and hardware prototyping toolkits.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Building2,
    title: 'University E-Library & Research Atrium',
    tag: '18,000+ Titles & EBSCO Access',
    description: 'A serene academic sanctuary featuring JSTOR/EBSCOhost digital journal databases, quiet research carrels, and dedicated international exam study suites.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Dumbbell,
    title: 'Collegiate Sports Complex & Gymnasium',
    tag: 'Multi-Sport Arena',
    description: 'Full-size basketball arena with electronic scoreboards, standard grass football pitch, 6-lane athletic sprint track, and indoor fitness conditioning center.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Briefcase,
    title: 'Enterprise Studio & Financial Trading Hub',
    tag: 'Real-Time Market Analytics',
    description: 'Dedicated entrepreneurial workspace where commercial and economics students simulate stock trading, pitch business ventures, and analyze financial statements.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Target,
    title: 'Model UN & Parliamentary Debate Hall',
    tag: 'Acoustically Treated Auditorium',
    description: 'Tiered parliamentary seating equipped with digital podium microphones, multi-lingual audio translation capability, and high-definition stage presentation screens.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
]

const faqs = [
  { q: 'What examinations and credentials does Vincollins College prepare students for?', a: 'Our students are thoroughly prepared for both domestic and international examinations including the West African Senior School Certificate Examination (WASSCE), NECO Senior School Certificate, Unified Tertiary Matriculation Examination (UTME/JAMB), Cambridge IGCSE, SAT, and IELTS. Our comprehensive prep ensures students are competitive globally.' },
  { q: 'How does subject specialization work in Senior Secondary (SSS 1–3)?', a: 'At the end of JSS 3, students undergo psychometric career aptitude assessments and comprehensive academic counseling. In SSS 1, students transition into their chosen track: Science & Technology, Commercial & Social Sciences, or Arts & Humanities, whilst retaining core subjects like Mathematics, English, and Civic Education.' },
  { q: 'What is the track record of Vincollins College graduates in university placements?', a: '100% of our graduates secure admission into top-tier universities across Nigeria, the United Kingdom, Canada, the United States, and Europe. Over 75% of our graduating class routinely earn merit-based academic scholarships.' },
  { q: 'What boarding or transportation options are available?', a: 'Vincollins College operates secure, air-conditioned bus routes covering major residential corridors across Lagos. We also offer comfortable, fully supervised modern hostel accommodations with 24/7 power, medical coverage, and evening prep tutors.' },
  { q: 'What leadership and co-curricular programs exist for senior students?', a: 'Senior students participate in the Prefectorial Board, Model United Nations, Junior Chamber International (JCI), National Robotics League, Red Cross Society, Press & Media Club, Inter-School Debate Championships, and Varsity Athletics Teams.' },
]

/* ───────────────────── LIGHTBOX ───────────────────────── */

function Lightbox({
  images, currentIndex, onClose, onPrev, onNext,
}: {
  images: GalleryImage[]
  currentIndex: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
}) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onPrev()
      if (e.key === 'ArrowRight') onNext()
    }
    document.addEventListener('keydown', handleKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = ''
    }
  }, [onClose, onPrev, onNext])

  const img = images[currentIndex]

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Image lightbox"
    >
      <button
        onClick={onClose}
        className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20 cursor-pointer"
        aria-label="Close lightbox"
      >
        <X className="h-6 w-6" />
      </button>

      <div className="absolute left-4 top-4 z-10 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
        {currentIndex + 1} / {images.length}
      </div>

      <button
        onClick={(e) => { e.stopPropagation(); onPrev() }}
        className="absolute left-4 z-10 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20 cursor-pointer"
        aria-label="Previous image"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>

      <div className="relative mx-16 h-[80vh] w-[85vw] max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <Image src={img.src} alt={img.alt} fill className="rounded-xl object-contain" sizes="85vw" priority />
        <p className="absolute -bottom-10 left-0 w-full text-center text-sm text-white/70">
          {img.alt} &middot; <span className="font-semibold text-secondary">{img.category}</span>
        </p>
      </div>

      <button
        onClick={(e) => { e.stopPropagation(); onNext() }}
        className="absolute right-4 z-10 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20 cursor-pointer"
        aria-label="Next image"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  )
}

/* ───────────────────── FAQ ITEM ───────────────────────── */

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer group"
        aria-expanded={open}
      >
        <span className="text-base font-semibold text-foreground transition-colors group-hover:text-primary">
          {q}
        </span>
        <ChevronDown className={`h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`overflow-hidden transition-all duration-300 ${open ? 'max-h-72 pb-5' : 'max-h-0'}`}>
        <p className="text-sm leading-7 text-muted-foreground">{a}</p>
      </div>
    </div>
  )
}

/* ───────────────────── MAIN PAGE ──────────────────────── */

export default function CollegePage() {
  const [activeCategory, setActiveCategory] = useState<(typeof categories)[number]>('All')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({})

  const filteredImages = useMemo(
    () =>
      activeCategory === 'All'
        ? galleryImages
        : galleryImages.filter((img) => img.category === activeCategory),
    [activeCategory],
  )

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: galleryImages.length }
    galleryImages.forEach((img) => {
      counts[img.category] = (counts[img.category] ?? 0) + 1
    })
    return counts
  }, [])

  const openLightbox = (index: number) => setLightboxIndex(index)
  const closeLightbox = useCallback(() => setLightboxIndex(null), [])
  const prevImage = useCallback(
    () => setLightboxIndex((i) => (i !== null ? (i - 1 + filteredImages.length) % filteredImages.length : null)),
    [filteredImages.length],
  )
  const nextImage = useCallback(
    () => setLightboxIndex((i) => (i !== null ? (i + 1) % filteredImages.length : null)),
    [filteredImages.length],
  )

  const handleImageError = (src: string) => {
    setImageErrors((prev) => ({ ...prev, [src]: true }))
  }
  const getSrc = (src: string) => (imageErrors[src] ? '/images/placeholder-school.jpg' : src)

  const galleryRef = useRef<HTMLDivElement>(null)
  const scrollToGallery = () => galleryRef.current?.scrollIntoView({ behavior: 'smooth' })

  return (
    <main className="min-h-screen bg-background">
      {/* ═══════════════ HERO ═══════════════ */}
      <section className="relative flex min-h-[92vh] items-center overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src={getSrc('/images/hero-college.jpeg')}
            alt="Vincollins College students in academic inquiry"
            fill
            className="object-cover"
            priority
            onError={() => handleImageError('/images/hero-college.jpeg')}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
        </div>

        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/30 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-secondary/25 blur-3xl pointer-events-none" />

        <Container className="relative z-10 mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            {/* Back to Home Button */}
            <Link
              href="/"
              className="no-underline mb-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to Home
            </Link>

            <div>
              <Badge className="mb-6 border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/15">
                <GraduationCap className="mr-1.5 h-3.5 w-3.5 fill-accent text-accent" />
                Ages 11–17 Years &middot; JSS 1–SSS 3 &middot; WAEC, NECO &amp; Cambridge IGCSE
              </Badge>
            </div>

            {/* bg-none cancels global h1 gradient override */}
            <h1 className="bg-none mb-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-7xl">
              Shaping Global Scholars,
              <span className="block bg-gradient-to-r from-white via-accent to-secondary bg-clip-text text-transparent">
                Leading Tomorrow
              </span>
            </h1>

            <p className="mb-8 max-w-xl text-lg leading-8 text-white/80 sm:text-xl">
              A premier secondary education combining world-class academic rigor, advanced STEM
              laboratories, financial intelligence, and ethical leadership to prepare scholars for top global universities.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="#enrol" className="no-underline">
                <Button className="group cursor-pointer rounded-xl bg-primary px-8 py-6 text-base font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30">
                  Enrol for College
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={scrollToGallery}
                className="cursor-pointer rounded-xl border-white/30 bg-white/10 px-8 py-6 text-base font-bold text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
              >
                <Play className="mr-2 h-4 w-4" />
                Explore College Campus
              </Button>
            </div>

            <div className="mt-12 flex flex-wrap gap-8 border-t border-white/10 pt-8">
              {[
                { value: '100%', label: 'WASSCE & IGCSE Pass' },
                { value: '100%', label: 'University Placement' },
                { value: '3 Major', label: 'Senior Specialization Tracks' },
                { value: '1:12', label: 'Faculty-Student Ratio' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-2xl font-extrabold text-white sm:text-3xl">{stat.value}</p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wider text-white/60">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ INTRO / COLLEGE PHILOSOPHY ═══════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-muted/70 to-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div>
              <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                Pre-University Rigor
              </Badge>
              <h2 className="mb-6 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Empowering Scholars for <span className="text-primary">Global Impact</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Vincollins College represents the pinnacle of secondary academic preparation. We challenge
                adolescent minds to move beyond memorization into conceptual innovation, empirical research,
                ethical debate, and real-world leadership.
              </p>
              <p className="mb-8 text-base leading-8 text-muted-foreground">
                Whether mastering organic chemistry synthesis, analyzing macroeconomic fiscal policy, or coding
                full-stack cloud applications, our scholars develop the resilience, eloquence, and intellectual depth
                needed to thrive at premier universities worldwide.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {['Dual National & Cambridge Track', 'Dedicated University Prep Center', 'Financial & Entrepreneurial Lab', '100% University Acceptance'].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-primary" />
                    <span className="text-sm font-medium text-foreground/80">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative grid grid-cols-2 gap-4">
              <div className="relative h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-college.jpeg')}
                  alt="Senior science laboratory experiment"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-college.jpeg')}
                />
              </div>
              <div className="relative mt-8 h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-primary.jpg')}
                  alt="Collegiate tech and coding hub"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-primary.jpg')}
                />
              </div>
              <div className="absolute -bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-2xl border bg-card px-6 py-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <GraduationCap className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">WAEC &amp; IGCSE</p>
                    <p className="text-xs text-muted-foreground">Distinction Certified</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ SENIOR ACADEMIC TRACKS ═══════════════ */}
      <section className="relative overflow-hidden bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
              Senior Secondary Specialization (SSS 1–3)
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Specialized Pathways to <span className="text-secondary">Higher Education</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Tailored academic concentrations designed to align with each scholar&apos;s vocational aspirations and undergraduate degree goals.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {academicTracks.map((track) => {
              const Icon = track.icon
              return (
                <Card
                  key={track.title}
                  className={`group relative overflow-hidden rounded-2xl border ${track.border} bg-card p-0 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg`}
                >
                  <div className="p-6 sm:p-8">
                    <div className="mb-4 flex items-center justify-between">
                      <div className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl ${track.bg} transition-transform duration-300 group-hover:scale-110`}>
                        <Icon className={`h-7 w-7 ${track.color}`} />
                      </div>
                      <Badge variant="outline" className={`border ${track.border} text-xs font-semibold ${track.color}`}>
                        {track.badge}
                      </Badge>
                    </div>
                    <h3 className="mb-3 text-xl font-bold text-foreground">{track.title}</h3>
                    <p className="text-sm leading-7 text-muted-foreground">{track.description}</p>
                  </div>
                </Card>
              )
            })}
          </div>
        </Container>
      </section>

      {/* ═══════════════ GALLERY (GRID / TABLE TOGGLE) ═══════════════ */}
      <section ref={galleryRef} className="relative scroll-mt-24 bg-muted/40 py-20 lg:py-28">
        <div className="absolute inset-0 hero-grid-pattern opacity-[0.04] dark:opacity-[0.08]" />
        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center lg:mb-16">
            <Badge className="mb-4 border border-primary/10 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              <ZoomIn className="mr-1.5 h-3.5 w-3.5" />
              Life at Vincollins College
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Moments of <span className="text-primary">Scholarship &amp; Leadership</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Explore dynamic classroom debates, cutting-edge science investigations, varsity sports tournaments, and collegiate campus life.
            </p>
          </div>

          {/* Toolbar: Category Filters + View Toggle */}
          <div className="mb-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setActiveCategory(cat)
                    setLightboxIndex(null)
                  }}
                  className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition-all duration-300 ${
                    activeCategory === cat
                      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/25'
                      : 'bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground border'
                  }`}
                >
                  {cat}
                  <span className="ml-1.5 rounded-full bg-black/10 px-1.5 text-[10px] font-bold dark:bg-white/10">
                    {categoryCounts[cat] ?? 0}
                  </span>
                </button>
              ))}
            </div>

            {/* Grid / Table Toggle */}
            <div className="flex items-center gap-1 rounded-full border bg-card p-1 shadow-soft" role="group" aria-label="Gallery view mode">
              {([
                { mode: 'grid' as const, icon: LayoutGrid, label: 'Grid view' },
                { mode: 'table' as const, icon: List, label: 'Table view' },
              ]).map(({ mode, icon: Icon, label }) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  aria-label={label}
                  aria-pressed={viewMode === mode}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 ${
                    viewMode === mode
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{mode === 'grid' ? 'Grid' : 'Table'}</span>
                </button>
              ))}
            </div>
          </div>

          {/* GRID VIEW */}
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {filteredImages.map((img, i) => (
                <button
                  key={`${img.src}-${img.alt}-${i}`}
                  onClick={() => openLightbox(i)}
                  className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-xl bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label={`View photo: ${img.alt}`}
                >
                  <Image
                    src={getSrc(img.src)}
                    alt={img.alt}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={() => handleImageError(img.src)}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="rounded-full bg-white/20 p-2.5 backdrop-blur-sm">
                      <ZoomIn className="h-5 w-5 text-white" />
                    </span>
                  </div>
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-background/85 px-2.5 py-0.5 text-[10px] font-semibold text-foreground opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100">
                    {img.category}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            /* TABLE VIEW */
            <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Preview</th>
                    <th className="px-4 py-3 font-semibold">Caption</th>
                    <th className="hidden px-4 py-3 font-semibold sm:table-cell">Category</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredImages.map((img, i) => (
                    <tr key={`${img.src}-${img.alt}-${i}`} className="transition-colors hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="relative h-14 w-20 overflow-hidden rounded-lg">
                          <Image
                            src={getSrc(img.src)}
                            alt={img.alt}
                            fill
                            sizes="80px"
                            className="object-cover"
                            onError={() => handleImageError(img.src)}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{img.alt}</td>
                      <td className="hidden px-4 py-3 sm:table-cell">
                        <Badge variant="outline" className="border-primary/30 text-primary">
                          {img.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openLightbox(i)}
                          className="cursor-pointer text-primary hover:text-primary"
                        >
                          View
                          <ChevronRight className="ml-1 h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Container>
      </section>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && (
        <Lightbox
          images={filteredImages}
          currentIndex={lightboxIndex}
          onClose={closeLightbox}
          onPrev={prevImage}
          onNext={nextImage}
        />
      )}

      {/* ═══════════════ CORE COLLEGIATE PILLARS ═══════════════ */}
      <section className="relative overflow-hidden bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Collegiate Advantage
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Engineered for <span className="text-primary">Global Leadership</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Our comprehensive senior school experience equips scholars with academic mastery, technological fluency, and entrepreneurial leadership.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon
              return (
                <Card
                  key={f.title}
                  className={`group overflow-hidden rounded-2xl border ${f.border} bg-card p-0 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg`}
                >
                  <CardContent className="p-6 sm:p-8">
                    <div className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${f.bg} transition-transform duration-300 group-hover:scale-110`}>
                      <Icon className={`h-7 w-7 ${f.color}`} />
                    </div>
                    <h3 className="mb-3 text-lg font-bold text-foreground">{f.title}</h3>
                    <p className="text-sm leading-7 text-muted-foreground">{f.description}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </Container>
      </section>

      {/* ═══════════════ DAILY SCHEDULE ═══════════════ */}
      <section className="relative bg-muted/30 py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="lg:sticky lg:top-24">
              <Badge className="mb-4 border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                <Clock className="mr-1.5 h-3.5 w-3.5" />
                Collegiate Timetable
              </Badge>
              <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                A Day of <span className="text-accent">Intellectual Rigor</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Structured to mirror the intensive schedule of top international prep schools, balancing advanced
                lectures, laboratory practicals, Socratic seminars, and varsity athletics.
              </p>
              <div className="rounded-2xl border bg-card p-6 shadow-soft">
                <p className="text-sm font-semibold text-foreground">Standard Collegiate Day</p>
                <p className="mt-1 text-sm text-muted-foreground">Monday – Thursday &middot; 7:30 AM – 3:45 PM (Prep/Clubs till 5:00 PM)</p>
                <p className="mt-1 text-sm text-muted-foreground">Friday &middot; 7:30 AM – 1:30 PM (Special Assembly &amp; Chapel/Jumu&apos;ah)</p>
                <p className="mt-3 text-sm font-semibold text-foreground">Evening Academic Clinics</p>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  <li>&bull; WAEC/NECO &amp; UTME Intensive Revision Clinics</li>
                  <li>&bull; SAT &amp; IGCSE International Examination Pods</li>
                  <li>&bull; Robotics Guild, Debate Chamber &amp; Varsity Sports</li>
                </ul>
              </div>
            </div>

            <div className="relative">
              <div className="absolute left-[23px] top-0 hidden h-full w-px bg-gradient-to-b from-primary/60 via-accent/60 to-secondary/60 sm:block" />
              <div className="space-y-6">
                {dailySchedule.map((item, i) => {
                  const Icon = item.icon
                  return (
                    <div key={i} className="relative flex gap-5 sm:gap-6">
                      <div className="relative z-10 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-2 border-background bg-gradient-to-br from-primary/15 to-accent/15 shadow-md">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 rounded-2xl border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-soft-lg">
                        <span className="mb-1 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                          {item.time}
                        </span>
                        <h4 className="mb-1 text-base font-bold text-foreground">{item.activity}</h4>
                        <p className="text-sm leading-6 text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ FACILITIES & PURPOSE-BUILT INFRASTRUCTURE (NO TESTIMONIALS) ═══════════════ */}
      <section className="relative overflow-hidden bg-background py-20 lg:py-28">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-secondary/10 blur-3xl pointer-events-none" />

        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Pre-University Infrastructure
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Advanced Laboratories &amp; <span className="text-primary">Research Spaces</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Our collegiate campus provides cutting-edge technological, scientific, and athletic infrastructure to foster academic mastery.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {facilities.map((fac) => {
              const Icon = fac.icon
              return (
                <Card
                  key={fac.title}
                  className={`group overflow-hidden rounded-2xl border ${fac.border} bg-card p-0 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg`}
                >
                  <CardContent className="p-6 sm:p-8">
                    <div className="mb-4 flex items-center justify-between">
                      <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${fac.bg}`}>
                        <Icon className={`h-6 w-6 ${fac.color}`} />
                      </div>
                      <Badge variant="outline" className={`border ${fac.border} text-[11px] font-semibold ${fac.color}`}>
                        {fac.tag}
                      </Badge>
                    </div>
                    <h3 className="mb-2 text-lg font-bold text-foreground">{fac.title}</h3>
                    <p className="text-sm leading-7 text-muted-foreground">{fac.description}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </Container>
      </section>

      {/* ═══════════════ FAQ ═══════════════ */}
      <section className="relative bg-muted/40 py-20 lg:py-28">
        <Container className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <Badge className="mb-4 border border-primary/10 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              Admissions FAQ
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently Asked Questions
            </h2>
            <p className="text-muted-foreground">Key insights regarding secondary admissions, boarding, and academic pathways.</p>
          </div>
          <div className="rounded-2xl border bg-card px-6 shadow-soft sm:px-8">
            {faqs.map((faq, i) => (
              <FaqItem key={i} q={faq.q} a={faq.a} />
            ))}
          </div>
        </Container>
      </section>

      {/* ═══════════════ CTA / ENROL ═══════════════ */}
      <section
        id="enrol"
        className="relative scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#0A2472] via-[#153E90] to-[#B3401F] py-20 lg:py-28"
      >
        <div className="absolute inset-0 hero-grid-pattern opacity-[0.06]" />
        <div className="absolute -top-20 -left-20 h-72 w-72 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-secondary/25 blur-3xl pointer-events-none" />

        <Container className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <GraduationCap className="h-8 w-8 text-white" />
          </div>
          <h2 className="bg-none mb-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Secure Your Child&apos;s College Placement
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-lg leading-8 text-white/80">
            Admissions into JSS 1 and transfer placements into JSS 2 and SSS 1 are currently open.
            Register for our entrance examination or book an appointment with our College Principal.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/admissions" className="no-underline">
              <Button className="cursor-pointer rounded-xl bg-white px-8 py-6 text-base font-bold text-[#0A2472] shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-xl">
                Apply for College
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/contact" className="no-underline">
              <Button
                variant="outline"
                className="cursor-pointer rounded-xl border-white/30 bg-white/10 px-8 py-6 text-base font-bold text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
              >
                <Phone className="mr-2 h-4 w-4" />
                Contact Admissions
              </Button>
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-white/80">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4" />
              <span>+234 (0) 912 1155 554</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              <span>vincollinscollege@gmail.com</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              <span>Vincollins Schools Campus, Lagos, Nigeria</span>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ BREADCRUMB + SIBLING NAVIGATION ═══════════════ */}
      <section className="border-t bg-muted/50 py-8">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/" className="transition-colors hover:text-foreground">Home</Link>
              <ChevronRight className="h-3 w-3" />
              <Link href="/academics" className="transition-colors hover:text-foreground">Academics</Link>
              <ChevronRight className="h-3 w-3" />
              <span className="font-semibold text-foreground">College</span>
            </nav>
            <div className="flex items-center gap-3">
              {/* Back to Home Button at bottom */}
              <Link
                href="/"
                className="no-underline inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <ChevronLeft className="h-3 w-3" />
                Back to Home
              </Link>
              {['playgroup', 'nursery', 'primary'].map((slug) => (
                <Link
                  key={slug}
                  href={`/academics/${slug}`}
                  className="no-underline rounded-lg border bg-card px-3 py-1.5 text-xs font-semibold capitalize text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:text-primary hover:shadow-md"
                >
                  {slug} <ChevronRight className="inline h-3 w-3" />
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </section>
    </main>
  )
}