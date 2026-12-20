// app/academics/nursery/page.tsx
'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Container } from '@/components/layout/container'
import Image from 'next/image'
import Link from 'next/link'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Sparkles,
  Heart,
  ChevronRight,
  ChevronLeft,
  Users,
  Clock,
  X,
  ZoomIn,
  Play,
  Palette,
  Leaf,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  Sun,
  CloudSun,
  Sunset,
  ChevronDown,
  LayoutGrid,
  List,
  BookOpen,
  Brain,
  Puzzle,
  Compass,
  Layers,
  ShieldAlert,
  Wind,
  Eye,
  TreePine,
  Volume2,
} from 'lucide-react'

/* ───────────────────────── DATA ───────────────────────── */

interface GalleryImage {
  src: string
  alt: string
  category: 'Phonics & Literacy' | 'Numeracy & Logic' | 'Outdoor & Nature' | 'Creative Arts' | 'Events'
}

const galleryImages: GalleryImage[] = [
  { src: '/images/hero-nursery.jpg', alt: 'Interactive alphabet and phonics circle', category: 'Phonics & Literacy' },
  { src: '/images/hero-creche.jpeg', alt: 'Hands-on counting and sorting with natural wooden blocks', category: 'Numeracy & Logic' },
  { src: '/images/hero-primary.jpg', alt: 'Outdoor discovery garden and mini-beast hunt', category: 'Outdoor & Nature' },
  { src: '/images/hero-college.jpeg', alt: 'Collaborative watercolor and texture painting', category: 'Creative Arts' },
  { src: '/images/hero-nursery.jpg', alt: 'Annual nursery rhyme parade and cultural dress day', category: 'Events' },
  { src: '/images/hero-primary.jpg', alt: 'STEM sink-or-float water station experiment', category: 'Numeracy & Logic' },
  { src: '/images/hero-creche.jpeg', alt: 'Guided storybook reading and vocabulary building', category: 'Phonics & Literacy' },
  { src: '/images/hero-college.jpeg', alt: 'Percussion instruments and rhythm practice', category: 'Creative Arts' },
  { src: '/images/hero-nursery.jpg', alt: 'Gross motor obstacle course and tricycle track', category: 'Outdoor & Nature' },
  { src: '/images/hero-primary.jpg', alt: 'Shape pattern construction and spatial puzzles', category: 'Numeracy & Logic' },
  { src: '/images/hero-creche.jpeg', alt: 'Parent and child interactive learning showcase', category: 'Events' },
  { src: '/images/hero-college.jpeg', alt: 'Sensory sand sculpting and measuring station', category: 'Creative Arts' },
]

const categories = [
  'All',
  'Phonics & Literacy',
  'Numeracy & Logic',
  'Outdoor & Nature',
  'Creative Arts',
  'Events',
] as const

const curriculumPillars = [
  {
    icon: BookOpen,
    title: 'Phonics & Early Literacy',
    description:
      'Structured Jolly Phonics, letter-sound association, pre-writing finger control, and rich storytelling sessions that ignite an early passion for reading.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Brain,
    title: 'Foundational Numeracy',
    description:
      'Concrete learning using tactile counters, pattern recognition, spatial awareness, and early mathematical language taught through daily practical scenarios.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Compass,
    title: 'Real-World STEM Discovery',
    description:
      'Curiosity-driven experiments with water, plant life cycles, weather changes, and simple mechanics that build early critical inquiry and scientific reasoning.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Palette,
    title: 'Creative & Performing Arts',
    description:
      'Expressive painting, pottery, role-play drama, and rhythmic musical movement helping young children communicate thoughts and build self-esteem.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Users,
    title: 'Social & Emotional Mastery',
    description:
      'Intentional practice in empathy, turn-taking, active listening, conflict resolution, and self-regulation within a secure, collaborative community.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Puzzle,
    title: 'Motor Skills & Physicality',
    description:
      'Pencil grip refinement, scissor safety, and balance agility on specialized outdoor equipment preparing children for confident primary school handwriting.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
]

const learningEnvironments = [
  {
    icon: Volume2,
    title: 'Phonics & Speech Media Pods',
    description: 'Acoustically tuned listening stations equipped with multi-sensory audio-visual cues to accelerate phonemic awareness and speech clarity.',
    tag: 'Acoustic Design',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Layers,
    title: 'Tactile STEM & Discovery Bays',
    description: 'Water channels, dry sand exploration troughs, and illuminated light tables for hands-on weight, volume, and material experiments.',
    tag: 'Hands-on Labs',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: TreePine,
    title: 'Sensory Bio-Garden & Nature Track',
    description: 'Raised planter beds, child-accessible magnifying stations, and weather monitoring stations connecting children with plant biology.',
    tag: 'Outdoor Botany',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: BookOpen,
    title: 'Mindfulness & Story Nook',
    description: 'Padded acoustic teepees, sensory liquid timers, and low-level tiered book displays encouraging quiet independent reading habits.',
    tag: 'Self-Regulation',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Wind,
    title: 'HEPA Climate & Air Purification',
    description: 'Hospital-grade medical HEPA filters delivering continuous fresh air exchange, maintaining optimal respiratory health and focus.',
    tag: 'Health & Wellness',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Eye,
    title: '24/7 Security & Anti-Pinch Safeguards',
    description: 'Closed-circuit monitoring, biometric access checkpoints, rounded furniture corners, and pneumatic door-hinge finger protectors.',
    tag: 'Zero-Hazard Safety',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
]

const dailySchedule = [
  { time: '7:30 – 8:15', activity: 'Arrival & Morning Readiness', icon: Sun, description: 'Self-registration, hanging coats, and settling into tabletop fine-motor warm-ups.' },
  { time: '8:15 – 9:00', activity: 'Phonics & Language Circle', icon: BookOpen, description: 'Sound of the day, letter tracing, rhyme chanting, and active group vocabulary exercises.' },
  { time: '9:00 – 10:00', activity: 'Hands-on Numeracy Stations', icon: Brain, description: 'Guided math games: counting towers, geometric shapes, sorting, and balance scales.' },
  { time: '10:00 – 10:30', activity: 'Nutritious Snack & Social Etiquette', icon: Heart, description: 'Organic fruit snack with guided table manners, pouring, and conversational etiquette.' },
  { time: '10:30 – 11:30', activity: 'Outdoor Gross Motor Play', icon: Leaf, description: 'Tricycles, climbing frames, sensory garden maintenance, and structured team play.' },
  { time: '11:30 – 12:30', activity: 'STEM & Themed Discovery', icon: Compass, description: 'Weekly thematic exploration: nature habitats, color mixing, and sensory science.' },
  { time: '12:30 – 13:30', activity: 'Hot Lunch & Hygiene Care', icon: CloudSun, description: 'Freshly prepared balanced lunch followed by hand hygiene and dental cleanliness routines.' },
  { time: '13:30 – 14:30', activity: 'Creative Arts, Music & Movement', icon: Palette, description: 'Expressive watercolor, clay modeling, percussive rhythm, and multilingual song practice.' },
  { time: '14:30 – 15:30', activity: 'Show & Tell & Transition Circle', icon: Sunset, description: 'Reflecting on achievements, story reading, pack-up independence, and warm dismissal.' },
]

const faqs = [
  {
    q: 'What is the entry age for Nursery 1 and Nursery 2?',
    a: 'Children enter Nursery 1 at age 3 and Nursery 2 at age 4. Children must turn 3 by the 31st of August of the enrollment academic year. All children should be toilet-trained prior to starting.',
  },
  {
    q: 'How does your nursery prepare children for Primary School?',
    a: 'We follow an enriched British EYFS framework blended with core foundational milestones. By the end of Nursery 2, pupils read simple leveled readers, write their names, demonstrate basic single-digit addition, and transition with zero anxiety.',
  },
  {
    q: 'What is the teacher-to-student ratio?',
    a: 'We maintain a strict 1:8 ratio in Nursery. Each classroom has a certified Lead Early Years Educator paired with an experienced Assistant Teacher, ensuring personalized attention for every child.',
  },
  {
    q: 'How do teachers communicate daily progress with parents?',
    a: 'Parents receive daily digital activity logs and photo updates via our school portal. We also host termly one-on-one progress conferences and provide comprehensive developmental portfolio assessments.',
  },
  {
    q: 'Are hot meals provided for nursery pupils?',
    a: 'Yes. Our on-site chef prepares balanced, kid-friendly meals every day, including morning fruit snacks and warm nutritious lunches. Specialized diets (halal, vegetarian, nut-free, dairy-free) are carefully accommodated.',
  },
]

/* ───────────────────── LIGHTBOX ───────────────────────── */

function Lightbox({
  images,
  currentIndex,
  onClose,
  onPrev,
  onNext,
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
        className="absolute right-4 top-4 z-10 cursor-pointer rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
        aria-label="Close lightbox"
      >
        <X className="h-6 w-6" />
      </button>

      <div className="absolute left-4 top-4 z-10 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
        {currentIndex + 1} / {images.length}
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation()
          onPrev()
        }}
        className="absolute left-4 z-10 cursor-pointer rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20"
        aria-label="Previous image"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>

      <div
        className="relative mx-16 h-[80vh] w-[85vw] max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={img.src}
          alt={img.alt}
          fill
          className="rounded-xl object-contain"
          sizes="85vw"
          priority
        />
        <p className="absolute -bottom-10 left-0 w-full text-center text-sm text-white/80">
          {img.alt} &middot; <span className="font-semibold text-accent">{img.category}</span>
        </p>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation()
          onNext()
        }}
        className="absolute right-4 z-10 cursor-pointer rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20"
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
        className="group flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left"
        aria-expanded={open}
      >
        <span className="text-base font-semibold text-foreground transition-colors group-hover:text-accent">
          {q}
        </span>
        <ChevronDown
          className={`h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform duration-300 ${open ? 'rotate-180 text-accent' : ''}`}
        />
      </button>
      <div
        className={`overflow-hidden transition-all duration-300 ${open ? 'max-h-72 pb-5' : 'max-h-0'}`}
      >
        <p className="text-sm leading-7 text-muted-foreground">{a}</p>
      </div>
    </div>
  )
}

/* ───────────────────── MAIN PAGE ──────────────────────── */

export default function NurseryPage() {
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
    () =>
      setLightboxIndex((i) =>
        i !== null ? (i - 1 + filteredImages.length) % filteredImages.length : null,
      ),
    [filteredImages.length],
  )
  const nextImage = useCallback(
    () =>
      setLightboxIndex((i) =>
        i !== null ? (i + 1) % filteredImages.length : null,
      ),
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
            src={getSrc('/images/hero-nursery.jpg')}
            alt="Nursery students engaged in classroom activities"
            fill
            className="object-cover"
            priority
            onError={() => handleImageError('/images/hero-nursery.jpg')}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
        </div>

        {/* Ambient brand glow */}
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-primary/20 blur-3xl" />

        <Container className="relative z-10 mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            {/* Back to Home Link */}
            <Link
              href="/"
              className="no-underline mb-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to Home
            </Link>

            <div className="flex items-center gap-2">
              <Badge className="mb-6 border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/15">
                <Sparkles className="mr-1.5 h-3.5 w-3.5 fill-accent text-accent" />
                Ages 3–5 Years &middot; Nursery 1 & 2
              </Badge>
            </div>

            <h1 className="bg-none mb-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-7xl">
              Igniting
              <span className="block bg-gradient-to-r from-white via-accent to-amber-200 bg-clip-text text-transparent">
                Curious Young Minds
              </span>
            </h1>

            <p className="mb-8 max-w-xl text-lg leading-8 text-white/80 sm:text-xl">
              A vibrant early-learning experience blending foundational literacy, practical
              mathematics, and joyful social interaction preparing children for a confident step
              into primary education.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="#enrol" className="no-underline">
                <Button className="group cursor-pointer rounded-xl bg-accent px-8 py-6 text-base font-bold text-accent-foreground shadow-lg shadow-accent/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-xl hover:shadow-accent/30">
                  Enrol for Nursery
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={scrollToGallery}
                className="cursor-pointer rounded-xl border-white/30 bg-white/10 px-8 py-6 text-base font-bold text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
              >
                <Play className="mr-2 h-4 w-4" />
                View Nursery Gallery
              </Button>
            </div>

            {/* Quick Statistics */}
            <div className="mt-12 flex flex-wrap gap-8 border-t border-white/10 pt-8">
              {[
                { value: '54+', label: 'Nursery Pupils' },
                { value: '1:8', label: 'Teacher Ratio' },
                { value: '100%', label: 'Primary Ready' },
                { value: 'EYFS', label: 'Curriculum Standard' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-2xl font-extrabold text-white sm:text-3xl">{stat.value}</p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wider text-white/60">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ ACADEMIC PHILOSOPHY ═══════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-muted/70 to-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div>
              <Badge className="mb-4 border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                Nursery Framework
              </Badge>
              <h2 className="mb-6 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                The Bridge Between <span className="text-accent">Play and Scholarship</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                In our Nursery classes, children make the vital leap from purely sensory play to
                intentional, structured inquiry. Through multi-sensory phonics, real-world
                counting games, and collaborative problem-solving, our pupils develop both academic
                mastery and emotional resilience.
              </p>
              <p className="mb-8 text-base leading-8 text-muted-foreground">
                We honor each child’s developmental pace while gently expanding their concentration,
                pen control, verbal articulation, and independence in a respectful, joy-filled
                learning sanctuary.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {[
                  'Jolly Phonics Mastery',
                  'Concrete Early Math',
                  'STEM & Nature Discovery',
                  '100% Primary Transition',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-accent" />
                    <span className="text-sm font-medium text-foreground/80">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual Collage */}
            <div className="relative grid grid-cols-2 gap-4">
              <div className="relative h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-nursery.jpg')}
                  alt="Nursery classroom collaboration"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-nursery.jpg')}
                />
              </div>
              <div className="relative mt-8 h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-primary.jpg')}
                  alt="Children learning outdoors"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-primary.jpg')}
                />
              </div>

              {/* Floating Stat Badge */}
              <div className="absolute -bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-2xl border bg-card px-6 py-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10">
                    <Sparkles className="h-6 w-6 text-accent" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">54+ Pupils</p>
                    <p className="text-xs text-muted-foreground">Nursery 1 & 2 Enrolled</p>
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
            <Badge className="mb-4 border border-accent/20 bg-accent/10 px-4 py-1.5 text-sm font-semibold text-accent">
              <ZoomIn className="mr-1.5 h-3.5 w-3.5" />
              Nursery In Action
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Moments of <span className="text-accent">Growth & Discovery</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Explore hands-on learning, creative projects, and classroom life inside our Nursery
              section.
            </p>
          </div>

          {/* Controls: Category Filter + Grid/Table Toggle */}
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
                      ? 'bg-accent text-accent-foreground shadow-md shadow-accent/25'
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

            {/* View Mode Switcher */}
            <div
              className="flex items-center gap-1 rounded-full border bg-card p-1 shadow-soft"
              role="group"
              aria-label="Gallery view mode"
            >
              {[
                { mode: 'grid' as const, icon: LayoutGrid, label: 'Grid view' },
                { mode: 'table' as const, icon: List, label: 'Table view' },
              ].map(({ mode, icon: Icon, label }) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  aria-label={label}
                  aria-pressed={viewMode === mode}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 ${
                    viewMode === mode
                      ? 'bg-accent text-accent-foreground shadow-sm'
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
                  className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-xl bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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
                    <th className="px-4 py-3 font-semibold">Activity Caption</th>
                    <th className="hidden px-4 py-3 font-semibold sm:table-cell">Area of Learning</th>
                    <th className="px-4 py-3 text-right font-semibold">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredImages.map((img, i) => (
                    <tr
                      key={`${img.src}-${img.alt}-${i}`}
                      className="transition-colors hover:bg-muted/30"
                    >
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
                        <Badge variant="outline" className="border-accent/30 text-accent">
                          {img.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openLightbox(i)}
                          className="cursor-pointer text-accent hover:text-accent"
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

      {/* ═══════════════ CURRICULUM PILLARS ═══════════════ */}
      <section className="relative overflow-hidden bg-muted py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
              Holistic Excellence
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Six Pillars of <span className="text-accent">Nursery Learning</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Every developmental domain is intentionally supported to ensure our 3-to-5-year-olds
              gain deep confidence, literacy, and independence.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {curriculumPillars.map((p) => {
              const Icon = p.icon
              return (
                <Card
                  key={p.title}
                  className={`group overflow-hidden rounded-2xl border ${p.border} bg-card p-0 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg`}
                >
                  <CardContent className="p-6 sm:p-8">
                    <div
                      className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${p.bg} transition-transform duration-300 group-hover:scale-110`}
                    >
                      <Icon className={`h-7 w-7 ${p.color}`} />
                    </div>
                    <h3 className="mb-3 text-lg font-bold text-foreground">{p.title}</h3>
                    <p className="text-sm leading-7 text-muted-foreground">{p.description}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </Container>
      </section>

      {/* ═══════════════ PURPOSE-BUILT LEARNING ENVIRONMENTS (REPLACED SECTION) ═══════════════ */}
      <section className="relative overflow-hidden bg-background py-20 lg:py-28">
        <div className="absolute inset-0 hero-grid-pattern opacity-[0.03] dark:opacity-[0.06]" />
        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
              <ShieldCheck className="mr-1.5 h-3.5 w-3.5 text-accent" />
              World-Class Infrastructure
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Purpose-Built <span className="text-accent">Learning Environments</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Every square meter of our early-learning campus is scientifically engineered for child ergonomics, safety, cognitive stimulation, and joyful independence.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {learningEnvironments.map((env) => {
              const Icon = env.icon
              return (
                <Card
                  key={env.title}
                  className={`group relative overflow-hidden rounded-2xl border ${env.border} bg-card p-0 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg`}
                >
                  <CardContent className="p-6 sm:p-8">
                    <div className="mb-4 flex items-center justify-between">
                      <div
                        className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${env.bg} transition-transform duration-300 group-hover:scale-110`}
                      >
                        <Icon className={`h-6 w-6 ${env.color}`} />
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                        {env.tag}
                      </span>
                    </div>
                    <h3 className="mb-2 text-base font-bold text-foreground">{env.title}</h3>
                    <p className="text-sm leading-6 text-muted-foreground">{env.description}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Safety & Hygiene Guarantee Strip */}
          <div className="mt-12 rounded-2xl border border-accent/20 bg-gradient-to-r from-accent/5 via-background to-primary/5 p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-md shadow-accent/25">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-foreground">Zero-Hazard Safety Protocol</h4>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    All Nursery furniture adheres to EN 1729 child-ergonomic standards with certified antimicrobial non-toxic finishes.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="outline" className="border-accent/30 text-accent">
                  Full CCTV Coverage
                </Badge>
                <Badge variant="outline" className="border-primary/30 text-primary">
                  Paediatric First-Aid Certified
                </Badge>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ A DAY IN NURSERY ═══════════════ */}
      <section className="relative bg-muted/60 py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="lg:sticky lg:top-24">
              <Badge className="mb-4 border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                <Clock className="mr-1.5 h-3.5 w-3.5" />
                Structured Timetable
              </Badge>
              <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                A Day in <span className="text-accent">Our Nursery</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Young learners thrive on predictability and balanced stimulation. Our timetable
                seamlessly alternates focused cognitive tasks with outdoor active play, sensory
                exploration, and healthy shared meals.
              </p>
              <div className="rounded-2xl border bg-card p-6 shadow-soft">
                <p className="text-sm font-semibold text-foreground">Standard Academic Hours</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Monday – Friday &middot; 7:30 AM – 3:30 PM
                </p>
                <p className="mt-3 text-sm font-semibold text-foreground">After-School Enrichment</p>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  <li>• Optional Extended Care: 3:30 PM – 5:30 PM</li>
                  <li>• Co-curricular Clubs: Ballet, Chess, Taekwondo & Robotics</li>
                </ul>
              </div>
            </div>

            {/* Timeline */}
            <div className="relative">
              <div className="absolute left-[23px] top-0 hidden h-full w-px bg-gradient-to-b from-accent/60 via-primary/60 to-secondary/60 sm:block" />
              <div className="space-y-6">
                {dailySchedule.map((item, i) => {
                  const Icon = item.icon
                  return (
                    <div key={i} className="relative flex gap-5 sm:gap-6">
                      <div className="relative z-10 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-2 border-background bg-gradient-to-br from-accent/20 to-primary/10 shadow-md">
                        <Icon className="h-5 w-5 text-accent" />
                      </div>
                      <div className="flex-1 rounded-2xl border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-soft-lg">
                        <span className="mb-1 inline-block rounded-full bg-accent/10 px-2.5 py-0.5 text-[11px] font-bold text-accent">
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

      {/* ═══════════════ FREQUENTLY ASKED QUESTIONS ═══════════════ */}
      <section className="relative bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <Badge className="mb-4 border border-primary/10 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              Nursery FAQ
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently Asked Questions
            </h2>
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
        className="relative scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#0A2472] via-[#153E90] to-[#E58900] py-20 lg:py-28"
      >
        <div className="absolute inset-0 hero-grid-pattern opacity-[0.06]" />
        <div className="absolute -top-20 -left-20 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
        <div className="absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-secondary/20 blur-3xl" />

        <Container className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <Sparkles className="h-8 w-8 text-white" />
          </div>
          <h2 className="bg-none mb-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Give Your Child A Confident Head Start
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-lg leading-8 text-white/85">
            Admissions for Nursery 1 and Nursery 2 are currently open. Book a personal campus tour
            to meet our Early Years educators and observe our classrooms in action.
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
                Schedule a Visit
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
              <span>Early Years Campus, Building B</span>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ BREADCRUMB + NAVIGATION ═══════════════ */}
      <section className="border-t bg-muted/50 py-8">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Link href="/" className="transition-colors hover:text-foreground">
                Home
              </Link>
              <ChevronRight className="h-3 w-3" />
              <Link href="/academics" className="transition-colors hover:text-foreground">
                Academics
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span className="font-semibold text-foreground">Nursery</span>
            </nav>

            <div className="flex items-center gap-3">
              {/* Back to Home CTA */}
              <Link
                href="/"
                className="no-underline inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <ChevronLeft className="h-3 w-3" />
                Back to Home
              </Link>

              {/* Sibling Academic Sections */}
              {[
                { name: 'playgroup', slug: 'playgroup' },
                { name: 'primary', slug: 'primary' },
                { name: 'college', slug: 'college' },
              ].map((prog) => (
                <Link
                  key={prog.slug}
                  href={`/academics/${prog.slug}`}
                  className="no-underline rounded-lg border bg-card px-3 py-1.5 text-xs font-semibold capitalize text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:text-accent hover:shadow-md"
                >
                  {prog.name} <ChevronRight className="inline h-3 w-3" />
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </section>
    </main>
  )
}