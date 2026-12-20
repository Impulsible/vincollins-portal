// app/academics/playgroup/page.tsx
'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Container } from '@/components/layout/container'
import Image from 'next/image'
import Link from 'next/link'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Heart, Sparkles, ChevronRight, ChevronLeft, Clock, X, ZoomIn, Play,
  Palette, Music, Leaf, Baby, ShieldCheck, CheckCircle2, ArrowRight, Phone,
  Mail, MapPin, Sun, CloudSun, Sunset, Moon, ChevronDown, LayoutGrid, List,
  Users2, Bed, Utensils, Trees, Bath, Eye,
} from 'lucide-react'

/* ───────────────────────── DATA ───────────────────────── */

interface GalleryImage {
  src: string
  alt: string
  category: 'Activities' | 'Outdoor' | 'Classroom' | 'Events'
}

const galleryImages: GalleryImage[] = [
  { src: '/images/hero-creche.jpeg', alt: 'Children playing with building blocks', category: 'Activities' },
  { src: '/images/hero-nursery.jpg', alt: 'Outdoor sensory garden exploration', category: 'Outdoor' },
  { src: '/images/hero-primary.jpg', alt: 'Story time circle in the reading nook', category: 'Classroom' },
  { src: '/images/hero-college.jpeg', alt: 'Arts and crafts texture session', category: 'Activities' },
  { src: '/images/hero-creche.jpeg', alt: 'Music and movement rhythm class', category: 'Activities' },
  { src: '/images/hero-nursery.jpg', alt: 'Sand and water tactile play station', category: 'Outdoor' },
  { src: '/images/hero-primary.jpg', alt: 'Quiet time in the cosy rest haven', category: 'Classroom' },
  { src: '/images/hero-college.jpeg', alt: 'Annual playgroup discovery concert', category: 'Events' },
  { src: '/images/hero-creche.jpeg', alt: 'Non-toxic finger painting fun', category: 'Activities' },
  { src: '/images/hero-nursery.jpg', alt: 'Nature sensory walk adventure', category: 'Outdoor' },
  { src: '/images/hero-primary.jpg', alt: 'Parent and toddler play morning', category: 'Events' },
  { src: '/images/hero-college.jpeg', alt: 'Montessori sensory board station', category: 'Classroom' },
]

const categories = ['All', 'Activities', 'Outdoor', 'Classroom', 'Events'] as const

const features = [
  {
    icon: Baby,
    title: 'Safe & Nurturing',
    description: 'Purpose-built spaces with child-proofed environments, soft play surfaces, and an intimate 1:4 staff-to-child ratio ensuring dedicated individual attention.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Palette,
    title: 'Creative Exploration',
    description: 'Daily sensory, tactile, and expressive art activities that stimulate early imagination and fine motor development through guided play.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Leaf,
    title: 'Nature Connection',
    description: 'Regular outdoor sessions in our secure garden where toddlers explore textures, weather, and the natural world with hands-on wonder.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Music,
    title: 'Language & Rhythm',
    description: 'Interactive rhyme time, melodic storytelling, and early vocalization exercises that spark communication skills and auditory processing.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Users2,
    title: 'Social Foundations',
    description: 'Gentle guidance in sharing, turn-taking, and emotional regulation through structured small-group activities and peer interaction.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: ShieldCheck,
    title: 'Health & Wellbeing',
    description: 'Nutritious meals, clinical hygiene standards, and holistic wellbeing monitoring seamlessly woven into each child’s daily routine.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
]

const dailySchedule = [
  { time: '7:30 – 8:30', activity: 'Arrival & Free Exploration', icon: Sun, description: 'Warm greeting, gentle settling-in, and child-led exploration of morning stations.' },
  { time: '8:30 – 9:15', activity: 'Circle Time & Melodies', icon: Music, description: 'Greeting rhymes, weather observation, and interactive sensory songs.' },
  { time: '9:15 – 10:00', activity: 'Sensory & Discovery Play', icon: Palette, description: 'Rotating tactile stations: water, dough, natural wood, and texture panels.' },
  { time: '10:00 – 10:30', activity: 'Nutritious Snack & Social Time', icon: Heart, description: 'Organic fruit snack together, encouraging social etiquette and hand hygiene.' },
  { time: '10:30 – 11:30', activity: 'Outdoor Garden Adventures', icon: Leaf, description: 'Secure garden exploration, gross-motor balance games, and nature walks.' },
  { time: '11:30 – 12:15', activity: 'Story Nook & Quiet Play', icon: Sparkles, description: 'Picture books, soft puzzles, and calming visual sensory bottles.' },
  { time: '12:15 – 13:00', activity: 'Warm Lunch & Rest Prep', icon: CloudSun, description: 'Freshly prepared nutritious meal followed by quiet wind-down routines.' },
  { time: '13:00 – 14:30', activity: 'Rest & Gentle Afternoon Discovery', icon: Sunset, description: 'Nap time in our dedicated cot haven followed by light movement and role-play.' },
  { time: '14:30 – 15:30', activity: 'Reflection & Parent Handover', icon: Moon, description: 'Daily learning recap, goodbye songs, and personalized daily care log handover.' },
]

/* Facilities / Purpose-Built Environments replacing Testimonials */
const facilities = [
  {
    icon: Bed,
    title: 'Sleep & Quiet Haven',
    tag: 'Climate & Noise Controlled',
    description: 'Individually sanitized cots, dimmable circadian lighting, white noise systems, and continuous supervision for restorative, uninterrupted rest.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Sparkles,
    title: 'Sensory Discovery Lab',
    tag: '100% Non-Toxic & Tactile',
    description: 'Equipped with tactile wall panels, soft light tables, water tables, and organic sensory bins designed to refine fine-motor and spatial awareness.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Trees,
    title: 'Enclosed Nature Garden',
    tag: 'Impact-Absorbing Turf',
    description: 'Private synthetic lawn, low-level wooden balance bridges, splash tables, and miniature herb beds for safe outdoor gross-motor development.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Utensils,
    title: 'Nutritional Kitchen & Dining',
    tag: 'Allergen-Segregated',
    description: 'Dedicated milk preparation station, sterilization equipment, and wholesome purees prepared fresh daily under strict pediatric nutrition guidelines.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Bath,
    title: 'Hygiene & Sanitary Care Suite',
    tag: 'Ultra-Clean Changing Pods',
    description: 'Ergonomic changing bays, non-slip toddler step-up sinks, automatic handwash stations, and hospital-grade sanitization protocols.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Eye,
    title: 'Continuous Safety & Monitoring',
    tag: 'Secure Biometric Access',
    description: 'Fingerprint-controlled entry, round-the-clock CCTV in all common zones, rounded furniture edges, and certified pediatric first-aid staff on floor.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
]

const faqs = [
  { q: 'What age range does the playgroup accept?', a: 'Our playgroup welcomes children from 6 months to 3 years old. We feature separate, specialized learning pods for babies (6–18 months) and toddlers (18–36 months) to ensure age-appropriate activities and personalized care.' },
  { q: 'What is the staff-to-child ratio?', a: 'We maintain an intimate 1:4 ratio for toddlers and 1:3 for babies, exceeding national regulatory benchmarks. All staff hold recognized early childhood qualifications and certified pediatric first-aid credentials.' },
  { q: 'What are the operating hours and schedule options?', a: 'Our playgroup operates Monday to Friday from 7:30 AM to 5:30 PM. We offer flexible attendance options including Full-Day (7:30 – 17:30), Morning Session (7:30 – 12:30), and Afternoon Session (12:30 – 17:30).' },
  { q: 'How do you handle dietary requirements and food allergies?', a: 'We collaborate closely with families to document all dietary preferences, intolerances, and allergies. Our on-site kitchen prepares fresh, balanced meals daily and seamlessly accommodates halal, vegetarian, dairy-free, and custom meal plans.' },
  { q: 'What does the settling-in programme look like?', a: 'We provide a gentle, two-week staged settling-in transition. Starting with brief exploratory visits alongside parents, independence is nurtured gradually at your child’s natural comfort pace.' },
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
        <span className="text-base font-semibold text-foreground transition-colors group-hover:text-secondary">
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

export default function PlaygroupPage() {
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
            src={getSrc('/images/hero-creche.jpeg')}
            alt="Playgroup children learning through sensory play"
            fill
            className="object-cover"
            priority
            onError={() => handleImageError('/images/hero-creche.jpeg')}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
        </div>

        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-secondary/25 blur-3xl pointer-events-none" />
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
                <Heart className="mr-1.5 h-3.5 w-3.5 fill-accent text-accent" />
                Ages 0–3 Years &middot; Creche &amp; Toddlers
              </Badge>
            </div>

            {/* bg-none cancels global h1 gradient override */}
            <h1 className="bg-none mb-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-7xl">
              Where Little
              <span className="block bg-gradient-to-r from-white via-accent to-secondary bg-clip-text text-transparent">
                Wonders Begin
              </span>
            </h1>

            <p className="mb-8 max-w-xl text-lg leading-8 text-white/80 sm:text-xl">
              A gentle, play-based haven where your child&apos;s earliest steps into learning are
              celebrated with warmth, safety, sensory wonder, and personalized care.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="#enrol" className="no-underline">
                <Button className="group cursor-pointer rounded-xl bg-secondary px-8 py-6 text-base font-bold text-secondary-foreground shadow-lg shadow-secondary/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-secondary/90 hover:shadow-xl hover:shadow-secondary/30">
                  Enrol Your Child
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={scrollToGallery}
                className="cursor-pointer rounded-xl border-white/30 bg-white/10 px-8 py-6 text-base font-bold text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
              >
                <Play className="mr-2 h-4 w-4" />
                View Gallery
              </Button>
            </div>

            <div className="mt-12 flex flex-wrap gap-8 border-t border-white/10 pt-8">
              {[
                { value: '22+', label: 'Happy Children' },
                { value: '1:4', label: 'Toddler Ratio' },
                { value: '1:3', label: 'Baby Ratio' },
                { value: '100%', label: 'Pediatric First Aid' },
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

      {/* ═══════════════ INTRO / PHILOSOPHY ═══════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-muted/70 to-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div>
              <Badge className="mb-4 border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
                Our Educational Philosophy
              </Badge>
              <h2 className="mb-6 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Every Child Deserves a <span className="text-secondary">Gentle Start</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Our playgroup programme is built on the proven truth that the earliest years are the
                most critical. Through carefully curated tactile discovery, sensory exploration, and
                trust-filled relationships, we nurture curious, confident, and resilient learners.
              </p>
              <p className="mb-8 text-base leading-8 text-muted-foreground">
                Every child follows an individualised learning pathway aligned with the Early Years
                Foundation Stage (EYFS) framework, ensuring cognitive and motor milestones are met
                through joy and wonder rather than pressure.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {['EYFS Framework Aligned', 'Play-Based Curriculum', 'Organic Sensory Exploration', 'Active Parent Partnership'].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-secondary" />
                    <span className="text-sm font-medium text-foreground/80">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative grid grid-cols-2 gap-4">
              <div className="relative h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-creche.jpeg')}
                  alt="Playgroup indoor activity"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-creche.jpeg')}
                />
              </div>
              <div className="relative mt-8 h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-nursery.jpg')}
                  alt="Outdoor sensory play"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-nursery.jpg')}
                />
              </div>
              <div className="absolute -bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-2xl border bg-card px-6 py-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/10">
                    <Heart className="h-6 w-6 text-secondary" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">EYFS Accredited</p>
                    <p className="text-xs text-muted-foreground">Certified Excellence</p>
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
              Life at Playgroup
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              A Glimpse Into <span className="text-secondary">Our World</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Explore authentic moments of discovery, laughter, and development captured throughout our daily playgroup routine.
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
                      ? 'bg-secondary text-secondary-foreground shadow-md shadow-secondary/25'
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
                      ? 'bg-secondary text-secondary-foreground shadow-sm'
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
                  className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-xl bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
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
                        <Badge variant="outline" className="border-secondary/30 text-secondary">
                          {img.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openLightbox(i)}
                          className="cursor-pointer text-secondary hover:text-secondary"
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

      {/* ═══════════════ FEATURES / PILLARS ═══════════════ */}
      <section className="relative overflow-hidden bg-muted py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
              Why Choose Our Playgroup
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Engineered for <span className="text-secondary">Little Learners</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Every detail of our playgroup environment is intuitively designed to foster physical agility,
              cognitive curiosity, emotional comfort, and joyful socialization.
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
                Structured Rhythm
              </Badge>
              <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                A Day Full of <span className="text-accent">Joyful Discovery</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Predictable structure provides young children with a feeling of deep safety. Our daily rhythm
                harmoniously alternates between energetic motor exploration, quiet sensory contemplation, and healthy rest.
              </p>
              <div className="rounded-2xl border bg-muted/50 p-6">
                <p className="text-sm font-semibold text-foreground">Operating Schedule</p>
                <p className="mt-1 text-sm text-muted-foreground">Monday – Friday &middot; 7:30 AM – 5:30 PM</p>
                <p className="mt-3 text-sm font-semibold text-foreground">Session Choices</p>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  <li>&bull; Full-Day Immersion: 7:30 – 17:30</li>
                  <li>&bull; Morning Exploration: 7:30 – 12:30</li>
                  <li>&bull; Afternoon Discovery: 12:30 – 17:30</li>
                </ul>
              </div>
            </div>

            <div className="relative">
              <div className="absolute left-[23px] top-0 hidden h-full w-px bg-gradient-to-b from-secondary/60 via-accent/60 to-primary/60 sm:block" />
              <div className="space-y-6">
                {dailySchedule.map((item, i) => {
                  const Icon = item.icon
                  return (
                    <div key={i} className="relative flex gap-5 sm:gap-6">
                      <div className="relative z-10 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-2 border-background bg-gradient-to-br from-secondary/15 to-accent/15 shadow-md">
                        <Icon className="h-5 w-5 text-secondary" />
                      </div>
                      <div className="flex-1 rounded-2xl border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-soft-lg">
                        <span className="mb-1 inline-block rounded-full bg-secondary/10 px-2.5 py-0.5 text-[11px] font-bold text-secondary">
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

      {/* ═══════════════ FACILITIES & PURPOSE-BUILT SPACES (REPLACING TESTIMONIALS) ═══════════════ */}
      <section className="relative overflow-hidden bg-muted py-20 lg:py-28">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-secondary/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-accent/10 blur-3xl pointer-events-none" />

        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
              Purpose-Built Infrastructure
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Safe &amp; Inspiring <span className="text-secondary">Learning Spaces</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Every inch of our playgroup facility is custom-crafted to ensure uncompromising safety,
              pristine hygiene, ergonomic comfort, and rich sensory immersion.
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
              Common Questions
            </h2>
            <p className="text-muted-foreground">Everything you need to know about joining our playgroup family.</p>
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
            <Heart className="h-8 w-8 text-white" />
          </div>
          <h2 className="bg-none mb-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Give Your Child the Best Start
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-lg leading-8 text-white/80">
            Admissions are strictly limited to maintain our intimate staff-to-child ratios.
            Schedule a personalized campus walk-through today and observe our gentle early learning in action.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/admissions" className="no-underline">
              <Button className="cursor-pointer rounded-xl bg-white px-8 py-6 text-base font-bold text-[#0A2472] shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-xl">
                Book a Campus Tour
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
              <span>Early Years Wing, Main Campus</span>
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
              <span className="font-semibold text-foreground">Playgroup</span>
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
              {['nursery', 'primary', 'college'].map((slug) => (
                <Link
                  key={slug}
                  href={`/academics/${slug}`}
                  className="no-underline rounded-lg border bg-card px-3 py-1.5 text-xs font-semibold capitalize text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-secondary/30 hover:text-secondary hover:shadow-md"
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