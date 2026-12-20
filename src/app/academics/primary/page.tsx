// app/academics/primary/page.tsx
'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Container } from '@/components/layout/container'
import Image from 'next/image'
import Link from 'next/link'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  GraduationCap, BookOpen, Atom, Trophy, Code2, Globe, Heart, ShieldCheck,
  CheckCircle2, ArrowRight, ChevronRight, ChevronLeft, Clock, X, ZoomIn, Play,
  LayoutGrid, List, Sparkles, Phone, Mail, MapPin, Sun, CloudSun, Sunset,
  Moon, ChevronDown, Laptop, Dumbbell, Palette, Music, Award, Building2,
  Compass, Flame, Users,
} from 'lucide-react'

/* ───────────────────────── DATA ───────────────────────── */

interface GalleryImage {
  src: string
  alt: string
  category: 'STEM & Labs' | 'Classrooms' | 'Sports & Arts' | 'Events & Trips'
}

const galleryImages: GalleryImage[] = [
  { src: '/images/hero-primary.jpg', alt: 'Interactive mathematics and problem-solving session', category: 'Classrooms' },
  { src: '/images/hero-college.jpeg', alt: 'Primary STEM robotics and coding workshop', category: 'STEM & Labs' },
  { src: '/images/hero-nursery.jpg', alt: 'Annual inter-house athletics and track tournament', category: 'Sports & Arts' },
  { src: '/images/hero-creche.jpeg', alt: 'Science discovery experiment with magnifying lenses', category: 'STEM & Labs' },
  { src: '/images/hero-primary.jpg', alt: 'Literacy and guided reading circles in the media center', category: 'Classrooms' },
  { src: '/images/hero-college.jpeg', alt: 'Junior orchestra and instrumental choir rehearsal', category: 'Sports & Arts' },
  { src: '/images/hero-nursery.jpg', alt: 'Heritage cultural day performance and debate', category: 'Events & Trips' },
  { src: '/images/hero-creche.jpeg', alt: 'Fine art and clay pottery workshop', category: 'Sports & Arts' },
  { src: '/images/hero-primary.jpg', alt: 'Young Inventors STEAM science exhibition', category: 'STEM & Labs' },
  { src: '/images/hero-college.jpeg', alt: 'Collaborative group inquiry and research pod', category: 'Classrooms' },
  { src: '/images/hero-nursery.jpg', alt: 'National museum academic field excursion', category: 'Events & Trips' },
  { src: '/images/hero-creche.jpeg', alt: 'Spelling Bee and public speaking championships', category: 'Events & Trips' },
]

const categories = ['All', 'STEM & Labs', 'Classrooms', 'Sports & Arts', 'Events & Trips'] as const

const features = [
  {
    icon: BookOpen,
    title: 'Dual-Blend Curriculum',
    description: 'A rigorous synthesis of the Cambridge Primary Curriculum and the Nigerian National Curriculum, fostering global mastery with strong cultural grounding.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Code2,
    title: 'STEAM & Coding from Year 1',
    description: 'Weekly hands-on robotics, computational thinking, algorithms, and 3D design projects taught in dedicated high-performance junior innovation labs.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Compass,
    title: 'Critical Thinking & Inquiry',
    description: 'Socratic discussion methods, investigative science labs, and project-based assignments that nurture independent reasoning beyond rote memorization.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Globe,
    title: 'Multilingual & Civic Fluency',
    description: 'Structured French and Mandarin instruction alongside robust civic leadership, public speaking, ethics, and United Nations Junior Ambassador programs.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Trophy,
    title: 'Athletic & Performance Arts',
    description: 'Professional sports coaching in swimming, football, basketball, and track coupled with graded music, drama, and fine arts masterclasses.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: ShieldCheck,
    title: 'Comprehensive Pastoral Care',
    description: 'Dedicated grade tutors, emotional intelligence mentoring, house-system camaraderie, and positive behavioral support ensuring every child flourishes.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
]

const dailySchedule = [
  { time: '7:45 – 8:15', activity: 'Morning Assembly & Civic Devotion', icon: Sun, description: 'National anthem, inspirational thought of the day, praise, and house notices.' },
  { time: '8:15 – 9:30', activity: 'Core Mathematics & Quantitative Logic', icon: Atom, description: 'Conceptual mathematical mastery, mental arithmetic, and multi-step word problem clinics.' },
  { time: '9:30 – 10:45', activity: 'English Language & Literary Dynamics', icon: BookOpen, description: 'Grammar mechanics, creative writing workshops, comprehension, and vocabulary expansion.' },
  { time: '10:45 – 11:15', activity: 'Nutritious Snack & Guided Recreation', icon: Heart, description: 'Wholesome snacks, peer socialization, and supervised outdoor playground break.' },
  { time: '11:15 – 12:30', activity: 'Science & Laboratory Investigation', icon: Sparkles, description: 'Experimental physics, biological inquiry, and collaborative laboratory demonstrations.' },
  { time: '12:30 – 13:15', activity: 'Hot Lunch & Social Etiquette', icon: CloudSun, description: 'Nutritious dining hall meal focused on table manners, nutrition, and fellowship.' },
  { time: '13:15 – 14:15', activity: 'ICT, Coding & Robotics Studio', icon: Laptop, description: 'Scratch programming, algorithmic puzzles, keyboarding, and robotics assembly.' },
  { time: '14:15 – 15:15', activity: 'Cultural Studies, French & Fine Arts', icon: Sunset, description: 'Foreign language immersion, historical timelines, and studio visual arts.' },
  { time: '15:15 – 16:15', activity: 'Co-Curricular Clubs & Competitive Athletics', icon: Moon, description: 'Chess club, karate, swimming gala training, debate society, and musical band.' },
]

/* Facilities / Specialized Infrastructure (Replacing Testimonials) */
const facilities = [
  {
    icon: Laptop,
    title: 'Junior STEAM & Robotics Hub',
    tag: '30+ Interactive Workstations',
    description: 'Equipped with LEGO Mindstorms, VEX Robotics kits, microcontrollers, and 3D printing stations for real-world engineering discovery.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Building2,
    title: 'Modern Science Discovery Lab',
    tag: 'Safety-Certified Equipment',
    description: 'Child-safe fume hoods, digital microscopes, anatomical models, and observation stations for hands-on biological and physical science experiments.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: BookOpen,
    title: 'E-Library & Multimedia Center',
    tag: '12,000+ Curated Volumes',
    description: 'An expansive reading atrium with quiet study carrels, digital audiobook pods, research tablets, and leveled literacy reading collections.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Dumbbell,
    title: 'Multi-Sport Turf & Swimming Complex',
    tag: 'Semi-Olympic Standard',
    description: 'All-weather synthetic turf soccer pitch, FIBA-standard basketball court, and temperature-regulated swimming pool with certified lifeguards.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Music,
    title: 'Acoustic Music & Performing Studio',
    tag: 'Soundproofed Masterclass Pods',
    description: 'Outfitted with acoustic pianos, orchestral strings, traditional percussion sets, and a stage-lighting system for dramatic performance.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Palette,
    title: 'Fine Arts & Ceramic Atelier',
    tag: 'Natural Daylight Studios',
    description: 'Professional easels, electric pottery kilns, sculpting benches, and mixed-media supplies designed to unleash creative and spatial dexterity.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
]

const faqs = [
  { q: 'What curriculum framework does the Primary School follow?', a: 'We deliver a dual-blend curriculum combining the internationally renowned Cambridge Primary Curriculum (Checkpoint assessment pathway) with the Nigerian National Primary Curriculum. This dual structure ensures our pupils excel in domestic entrance examinations while holding global academic parity.' },
  { q: 'What is the average class size and teacher-to-pupil ratio?', a: 'To ensure deeply personalized academic mentorship, we cap our primary classrooms at a maximum of 20–22 pupils. Each classroom is staffed by a Lead Subject Specialist Teacher supported by an Assistant Educator.' },
  { q: 'How does the school prepare pupils for Common Entrance and Scholarship exams?', a: 'Starting in Year 5, pupils undergo dedicated exam clinics covering quantitative reasoning, verbal aptitude, higher-order mathematics, and advanced comprehension. Our graduates consistently achieve 100% acceptance rates into top-tier national and international secondary colleges.' },
  { q: 'What co-curricular clubs and sports are available?', a: 'We offer over 18 vibrant co-curricular clubs including Chess Academy, Taekwondo, Junior Debate Society, Swimming Squad, Robotics Club, Ballet, Press & Media Club, Young Farmers, and Junior Choir. Club activities are integrated into the regular weekly timetable.' },
  { q: 'How is student progress monitored and shared with parents?', a: 'Parents receive real-time updates via our digital school portal, detailed bi-weekly continuous assessment reports, termly comprehensive gradebooks, and termly parent-teacher consultation conferences.' },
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

export default function PrimaryPage() {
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
            src={getSrc('/images/hero-primary.jpg')}
            alt="Primary school pupils engaged in interactive learning"
            fill
            className="object-cover"
            priority
            onError={() => handleImageError('/images/hero-primary.jpg')}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
        </div>

        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-accent/20 blur-3xl pointer-events-none" />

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
                Ages 5–11 Years &middot; Grades 1–6 (Key Stages 1 &amp; 2)
              </Badge>
            </div>

            {/* bg-none cancels global h1 gradient override */}
            <h1 className="bg-none mb-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-7xl">
              Inspiring Leaders,
              <span className="block bg-gradient-to-r from-white via-accent to-secondary bg-clip-text text-transparent">
                Igniting Minds
              </span>
            </h1>

            <p className="mb-8 max-w-xl text-lg leading-8 text-white/80 sm:text-xl">
              An academically rigorous, values-driven primary education designed to build sharp
              intellectual inquiry, ethical character, creative mastery, and global confidence.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="#enrol" className="no-underline">
                <Button className="group cursor-pointer rounded-xl bg-primary px-8 py-6 text-base font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30">
                  Enrol for Primary
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={scrollToGallery}
                className="cursor-pointer rounded-xl border-white/30 bg-white/10 px-8 py-6 text-base font-bold text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
              >
                <Play className="mr-2 h-4 w-4" />
                Explore Campus Life
              </Button>
            </div>

            <div className="mt-12 flex flex-wrap gap-8 border-t border-white/10 pt-8">
              {[
                { value: '100%', label: 'Common Entrance Pass' },
                { value: '1:10', label: 'Educator-Pupil Ratio' },
                { value: '18+', label: 'Co-Curricular Clubs' },
                { value: 'Cambridge', label: 'Primary Checkpoint' },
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

      {/* ═══════════════ ACADEMIC FOUNDATION / INTRO ═══════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-muted/70 to-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div>
              <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                Academic Excellence
              </Badge>
              <h2 className="mb-6 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Building the Pillars of <span className="text-primary">Lifelong Mastery</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Our Primary School bridges the wonder of early childhood with the academic rigor
                necessary for 21st-century leadership. We balance disciplined numeracy, eloquent literacy,
                and scientific investigation with moral courage and collaborative empathy.
              </p>
              <p className="mb-8 text-base leading-8 text-muted-foreground">
                Through our dual Cambridge Primary and National curriculum pathway, our pupils learn
                to analyze complex problems, code algorithmic solutions, express persuasive arguments,
                and demonstrate deep social responsibility.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {['Cambridge Primary Aligned', 'STEAM & Robotics Hub', 'Bilingual Literacy Pathway', '100% Exam Success Rate'].map((item) => (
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
                  src={getSrc('/images/hero-primary.jpg')}
                  alt="Primary pupils in classroom"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-primary.jpg')}
                />
              </div>
              <div className="relative mt-8 h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-college.jpeg')}
                  alt="Primary science experiment"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-college.jpeg')}
                />
              </div>
              <div className="absolute -bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-2xl border bg-card px-6 py-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <Award className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">Top 1% Rank</p>
                    <p className="text-xs text-muted-foreground">National Exam Benchmarks</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ GALLERY (GRID / TABLE TOGGLE) ═══════════════ */}
      <section ref={galleryRef} className="relative scroll-mt-24 bg-background py-20 lg:py-28">
        <div className="absolute inset-0 hero-grid-pattern opacity-[0.04] dark:opacity-[0.08]" />
        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center lg:mb-16">
            <Badge className="mb-4 border border-primary/10 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              <ZoomIn className="mr-1.5 h-3.5 w-3.5" />
              Life at Primary
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Moments of <span className="text-primary">Achievement &amp; Joy</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Explore daily academic discovery, robotics innovation, sports tournaments, and performing arts across our primary school community.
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
                      : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground'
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

      {/* ═══════════════ CORE PILLARS ═══════════════ */}
      <section className="relative overflow-hidden bg-muted py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Our Academic Pillars
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Engineered for <span className="text-primary">Holistic Brilliance</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              We empower primary pupils with the technical mastery, moral fortitude, and creative versatility required to lead in an interconnected world.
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
      <section className="relative bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="lg:sticky lg:top-24">
              <Badge className="mb-4 border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                <Clock className="mr-1.5 h-3.5 w-3.5" />
                Daily Timetable
              </Badge>
              <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                A Balanced Day of <span className="text-accent">Dynamic Learning</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Our timetable is designed around peak cognitive rhythms, ensuring heavy analytical subjects
                are conquered in the morning while afternoons foster creative expression, sports, and laboratory work.
              </p>
              <div className="rounded-2xl border bg-muted/50 p-6">
                <p className="text-sm font-semibold text-foreground">Standard School Day</p>
                <p className="mt-1 text-sm text-muted-foreground">Monday – Thursday &middot; 7:45 AM – 3:30 PM (Clubs till 4:15 PM)</p>
                <p className="mt-1 text-sm text-muted-foreground">Friday &middot; 7:45 AM – 1:30 PM (Special Jumu&apos;ah / Chapel)</p>
                <p className="mt-3 text-sm font-semibold text-foreground">Academic Blocks</p>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  <li>&bull; Morning: Mathematics, English &amp; Science Focus</li>
                  <li>&bull; Midday: Lunch, Recreation &amp; ICT Coding</li>
                  <li>&bull; Afternoon: French, Music, Arts &amp; Competitive Clubs</li>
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
      <section className="relative overflow-hidden bg-muted py-20 lg:py-28">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-secondary/10 blur-3xl pointer-events-none" />

        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              State-of-the-Art Infrastructure
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Purpose-Built <span className="text-primary">Learning Environments</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Our campus features specialized, world-class academic, technological, and athletic facilities
              engineered to elevate every child&apos;s potential.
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
      <section className="relative bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <Badge className="mb-4 border border-primary/10 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              FAQ
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently Asked Questions
            </h2>
            <p className="text-muted-foreground">Everything you need to know regarding primary admissions and school life.</p>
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
            Give Your Child the Primary Advantage
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-lg leading-8 text-white/80">
            Admissions for the upcoming academic session are currently open.
            Schedule an assessment or book a personalized campus tour with our Head of Primary.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/admissions" className="no-underline">
              <Button className="cursor-pointer rounded-xl bg-white px-8 py-6 text-base font-bold text-[#0A2472] shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-xl">
                Apply for Admission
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

          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-white/70">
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
              <span>Primary Wing, Main Campus</span>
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
              <span className="font-semibold text-foreground">Primary</span>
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
              {['playgroup', 'nursery', 'college'].map((slug) => (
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