import { navigate } from '../lib/router';

const ADDRESS = 'A-95, Shop No. 5, Vijay Nagar, Kartarpur, Gopal Pura Mode, Jaipur, Rajasthan 302006';
const SHOP_LAT = 26.8878251;
const SHOP_LNG = 75.7860398;
const WHATSAPP = "https://wa.me/917610949115?text=Hi%2C%20I%27d%20like%20to%20order%20vegetables";
const MAP_EMBED = `https://www.google.com/maps?q=${SHOP_LAT},${SHOP_LNG}&z=17&hl=en&output=embed`;
const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${SHOP_LAT},${SHOP_LNG}`;

const SHOP_LINKS: [string, string][] = [
  ['Fresh arrivals', '#arrivals'],
  ['All vegetables', '#shop'],
  ['Fresh fruits', '#fruits'],
  ['Weekly baskets', '#baskets'],
  ['Season’s fresh picks', '#seasonal-picks']
];

const COMPANY_LINKS: [string, string][] = [
  ['About us', '#/about'],
  ['Why choose us', '#why-us'],
  ['Customer reviews', '#reviews'],
  ['Contact', '#contact']
];

export default function Footer() {
  const goAbout = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    navigate('/about');
  };

  return (
    <footer className="relative overflow-hidden bg-[var(--leaf-900)] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="aurora aurora-c left-[4%] top-[-40%] opacity-20" />
        <div className="aurora aurora-a right-[-10%] bottom-[-40%] opacity-15" />
      </div>

      <div className="relative mx-auto max-w-[1240px] px-4 pb-8 pt-12 sm:px-8 sm:pt-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.35fr_0.7fr_0.7fr_1fr]">
          {/* Brand */}
          <div>
            <a href="#top" className="flex items-center gap-3">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white p-1.5 shadow-[0_10px_30px_-12px_rgba(200,247,81,0.6)] sm:h-20 sm:w-20">
                <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar logo" className="h-full w-full object-contain" />
              </span>
              <span className="min-w-0 leading-none">
                <span className="font-display block text-[18px] font-bold tracking-tight text-white sm:text-[22px]">
                  Bagwan Sabji Bhandaar
                </span>
                <span className="mt-1.5 block text-[10px] uppercase tracking-[0.2em] text-[var(--lime)]/80">
                  Fresh Sabzi, Seedha Aapke Ghar
                </span>
              </span>
            </a>
            <p className="mt-5 max-w-[320px] text-[13px] leading-relaxed text-white/55">
              25+ saal se ek hi jagah dukaan — sabse acchi, sabse taazi sabzi, aapke ghar tak.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['🌿 100% Fresh', '✅ Best Quality', '🤝 Local Trust'].map(badge => (
                <span
                  key={badge}
                  className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/70"
                >
                  {badge}
                </span>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href={WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[var(--lime)] px-5 py-2.5 text-[12px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f]"
              >
                💬 Order on WhatsApp
              </a>
              <a
                href="tel:+917610949115"
                className="rounded-full border border-white/15 bg-white/[0.05] px-5 py-2.5 text-[12px] font-semibold text-white/80 transition hover:bg-white/[0.12] hover:text-white"
              >
                📞 Call the shop
              </a>
            </div>
          </div>

          {/* Shop */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/40">Shop</h4>
            <ul className="mt-4 space-y-2.5 text-[13px] text-white/65">
              {SHOP_LINKS.map(([label, href]) => (
                <li key={label}>
                  <a href={href} className="transition-colors hover:text-[var(--lime)]">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/40">Company</h4>
            <ul className="mt-4 space-y-2.5 text-[13px] text-white/65">
              {COMPANY_LINKS.map(([label, href]) =>
                href === '#/about' ? (
                  <li key={label}>
                    <a
                      href="#/about"
                      onClick={goAbout}
                      className="font-semibold text-[var(--lime)] transition-colors hover:text-white"
                    >
                      {label} →
                    </a>
                  </li>
                ) : (
                  <li key={label}>
                    <a href={href} className="transition-colors hover:text-[var(--lime)]">
                      {label}
                    </a>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* Visit */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/40">Visit the shop</h4>
            <ul className="mt-4 space-y-3 text-[13px] leading-relaxed text-white/65">
              <li className="flex gap-2">
                <span aria-hidden="true">📍</span>
                <span>{ADDRESS}</span>
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">🕒</span>
                <span>Mon–Sat · 7:00 am – 8:00 pm</span>
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">📞</span>
                <a href="tel:+917610949115" className="font-semibold text-white hover:text-[var(--lime)]">
                  +91 76109 49115
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Map + address */}
        <div className="mt-12 grid overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.04] lg:grid-cols-[1fr_1.2fr]">
          <div className="flex flex-col justify-center gap-3 p-6 sm:p-8">
            <span className="inline-flex w-fit rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--lime)]">
              Find us on the map
            </span>
            <h3 className="font-display text-[22px] font-bold leading-tight text-white sm:text-[26px]">
              Come say hello at the shop
            </h3>
            <p className="text-[13px] leading-relaxed text-white/60">
              {ADDRESS}
            </p>
            <p className="text-[12px] leading-relaxed text-white/40">
              A-95, Shop No. 5, Vijay Nagar, Kartarpur, Gopal Pura Mode.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a
                href={MAP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[var(--lime)] px-5 py-2.5 text-[12px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f]"
              >
                🗺️ Get directions
              </a>
              <a
                href={WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-white/15 bg-white/[0.05] px-5 py-2.5 text-[12px] font-semibold text-white/80 transition hover:bg-white/[0.12] hover:text-white"
              >
                💬 WhatsApp the shop
              </a>
            </div>
          </div>
          <div className="min-h-[260px] border-t border-white/10 lg:min-h-[300px] lg:border-l lg:border-t-0">
            <iframe
              title="Bagwan Sabji Bhandaar location map on Google Maps"
              src={MAP_EMBED}
              className="h-full min-h-[300px] w-full"
              style={{ border: 0 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-center sm:flex-row sm:text-left">
          <p className="text-[12px] text-white/40">
            © {new Date().getFullYear()} Bagwan Sabji Bhandaar. All rights reserved.
          </p>
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/35">
            Fresh Sabzi, Seedha Aapke Ghar
          </p>
        </div>
      </div>
    </footer>
  );
}
