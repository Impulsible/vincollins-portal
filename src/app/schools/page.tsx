// app/schools/page.tsx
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
  Compass, Microscope, Baby, Trees, Bus, ShieldAlert, Stethoscope, Utensils,
  Layers, Users, Check,
} from 'lucide-react'

/* ───────────────────────── DATA ───────────────────────── */

interface GalleryImage {
  src: string
  alt: string
  category: 'Playgroup' | 'Nursery' | 'Primary' | 'College' | 'Campus & Sports'
}

const galleryImages: GalleryImage[] = [
  { src: '/images/hero-creche.jpeg', alt: 'Playgroup and creche sensory play discovery zone', category: 'Playgroup' },
  { src: '/images/hero-nursery.jpg', alt: 'Nursery pupils engaged in Jolly Phonics interactive literacy', category: 'Nursery' },
  { src: '/images/hero-primary.jpg', alt: 'Primary school mathematics problem solving and quantitative reasoning', category: 'Primary' },
  { src: '/images/hero-college.jpeg', alt: 'Senior college chemistry titration and laboratory experiment', category: 'College' },
  { src: '/images/hero-creche.jpeg', alt: 'Montessori early sensory development board stations', category: 'Playgroup' },
  { src: '/images/hero-nursery.jpg', alt: 'Nursery outdoor playground and motor-skills adventure garden', category: 'Nursery' },
  { src: '/images/hero-primary.jpg', alt: 'Junior STEM robotics and computational programming hub', category: 'Primary' },
  { src: '/images/hero-college.jpeg', alt: 'Senior secondary software engineering and AI algorithms workshop', category: 'College' },
  { src: '/images/hero-nursery.jpg', alt: 'Inter-house athletic track championships and relay races', category: 'Campus & Sports' },
  { src: '/images/hero-creche.jpeg', alt: 'Early years acoustic music and rhythm circle', category: 'Playgroup' },
  { src: '/images/hero-primary.jpg', alt: 'Central e-library and collaborative research atrium', category: 'Campus & Sports' },
  { src: '/images/hero-college.jpeg', alt: 'Model United Nations diplomatic debate and leadership colloquium', category: 'College' },
]

const categories = ['All', 'Playgroup', 'Nursery', 'Primary', 'College', 'Campus & Sports'] as const

const divisions = [
  {
    id: 'playgroup',
    title: 'Creche & Playgroup',
    slug: 'playgroup',
    ageRange: 'Ages 6 Months – 3 Years',
    badge: 'Early Discovery',
    image: '/images/hero-creche.jpeg',
    tagline: 'A gentle, safe, and nurturing sanctuary where your child’s earliest wonders begin.',
    curriculum: 'EYFS Early Years Framework & Sensory Montessori',
    highlights: [
      '1:3 Baby & 1:4 Toddler intimate staff ratio',
      'Clinical pediatric hygiene & sanitized sleep haven',
      'Tactile discovery, language rhythm & outdoor sensory garden',
      'Pediatric first-aid certified educators on floor',
    ],
    accentColor: 'border-secondary/20 hover:border-secondary/40 text-secondary bg-secondary/10',
    btnColor: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
  },
  {
    id: 'nursery',
    title: 'Nursery School',
    slug: 'nursery',
    ageRange: 'Ages 3 – 5 Years (Nursery 1 & 2)',
    badge: 'Foundation Years',
    image: '/images/hero-nursery.jpg',
    tagline: 'Igniting early literacy, numerical mastery, curiosity, and creative expression.',
    curriculum: 'British EYFS & Nigerian Pre-Primary Foundation',
    highlights: [
      'Multi-sensory synthetic Jolly Phonics reading pathway',
      'Concrete-to-abstract Montessori math manipulatives',
      'Junior STEM discovery lab & coding readiness',
      'Foreign language introduction (French & Mandarin songs)',
    ],
    accentColor: 'border-accent/20 hover:border-accent/40 text-accent bg-accent/10',
    btnColor: 'bg-accent text-accent-foreground hover:bg-accent/90',
  },
  {
    id: 'primary',
    title: 'Primary School',
    slug: 'primary',
    ageRange: 'Ages 5 – 11 Years (Basic 1 – 6)',
    badge: 'Key Stages 1 & 2',
    image: '/images/hero-primary.jpg',
    tagline: 'Building intellectual rigor, scientific inquiry, civic leadership, and moral character.',
    curriculum: 'Dual Cambridge Primary & Nigerian National Curriculum',
    highlights: [
      '100% Common Entrance & scholarship pass rate',
      'Robotics, Scratch coding & 3D modeling from Year 1',
      'Bilingual French immersion & public speaking clubs',
      'Over 18 co-curricular athletic and artistic guilds',
    ],
    accentColor: 'border-primary/20 hover:border-primary/40 text-primary bg-primary/10',
    btnColor: 'bg-primary text-primary-foreground hover:bg-primary/90',
  },
  {
    id: 'college',
    title: 'Vincollins College',
    slug: 'college',
    ageRange: 'Ages 11 – 17 Years (JSS 1 – SSS 3)',
    badge: 'Secondary & Pre-University',
    image: '/images/hero-college.jpeg',
    tagline: 'Shaping distinguished global scholars for top international universities and enterprise.',
    curriculum: 'WASSCE, NECO, UTME & Cambridge IGCSE / SAT',
    highlights: [
      '3 Specialized Tracks: Science, Commercial & Arts/Humanities',
      'Triple advanced wet laboratories (Physics, Chem, Bio)',
      'Enterprise trading room & real-world financial literacy',
      'Comprehensive university admissions & SAT prep center',
    ],
    accentColor: 'border-primary/20 hover:border-primary/40 text-primary bg-primary/10',
    btnColor: 'bg-primary text-primary-foreground hover:bg-primary/90',
  },
]

/* Facilities & Campus Infrastructure */
const campusFacilities = [
  {
    icon: Microscope,
    title: 'Science & Advanced Research Labs',
    tag: 'WAEC & Cambridge Standard',
    description: 'Fully equipped biological, chemical, and physical laboratories with fume extractors, digital microscopes, and high-precision analytical equipment.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Laptop,
    title: 'AI, Coding & Robotics Hub',
    tag: 'Dual-Monitor Workstations',
    description: 'High-speed fiber-backed computer suites featuring VEX Robotics toolkits, Python/Scratch programming environments, and IoT developer benches.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: BookOpen,
    title: 'E-Library & Digital Media Atrium',
    tag: '20,000+ Curated Titles',
    description: 'A serene academic hub with high-speed research terminals, EBSCOhost access, quiet reading pods, and leveled literacy reading zones.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Dumbbell,
    title: 'Multi-Sport Complex & Arena',
    tag: 'Turf Pitch & Olympic Track',
    description: 'All-weather synthetic turf soccer pitch, FIBA-certified basketball arena, standard volleyball courts, and certified aquatic training facility.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Music,
    title: 'Music Conservatory & Theater Hall',
    tag: 'Acoustically Engineered',
    description: 'Soundproofed instrumental rehearsal suites with pianos, string sets, brass instruments, and a 450-seat auditorium for oratory and theatricals.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Baby,
    title: 'Montessori Early Years Pods',
    tag: 'Soft-Play & Sensory Zones',
    description: 'Child-proofed, climate-controlled suites designed for toddlers with dimmable circadian lights, hygienic cots, and tactile activity panels.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    icon: Stethoscope,
    title: 'Modern Clinic & Health Bay',
    tag: '24/7 Registered Nurses',
    description: 'On-site medical infirmary staffed by licensed pediatric nursing officers for daily health monitoring, emergency first aid, and student wellness.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    icon: Utensils,
    title: 'Nutritional Cafeteria & Dining Hall',
    tag: 'HACCP Hygienic Certified',
    description: 'A spacious, temperature-controlled dining atrium serving balanced, dietitian-planned hot meals prepared daily in our commercial kitchen.',
    color: 'text-secondary',
    bg: 'bg-secondary/10',
    border: 'border-secondary/20',
  },
  {
    icon: Bus,
    title: 'Air-Conditioned Transport Fleet',
    tag: 'GPS Real-Time Tracking',
    description: 'Dedicated fleet of modern, seat-belted school buses covering major residential corridors across Lagos with vetted drivers and bus minders.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
]

/* Safety & Health Protocols */
const safetyProtocols = [
  {
    icon: ShieldCheck,
    title: 'Biometric Access & Perimeter Security',
    description: 'Single-point controlled entry, 24/7 armed personnel, and electronic visitor validation systems across all campus gates.',
  },
  {
    icon: Layers,
    title: '24/7 High-Definition CCTV Network',
    description: 'Continuous digital video surveillance covering all hallways, common areas, playgrounds, and perimeter perimeters.',
  },
  {
    icon: Sparkles,
    title: 'Hospital-Grade Sanitization Standards',
    description: 'Daily UV and chemical surface sterilization, touchless handwashing stations, and air purification across classrooms.',
  },
  {
    icon: ShieldAlert,
    title: 'Rapid Medical & Emergency Response',
    description: 'Partnered with nearby tertiary hospitals with dedicated emergency evacuation protocols and certified first-aid staff.',
  },
]

const faqs = [
  { q: 'How does Vincollins Schools ensure a smooth transition between academic divisions?', a: 'Our educational ecosystem is structured as an integrated continuous pathway. As pupils transition from Nursery to Primary and Primary to College, our educators collaborate through joint curriculum mapping, orientation clinics, and pastoral handovers so that every child transitions with zero learning friction.' },
  { q: 'What are the admission requirements for new students?', a: 'Admissions for Creche and Nursery are based on age readiness and developmental observation. For Primary and College, applicants write an age-appropriate diagnostic assessment in Mathematics, English Language, and General Aptitude, followed by an informal family interview with the Head of School.' },
  { q: 'Is there a sibling discount or multi-child tuition plan?', a: 'Yes. Vincollins Schools offers a tiered sibling discount scheme for families enrolling two or more children across our divisions, reaffirming our founding commitment to delivering affordable, world-class quality education in Lagos.' },
  { q: 'What transportation routes does the school bus service cover in Lagos?', a: 'Our air-conditioned, GPS-monitored bus fleet covers multiple designated residential routes across Lagos. Every bus is staffed with a vetted professional driver and a trained female child minder to ensure utmost safety and comfort.' },
  { q: 'Can parents schedule a physical tour of the campus before applying?', a: 'Absolutely. We host guided campus walkthroughs Monday through Friday between 9:00 AM and 2:00 PM. Parents can explore classrooms, laboratories, sports facilities, and meet our senior academic leadership.' },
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
          {img.alt} &middot; <span className="font-semibold text-accent">{img.category}</span>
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

export default function SchoolsPage() {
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

  const divisionsRef = useRef<HTMLDivElement>(null)
  const galleryRef = useRef<HTMLDivElement>(null)

  const scrollToDivisions = () => divisionsRef.current?.scrollIntoView({ behavior: 'smooth' })
  const scrollToGallery = () => galleryRef.current?.scrollIntoView({ behavior: 'smooth' })

  return (
    <main className="min-h-screen bg-background">
      {/* ═══════════════ HERO ═══════════════ */}
      <section className="relative flex min-h-[92vh] items-center overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src={getSrc('/images/hero-college.jpeg')}
            alt="Vincollins Schools campus view and educational quad"
            fill
            className="object-cover"
            priority
            onError={() => handleImageError('/images/hero-college.jpeg')}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/40" />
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
                <Building2 className="mr-1.5 h-3.5 w-3.5 fill-accent text-accent" />
                Vincollins Educational Ecosystem &middot; Lagos, Nigeria
              </Badge>
            </div>

            {/* bg-none cancels global h1 gradient override */}
            <h1 className="bg-none mb-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-7xl">
              Four Schools,
              <span className="block bg-gradient-to-r from-white via-accent to-secondary bg-clip-text text-transparent">
                One Standard of Excellence
              </span>
            </h1>

            <p className="mb-8 max-w-xl text-lg leading-8 text-white/80 sm:text-xl">
              From our tender Creche through to our pre-university College, Vincollins Schools provides
              affordable, world-class education rooted in innovation, academic mastery, and noble character.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Button
                onClick={scrollToDivisions}
                className="group cursor-pointer rounded-xl bg-primary px-8 py-6 text-base font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30"
              >
                Explore Academic Divisions
                <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
              <Button
                variant="outline"
                onClick={scrollToGallery}
                className="cursor-pointer rounded-xl border-white/30 bg-white/10 px-8 py-6 text-base font-bold text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 hover:text-white"
              >
                <Play className="mr-2 h-4 w-4" />
                Campus Gallery
              </Button>
            </div>

            <div className="mt-12 flex flex-wrap gap-8 border-t border-white/10 pt-8">
              {[
                { value: '4 Major', label: 'Academic Divisions' },
                { value: '100%', label: 'National Exam Pass' },
                { value: '1:10', label: 'Average Staff-Pupil Ratio' },
                { value: 'Est. 2019', label: 'Legacy of Excellence' },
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

      {/* ═══════════════ PROPRIETRESS / ECOSYSTEM OVERVIEW ═══════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-muted/70 to-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div>
              <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                A Unified Continuum of Learning
              </Badge>
              <h2 className="mb-6 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                A Complete Educational Journey from <span className="text-primary">Infancy to University</span>
              </h2>
              <p className="mb-6 text-base leading-8 text-muted-foreground">
                Founded by <strong>Mrs. Joy Adaobi Nnoli</strong> in 2019, Vincollins Schools was established
                on the conviction that quality, future-ready education should be accessible, values-anchored, and
                globally competitive.
              </p>
              <p className="mb-8 text-base leading-8 text-muted-foreground">
                Our purpose-built campus in Lagos unites four specialized learning divisions under one cohesive
                academic philosophy. Whether laying sensory motor foundations in Playgroup or mastering organic chemistry
                and Python algorithms in College, every learner is known, cherished, and challenged to achieve distinction.
              </p>
              <div className="grid grid-cols-2 gap-4">
                {['Seamless Inter-Division Pathway', 'British & Nigerian Dual Curriculum', 'Integrated Financial Literacy', 'Safe, Modern Secured Campus'].map((item) => (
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
                  alt="Vincollins primary classroom"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-primary.jpg')}
                />
              </div>
              <div className="relative mt-8 h-64 overflow-hidden rounded-2xl shadow-soft sm:h-80">
                <Image
                  src={getSrc('/images/hero-college.jpeg')}
                  alt="Vincollins science laboratory"
                  fill
                  className="object-cover"
                  onError={() => handleImageError('/images/hero-college.jpeg')}
                />
              </div>
              <div className="absolute -bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-2xl border bg-card px-6 py-4 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <GraduationCap className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">Ages 0 to 17+</p>
                    <p className="text-xs text-muted-foreground">Continuous Development</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ═══════════════ THE 4 ACADEMIC DIVISIONS ═══════════════ */}
      <section ref={divisionsRef} className="relative scroll-mt-24 bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
              Academic Divisions
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Explore Our <span className="text-secondary">Four Learning Schools</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Each division is staffed by specialized educators and housed in purpose-built environments
              tailored to the cognitive and emotional needs of every developmental milestone.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            {divisions.map((div) => (
              <Card
                key={div.id}
                className="group overflow-hidden rounded-3xl border bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg"
              >
                <div className="relative h-64 w-full overflow-hidden bg-muted sm:h-72">
                  <Image
                    src={getSrc(div.image)}
                    alt={div.title}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={() => handleImageError(div.image)}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                    <div>
                      <Badge className="mb-1 border-white/20 bg-white/20 text-xs font-semibold text-white backdrop-blur-md">
                        {div.badge}
                      </Badge>
                      <h3 className="text-2xl font-bold text-white">{div.title}</h3>
                      <p className="text-xs font-medium text-white/80">{div.ageRange}</p>
                    </div>
                  </div>
                </div>

                <CardContent className="p-6 sm:p-8">
                  <p className="mb-4 text-sm font-semibold text-primary">{div.curriculum}</p>
                  <p className="mb-6 text-sm leading-7 text-muted-foreground">{div.tagline}</p>

                  <div className="mb-8 space-y-2.5">
                    {div.highlights.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-foreground/80 sm:text-sm">
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t pt-6">
                    <Link href={`/academics/${div.slug}`} className="no-underline w-full">
                      <Button className={`w-full cursor-pointer justify-between rounded-xl px-6 py-5 text-sm font-bold ${div.btnColor}`}>
                        <span>Explore {div.title}</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      {/* ═══════════════ GALLERY (GRID / TABLE TOGGLE + LIGHTBOX) ═══════════════ */}
      <section ref={galleryRef} className="relative scroll-mt-24 bg-muted/40 py-20 lg:py-28">
        <div className="absolute inset-0 hero-grid-pattern opacity-[0.04] dark:opacity-[0.08]" />
        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center lg:mb-16">
            <Badge className="mb-4 border border-primary/10 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              <ZoomIn className="mr-1.5 h-3.5 w-3.5" />
              Campus Visual Journey
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Life Across <span className="text-primary">Vincollins Campuses</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Experience the energy, focus, and camaraderie that define our classrooms, laboratories, sports grounds, and performance halls.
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

      {/* ═══════════════ CAMPUS FACILITIES & PURPOSE-BUILT INFRASTRUCTURE ═══════════════ */}
      <section className="relative overflow-hidden bg-background py-20 lg:py-28">
        <Container className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Campus Infrastructure
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              World-Class <span className="text-primary">Facilities &amp; Studios</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Every facility at Vincollins is built to international safety, pedagogical, and technological standards
              to stimulate critical thinking, physical vitality, and artistic expression.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {campusFacilities.map((fac) => {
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

      {/* ═══════════════ SAFETY, SECURITY & HEALTH PROTOCOLS ═══════════════ */}
      <section className="relative overflow-hidden bg-muted py-20 lg:py-28">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-secondary/10 blur-3xl pointer-events-none" />

        <Container className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl text-center">
            <Badge className="mb-4 border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
              Child Protection &amp; Safety
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              An Uncompromising <span className="text-secondary">Safety Standard</span>
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              Parents entrust us with their greatest treasures. We maintain stringent physical, digital, and clinical
              protocols to ensure every child learns in an environment of total peace of mind.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {safetyProtocols.map((sp) => {
              const Icon = sp.icon
              return (
                <Card
                  key={sp.title}
                  className="rounded-2xl border bg-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg"
                >
                  <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mb-2 text-base font-bold text-foreground">{sp.title}</h3>
                  <p className="text-xs leading-6 text-muted-foreground sm:text-sm">{sp.description}</p>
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
              Campus Admissions FAQ
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Frequently Asked Questions
            </h2>
            <p className="text-muted-foreground">Key insights regarding enrollment across our four divisions and campus operations.</p>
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
            Begin Your Child&apos;s Vincollins Journey
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-lg leading-8 text-white/80">
            Admissions for Creche, Nursery, Primary, and College for the upcoming academic session are open.
            Schedule a personalized campus tour or apply online today.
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
                Contact Admissions Office
              </Button>
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-white/80">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4" />
              <span>+234 (0) 803 123 4567</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              <span>vincollins@gmail.com</span>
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
              <span className="font-semibold text-foreground">Schools &amp; Campuses</span>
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
              {['playgroup', 'nursery', 'primary', 'college'].map((slug) => (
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