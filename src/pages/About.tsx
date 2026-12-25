import { useEffect, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import Reveal from '../components/Reveal';
import Footer from '../components/Footer';
import { navigate } from '../lib/router';
import { scrollToSection, scrollToTop } from '../lib/scroll';

const WHATSAPP = "https://wa.me/917610949115?text=Hi%2C%20I%27d%20like%20to%20order%20vegetables";

const STATS = [
  ['25+', 'Years, same shop'],
  ['1', 'Dukaan, no branches'],
  ['15+', 'Fresh varieties daily'],
  ['1 hr', 'Doorstep delivery']
];

const VALUES = [
  {
    icon: '🌿',
    title: 'Taazi sabzi, har subah',
    body: 'Sabzi mandi se subah 4 baje uthti hai, quality check hoti hai, aur usi din aapke ghar tak pahunchti hai.'
  },
  {
    icon: '🏪',
    title: 'Ek hi jagah dukaan',
    body: 'Na franchise, na cloud kitchen. 25+ saal se wahi ek dukaan, wahi ek parivaar — aapke mohalle mein.'
  },
  {
    icon: '🤝',
    title: 'Seedha kisan se',
    body: 'Local growers ke saath purana rishta hai, isliye sabzi khush-boo wali aur daam seedha, bina bichauliye ke.'
  },
  {
    icon: '⚖️',
    title: 'Napa-tola hisaab',
    body: 'Jitna chahiye utna hi — 200 g adrak se 5 kg tamatar tak. Har gram sahi, har bill saaf.'
  }
];

const TIMELINE = [
  { year: 'Shuruaat', title: 'Ek chhoti si dukaan', body: 'Mohalle ke kone par ek basket aur bahut saara bharosa — bas wahi se shuruaat hui.' },
  { year: 'Rishta', title: 'Kisano ka apna bazaar', body: 'Aas-paas ke kisanon se seedha laane lage, taazgi badhi aur daam kam hue.' },
  { year: 'Badlaav', title: 'Ghar tak sabzi', body: 'Phone aur WhatsApp par order aane lage — ab delivery bhi hum khud karte hain.' },
  { year: 'Aaj', title: 'Wahi dukaan, naya andaz', body: '25+ saal baad bhi wahi jagah, wahi naam — bas ab online bhi aapke saath.' }
];

export default function AboutPage() {
  const heroRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '-16%']);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  useEffect(() => {
    document.title = 'About us — Bagwan Sabji Bhandaar';
    return () => {
      document.title = 'Bagwan Sabji Bhandaar — Fresh Sabzi, Seedha Aapke Ghar';
    };
  }, []);

  const goHome = (event: React.MouseEvent<HTMLAnchorElement>, section?: string) => {
    event.preventDefault();
    navigate('/');
    if (section) {
      window.setTimeout(() => scrollToSection(section), 160);
    } else {
      scrollToTop();
    }
  };

  return (
    <div className="relative min-h-screen bg-[var(--paper)]">
      {/* Top bar */}
      <header className="absolute inset-x-0 top-0 z-40 px-4 pt-4 sm:px-8 sm:pt-5">
        <nav className="glass mx-auto flex max-w-[1240px] items-center justify-between gap-2 rounded-full px-3 py-2.5 text-white sm:px-4">
          <a href="#/" onClick={event => goHome(event)} className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white p-1 sm:h-14 sm:w-14">
              <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar logo" className="h-full w-full object-contain" />
            </span>
            <span className="min-w-0 leading-none">
              <span className="font-display block text-[12px] font-bold leading-[1.05] tracking-tight sm:truncate sm:text-[14px] sm:leading-none">Bagwan Sabji Bhandaar</span>
              <span className="mt-0.5 hidden text-[9px] uppercase tracking-[0.2em] text-white/45 sm:block">
                Fresh Sabzi, Seedha Aapke Ghar
              </span>
            </span>
          </a>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-[var(--lime)]/30 bg-[var(--lime)]/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--lime)] sm:inline-flex">
              About us
            </span>
            <a
              href="#/"
              onClick={event => goHome(event)}
              className="rounded-full bg-[var(--lime)] px-3.5 py-2 text-[11.5px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f] sm:px-4 sm:text-[12px]"
            >
              Back to shop
            </a>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section ref={heroRef} className="stage grain relative isolate overflow-hidden px-5 pb-20 pt-32 text-white sm:px-8 sm:pt-40">
        <div className="aurora aurora-a -left-[10%] top-[-20%]" />
        <div className="aurora aurora-b right-[-16%] top-[10%] opacity-50" />
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" />

        <motion.div
          style={reduced ? undefined : { y: copyY, opacity: copyOpacity }}
          className="relative z-10 mx-auto max-w-[1000px] text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--lime)]/25 bg-[var(--lime)]/[0.08] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--lime)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--lime)]" />
            25+ years · One shop · Same trust
          </span>

          <h1
            className="font-display mt-7 text-[clamp(2.6rem,7vw,5.2rem)] font-black"
            style={{ fontFamily: "'Poppins', system-ui, sans-serif" }}
          >
            <span className="block">25+ saal se,</span>
            <span className="block text-gradient">ek hi jagah dukaan.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-[620px] text-[16px] leading-relaxed text-white/60 sm:text-[17px]">
            Sabse acchi, sabse taazi sabzi — Bagwan Sabji Bhandaar. Wahi dukaan, wahi parivaar,
            wahi vaada: izzat se tola, pyaar se diya.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#/"
              onClick={event => goHome(event, 'shop')}
              className="sheen rounded-full bg-[var(--lime)] px-7 py-3.5 text-[14px] font-bold text-[var(--leaf-900)] shadow-[0_20px_60px_-24px_rgba(200,247,81,0.9)] transition hover:bg-[#d6ff6f]"
            >
              Order today’s sabzi →
            </a>
            <a
              href="tel:+917610949115"
              className="rounded-full border border-white/15 bg-white/[0.05] px-7 py-3.5 text-[14px] font-semibold text-white/80 backdrop-blur transition hover:text-white"
            >
              📞 +91 76109 49115
            </a>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="relative z-10 mx-auto mt-16 grid max-w-[1000px] grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map(([value, label], index) => (
            <Reveal key={label} delay={index * 0.06}>
              <div className="rounded-3xl border border-white/10 bg-white/[0.04] px-4 py-5 text-center backdrop-blur">
                <p className="font-display text-3xl font-black text-[var(--lime)]">{value}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-white/40">{label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Story */}
      <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <span className="inline-flex rounded-full border border-[var(--leaf-900)]/10 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--leaf-600)]">
              Our story
            </span>
            <h2 className="font-display mt-4 text-[clamp(2rem,4.4vw,3.2rem)] font-black leading-[0.98] text-[var(--leaf-900)]">
              Ek hi dukaan.
              <br />
              <span className="text-gradient-dark">Ek hi vaada.</span>
            </h2>
            <div className="mt-7 grid grid-cols-2 gap-2.5">
              {['25+ साल का भरोसा', 'रोज़ सुबह ताज़ी सब्ज़ी', 'सही तोल, सही दाम', 'अपने मोहल्ले की दुकान'].map(chip => (
                <span
                  key={chip}
                  className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white px-3 py-2.5 text-[12px] font-semibold text-[var(--leaf-900)]/70"
                >
                  {chip}
                </span>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="space-y-4 text-[15px] leading-relaxed text-[var(--ink)]/65">
              <p>
                <strong className="font-semibold text-[var(--leaf-900)]">25+ saal pehle</strong> mohalle ke ek chhote
                kone par humne ek basket rakh kar dukaan shuru ki thi. Na koi bada signboard, na koi
                advertisement — bas taazi sabzi aur logon ka bharosa.
              </p>
              <p>
                Aaj bhi <strong className="font-semibold text-[var(--leaf-900)]">wahi ek jagah dukaan hai</strong>.
                Humne chain nahi banayi, franchise nahi kholi — kyunki hamara kaam sirf sabzi bechna nahi,
                aapke ghar ke khane ka dhyan rakhna hai.
              </p>
              <p>
                Har subah sabzi mandi se <strong className="font-semibold text-[var(--leaf-900)]">sabse acchi taazi sabzi</strong>{' '}
                chun kar laayi jaati hai. Kisanon se seedha rishta hai, isliye daam bhi sahi aur quality bhi
                waisi hi jaisi ghar ke liye chahiye.
              </p>
              <p>
                Ab wahi dukaan online bhi hai — aap weigh karke order kar sakte hain, aur ghar par delivery hoti hai.
                Bharosa wahi, tareeqa naya.
              </p>

              <div className="mt-6 flex items-center gap-4 rounded-3xl border border-[var(--leaf-900)]/8 bg-white p-5">
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[var(--cream)] p-2">
                  <img src="/brand/logo.webp" alt="" className="h-full w-full object-contain" />
                </span>
                <div>
                  <p className="font-display text-[15px] font-bold text-[var(--leaf-900)]">
                    Bagwan Sabji Bhandaar
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--ink)]/50">
                    “Fresh Sabzi, Seedha Aapke Ghar” — 25+ saal se.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Values */}
      <section className="border-y border-[var(--leaf-900)]/8 bg-[var(--cream)] px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-[1240px]">
          <Reveal className="max-w-[560px]">
            <span className="inline-flex rounded-full border border-[var(--leaf-900)]/10 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--leaf-600)]">
              Why people keep coming back
            </span>
            <h2 className="font-display mt-4 text-[clamp(1.9rem,4.2vw,3rem)] font-black text-[var(--leaf-900)]">
              Sabzi waisi, jaisi ghar ke liye chahiye.
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((value, index) => (
              <Reveal key={value.title} delay={index * 0.07}>
                <div className="h-full rounded-[26px] border border-[var(--leaf-900)]/8 bg-white p-5">
                  <span className="text-2xl">{value.icon}</span>
                  <h3 className="font-display mt-4 text-[15px] font-bold text-[var(--leaf-900)]">{value.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink)]/55">{value.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
        <Reveal className="max-w-[560px]">
          <span className="inline-flex rounded-full border border-[var(--leaf-900)]/10 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--leaf-600)]">
            Safar
          </span>
          <h2 className="font-display mt-4 text-[clamp(1.9rem,4.2vw,3rem)] font-black text-[var(--leaf-900)]">
            25+ saal, ek hi safar.
          </h2>
        </Reveal>

        <div className="mt-10 grid gap-3 md:grid-cols-4">
          {TIMELINE.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.08}>
              <div className="relative h-full rounded-[26px] bg-[var(--leaf-900)] p-5 text-white">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--lime)]">
                  {step.year}
                </span>
                <h3 className="font-display mt-3 text-[16px] font-bold">{step.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-white/50">{step.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1240px] px-5 pb-20 sm:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-[var(--leaf-700)] to-[var(--leaf-900)] px-6 py-14 text-center text-white sm:px-12">
            <div className="aurora aurora-c left-[10%] top-[-30%] opacity-30" />
            <div className="relative">
              <h2 className="font-display text-[clamp(1.8rem,4.2vw,3rem)] font-black">
                Aaj ki taazi sabzi,
                <br />
                <span className="text-gradient">seedha aapke ghar.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-[440px] text-[14px] leading-relaxed text-white/50">
                Order online ya WhatsApp par — taazi sabzi usi din aapke ghar.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <a
                  href="#/"
                  onClick={event => goHome(event, 'shop')}
                  className="sheen rounded-full bg-[var(--lime)] px-7 py-3.5 text-[13px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f]"
                >
                  Shop fresh sabzi
                </a>
                <a
                  href={WHATSAPP}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/15 bg-white/[0.05] px-7 py-3.5 text-[13px] font-semibold text-white/80 backdrop-blur transition hover:text-white"
                >
                  💬 WhatsApp the shop
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <Footer />
    </div>
  );
}
