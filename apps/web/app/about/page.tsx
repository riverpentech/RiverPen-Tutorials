import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Compass, Layers } from 'lucide-react';
import { BlurFade } from '@/components/ui/blur-fade';
import { BorderBeam } from '@/components/ui/border-beam';
import { NumberTicker } from '@/components/ui/number-ticker';
import { Meteors } from '@/components/ui/meteors';
import Navbar from '@/components/home/Nav';

export const metadata: Metadata = {
  title: 'About | RiverPen Tutorials',
  description:
    'Learn why RiverPen Tutorials is built for deep understanding, structured learning, and deliberate practice.',
};

interface PillarProps {
  number: string;
  title: string;
  text: string;
  icon: 'book' | 'compass' | 'layers';
}

const pillars: PillarProps[] = [
  {
    number: '01',
    title: 'Clarity First',
    text: 'Complex ideas, thoughtfully untangled. We start with the fundamentals and make every explanation worth your attention.',
    icon: 'book',
  },
  {
    number: '02',
    title: 'Guided Depth',
    text: 'A clear path from the first principle to the bigger picture, so you always know what you’re learning and why.',
    icon: 'compass',
  },
  {
    number: '03',
    title: 'Built to Apply',
    text: 'Knowledge becomes yours when you use it. Deliberate practice helps turn understanding into lasting capability.',
    icon: 'layers',
  },
];

const iconMap = {
  book: BookOpen,
  compass: Compass,
  layers: Layers,
};

function Pillar({ number, title, text, icon }: PillarProps) {
  const Icon = iconMap[icon];

  return (
    <BlurFade delay={Number(number) * 0.08}>
      <div className="group relative grid grid-cols-1 md:grid-cols-12 items-start gap-6 border-t border-[var(--border)] py-10 lg:py-14 transition-colors hover:bg-[var(--surface-elevated)]/60 px-4 sm:px-6 rounded-[var(--radius-lg)]">
        <div className="md:col-span-2 flex items-center gap-3 font-mono text-sm text-[var(--brand-amber)]">
          <span>{number}</span>
          <span className="h-px w-8 bg-[var(--border)] group-hover:w-12 group-hover:bg-[var(--brand-blue)] transition-all" />
        </div>

        <div className="md:col-span-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-[var(--brand-blue)]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-2xl lg:text-3xl font-bold tracking-tight">{title}</h3>
        </div>

        <p className="md:col-span-6 text-base lg:text-lg leading-relaxed text-[var(--foreground-muted)]">
          {text}
        </p>
      </div>
    </BlurFade>
  );
}

export default function AboutPage() {
  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-background text-[var(--foreground)] font-sans selection:bg-[var(--brand-blue)] selection:text-white">
      <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
        <Navbar />
      </Suspense>

      <section
        className="relative mx-auto flex min-h-[82vh] w-full max-w-[1600px] flex-col justify-between px-6 py-16 sm:px-10 lg:px-16 xl:px-24"
        aria-labelledby="hero-title"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Meteors number={18} />
        </div>

        <div className="relative z-10 my-auto space-y-8">
          <BlurFade delay={0.1}>
            <h1
              id="hero-title"
              className="font-bold leading-[1.03] tracking-tight text-[clamp(3rem,7.2vw,7.25rem)]"
            >
              Built for deep{' '}
              <span className="text-[var(--brand-blue)]">
                understanding<span className="text-[var(--brand-amber)]">.</span>
              </span>
            </h1>
          </BlurFade>

          <BlurFade delay={0.2}>
            <div className="flex flex-col justify-between gap-8 pt-4 md:flex-row md:items-end">
              <p className="max-w-2xl text-lg leading-relaxed text-[var(--foreground-muted)] sm:text-xl">
                Learning should change what you can do. We create a clearer way to
                understand, practice, and move forward with confidence.
              </p>
            </div>
          </BlurFade>
        </div>
      </section>

      {/* 2. Manifesto / Philosophy */}
      <section
        className="mx-auto w-full max-w-[1600px] px-6 py-24 sm:px-10 lg:px-16 lg:py-36 xl:px-24"
        aria-labelledby="why-title"
      >
        <div className="mb-14 flex items-center justify-between border-b border-[var(--border)] pb-4 font-mono text-xs tracking-widest text-[var(--foreground-muted)]">
          <span className="flex items-center gap-3"></span>
          <span>01 / PHILOSOPHY</span>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <BlurFade>
              <h2
                id="why-title"
                className="lg:sticky lg:top-24 font-bold leading-[1.04] tracking-tight text-[clamp(2.75rem,5vw,5rem)]"
              >
                Why
                <br />
                RiverPen Tutorials
                <br />
                <span className="text-[var(--brand-blue)]">exists.</span>
              </h2>
            </BlurFade>
          </div>

          <div className="space-y-8 lg:col-span-7">
            <BlurFade>
              <div className="space-y-6 text-lg leading-relaxed text-[var(--foreground-muted)] sm:text-xl">
                <p className="text-2xl font-semibold leading-snug text-[var(--foreground)] sm:text-3xl">
                  The internet has more tutorials than ever.{' '}
                  <span className="text-[var(--brand-amber)]">
                    Understanding shouldn&apos;t be the hard part.
                  </span>
                </p>
                <p>
                  We know what it feels like to jump between videos, collect half-answers, and wonder if you&apos;re
                  actually getting anywhere. More content isn&apos;t the answer. A better way through it is.
                </p>
                <p>
                  RT brings structure to the noise: clear learning paths, first-principles explanations, and the
                  space to put ideas into practice. Because real progress isn&apos;t about getting through a lesson.
                  It&apos;s about making it make sense.
                </p>
              </div>
            </BlurFade>

            <BlurFade delay={0.1}>
              <div className="relative flex items-center gap-5 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-elevated)] p-8">
                <BorderBeam colorFrom="#2b7fff" colorTo="#f6a712" />
                <div>
                  <span className="block font-mono text-xs tracking-widest text-[var(--brand-amber)]">
                    THE RT PRINCIPLE
                  </span>
                  <p className="mt-1 text-xl font-medium text-[var(--foreground)]">
                    Learn it. Understand it. <strong className="text-[var(--brand-blue)]">Make it yours.</strong>
                  </p>
                </div>
              </div>
            </BlurFade>
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--surface-elevated)]/50" aria-label="Our approach to learning">
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 divide-y divide-[var(--border)] px-6 sm:px-10 md:grid-cols-3 md:divide-x md:divide-y-0 lg:px-16 xl:px-24">
          <div className="py-14 md:pr-10 lg:py-20">
            <span className="block font-bold tracking-tight text-[clamp(3.25rem,5.5vw,5.5rem)] leading-none">
              <NumberTicker value={100} className="text-[var(--foreground)]" />
              <span className="text-[var(--brand-blue)]">%</span>
            </span>
            <span className="mt-4 block font-mono text-xs tracking-widest text-[var(--brand-amber)]">
              STRUCTURED CURRICULA
            </span>
            <p className="mt-2 text-base text-[var(--foreground-muted)]">
              A little more direction.
              <br />A lot more momentum.
            </p>
          </div>

          <div className="py-14 md:px-10 lg:py-20">
            <span className="block font-bold tracking-tight text-[clamp(3.25rem,5.5vw,5.5rem)] leading-none">
              <NumberTicker value={0} className="text-[var(--foreground)]" />
              <span className="text-[var(--brand-amber)]">.</span>
            </span>
            <span className="mt-4 block font-mono text-xs tracking-widest text-[var(--brand-amber)]">
              FILLER CONTENT
            </span>
            <p className="mt-2 text-base text-[var(--foreground-muted)]">
              Just the things that matter,
              <br />
              explained with care.
            </p>
          </div>

          <div className="py-14 md:pl-10 lg:py-20">
            <span className="block font-bold tracking-tight text-[clamp(3.25rem,5.5vw,5.5rem)] leading-none">
              <NumberTicker value={24} className="text-[var(--foreground)]" />
              <span className="text-[var(--brand-amber)]">/</span>7
            </span>
            <span className="mt-4 block font-mono text-xs tracking-widest text-[var(--brand-amber)]">
              SELF-PACED LEARNING
            </span>
            <p className="mt-2 text-base text-[var(--foreground-muted)]">
              Your pace. Your schedule.
              <br />
              Your kind of progress.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Three Pillars & Closing CTA */}
      <section
        className="mx-auto w-full max-w-[1600px] px-6 py-24 sm:px-10 lg:px-16 lg:py-36 xl:px-24"
        aria-labelledby="pillars-title"
      >
        <div className="mb-14 flex items-center justify-between border-b border-[var(--border)] pb-4 font-mono text-xs tracking-widest text-[var(--foreground-muted)]">
          <span className="flex items-center gap-3"></span>
          <span>02 / OUR APPROACH</span>
        </div>

        <div className="mb-16 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h2
            id="pillars-title"
            className="font-bold leading-[1.04] tracking-tight text-[clamp(2.75rem,5vw,5rem)]"
          >
            Good learning
            <br />
            is <span className="text-[var(--brand-blue)]">intentional.</span>
          </h2>
          <p className="max-w-md text-lg text-[var(--foreground-muted)]">
            Three simple ideas shape everything we make. No shortcuts, no noise, just a better foundation for what comes
            next.
          </p>
        </div>

        <div className="border-b border-[var(--border)]">
          {pillars.map((pillar) => (
            <Pillar key={pillar.number} {...pillar} />
          ))}
        </div>

        {/* Closing Statement */}
        <div className="mt-24 flex flex-col justify-between gap-10 lg:mt-32 lg:flex-row lg:items-end">
          <div>
            <h2 className="mt-4 font-bold leading-[1.04] tracking-tight text-[clamp(2.5rem,5vw,4.75rem)]">
              Curiosity brought
              <br />
              you here. <span className="text-[var(--brand-blue)]">Keep going.</span>
            </h2>
          </div>

          <Link
            href="/dashboard"
            className="group inline-flex w-fit items-center gap-3 rounded-[var(--radius-pill)] bg-[var(--brand-blue)] px-8 py-4 text-base font-semibold text-[var(--primary-foreground)] shadow-[var(--glow-blue)] transition-all hover:bg-[var(--brand-blue-soft)]"
          >
            Explore Tutorials
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-20 flex items-center justify-between border-t border-[var(--border)] pt-6 font-mono text-xs tracking-widest text-[var(--foreground-muted)]">
          <span>RIVERPEN TUTORIALS</span>
          <span>
            BETTER WAY TO BE SELF-TAUGHT
          </span>
        </div>
      </section>
    </main>
  );
}
