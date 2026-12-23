/**
 * Hand-drawn vector scenes for the story. Every scene is built from separate
 * depth layers (`data-layer`) so the scroll timeline can move them at
 * different speeds and create real parallax depth.
 */

export function Leaf({ tone = '#4C9A63', className = '' }: { tone?: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <path
        d="M32 60C10 48 4 22 32 4c28 18 22 44 0 56Z"
        fill={tone}
        opacity="0.92"
      />
      <path d="M32 58V10" stroke="rgba(255,255,255,0.42)" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M32 22c6-4 10-8 12-12M32 32c6-3 11-7 13-10M32 42c5-3 9-6 11-9"
        stroke="rgba(255,255,255,0.3)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Scene 3 — the local Indian vegetable shop                          */
/* ------------------------------------------------------------------ */

export function MarketScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 620" className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id="mkt-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7E6C6" />
          <stop offset="100%" stopColor="#EAD3AC" />
        </linearGradient>
        <linearGradient id="mkt-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C08A52" />
          <stop offset="100%" stopColor="#8E5F34" />
        </linearGradient>
        <linearGradient id="mkt-cloth" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3E8C3A" />
          <stop offset="50%" stopColor="#2F6B45" />
          <stop offset="100%" stopColor="#3E8C3A" />
        </linearGradient>
        <radialGradient id="mkt-sun" cx="0.5" cy="0.2" r="0.8">
          <stop offset="0%" stopColor="#FFF3CE" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFF3CE" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Back wall */}
      <g data-layer="0.14">
        <rect x="0" y="0" width="800" height="620" fill="url(#mkt-wall)" />
        <circle cx="620" cy="140" r="260" fill="url(#mkt-sun)" />
      </g>

      {/* Morning sun rays */}
      <g data-layer="0.2" opacity="0.35">
        {[0, 1, 2, 3].map(index => (
          <polygon
            key={index}
            points={`${560 + index * 40},0 ${700 + index * 30},0 ${470 + index * 55},620 ${380 + index * 55},620`}
            fill="#FFF8E2"
            opacity={0.32 - index * 0.05}
          />
        ))}
      </g>

      {/* Shelves with jars */}
      <g data-layer="0.24">
        <rect x="58" y="170" width="300" height="12" rx="5" fill="#B98750" />
        <rect x="58" y="300" width="300" height="12" rx="5" fill="#B98750" />
        {[0, 1, 2, 3, 4].map(index => (
          <g key={index}>
            <rect x={74 + index * 56} y={120 + (index % 2) * 6} width="34" height="50" rx="8" fill="#E9D6AF" stroke="#B98750" strokeWidth="2" />
            <rect x={80 + index * 56} y={132 + (index % 2) * 6} width="22" height="18" rx="4" fill="#D9A85C" opacity="0.7" />
          </g>
        ))}
        {[0, 1, 2, 3].map(index => (
          <g key={`b-${index}`}>
            <ellipse cx={96 + index * 70} cy={292} rx="26" ry="12" fill="#D9B279" />
            <rect x={70 + index * 70} y={262} width="52" height="30" rx="6" fill="#C9A575" stroke="#A87F4B" strokeWidth="2" />
          </g>
        ))}
      </g>

      {/* Awning */}
      <g data-layer="0.34">
        <rect x="0" y="0" width="800" height="66" fill="url(#mkt-cloth)" />
        {[...Array(9)].map((_, index) => (
          <path
            key={index}
            d={`M${index * 96} 66h96v22a48 20 0 0 1-96 0Z`}
            fill={index % 2 ? '#3E8C3A' : '#FBF3E2'}
          />
        ))}
        <rect x="0" y="60" width="800" height="6" fill="#24503A" opacity="0.35" />
      </g>

      {/* Shopkeeper */}
      <g data-layer="0.46">
        <ellipse cx="470" cy="470" rx="86" ry="22" fill="rgba(80,54,24,0.14)" />
        {/* body */}
        <path d="M410 330c0-34 27-58 60-58s60 24 60 58v70H410Z" fill="#F2F6EE" />
        <path d="M410 330c0-34 27-58 60-58s60 24 60 58v70H410Z" fill="#E3EBDD" opacity="0.5" />
        {/* apron */}
        <path d="M424 352h92v54h-92Z" fill="#3E8C3A" opacity="0.85" />
        {/* arms */}
        <path d="M412 336c-18 18-24 40-18 56l22 8" stroke="#D9A87C" strokeWidth="16" strokeLinecap="round" fill="none" />
        <path d="M528 336c20 16 26 38 20 54l-22 10" stroke="#D9A87C" strokeWidth="16" strokeLinecap="round" fill="none" />
        {/* head */}
        <circle cx="470" cy="242" r="40" fill="#E0AE82" />
        <path d="M430 236c0-24 18-40 40-40s40 16 40 40c0-8-40-16-80 0Z" fill="#3A2A20" />
        <circle cx="456" cy="242" r="3.4" fill="#241A14" />
        <circle cx="484" cy="242" r="3.4" fill="#241A14" />
        <path d="M458 262c7 7 16 7 23 0" stroke="#8A4B2A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <circle cx="446" cy="256" r="6" fill="#E9876B" opacity="0.35" />
        <circle cx="494" cy="256" r="6" fill="#E9876B" opacity="0.35" />
        {/* mullet hair */}
        <path d="M430 246c-4 16 0 26 6 30M510 246c4 16 0 26-6 30" stroke="#3A2A20" strokeWidth="6" strokeLinecap="round" fill="none" />
      </g>

      {/* Counter */}
      <g data-layer="0.58">
        <rect x="150" y="430" width="500" height="26" rx="10" fill="url(#mkt-wood)" />
        <rect x="150" y="456" width="500" height="120" fill="#A8713F" />
        <rect x="150" y="456" width="500" height="120" fill="#000" opacity="0.08" />
        {[0, 1, 2, 3].map(index => (
          <rect key={index} x={168 + index * 122} y={470} width="106" height="88" rx="8" fill="#BD844C" stroke="#8E5F34" strokeWidth="3" />
        ))}
      </g>

      {/* Crates of produce */}
      <g data-layer="0.66">
        {[0, 1, 2].map(crate => {
          const x = 182 + crate * 132;
          const colors = ['#D6432A', '#E4871F', '#3E8C3A'];
          return (
            <g key={crate}>
              <rect x={x} y={396} width="112" height="42" rx="6" fill="#B98750" stroke="#8E5F34" strokeWidth="3" />
              {[...Array(8)].map((_, index) => (
                <circle
                  key={index}
                  cx={x + 16 + (index % 4) * 27}
                  cy={386 + Math.floor(index / 4) * 12}
                  r="13"
                  fill={colors[(index + crate) % 3]}
                />
              ))}
            </g>
          );
        })}
      </g>

      {/* Weighing scale */}
      <g data-layer="0.72">
        <ellipse cx="640" cy="428" rx="52" ry="9" fill="rgba(60,40,18,0.16)" />
        <rect x="628" y="356" width="24" height="66" rx="6" fill="#B7BEC4" />
        <circle cx="640" cy="340" r="22" fill="#E8EDF0" stroke="#9AA4AC" strokeWidth="4" />
        <circle cx="640" cy="340" r="7" fill="#3E8C3A" />
        <rect x="600" y="316" width="80" height="14" rx="7" fill="#C9D2D8" />
        <rect x="606" y="300" width="68" height="18" rx="5" fill="#E8EDF0" stroke="#9AA4AC" strokeWidth="3" />
        {/* veg on the scale */}
        <circle cx="626" cy="292" r="11" fill="#D6432A" />
        <circle cx="646" cy="290" r="10" fill="#E4871F" />
        <circle cx="638" cy="278" r="9" fill="#3E8C3A" />
      </g>

      {/* Packed bag */}
      <g data-layer="0.8" opacity="0.95">
        <path d="M712 402h56l-8 74a10 10 0 0 1-10 9h-30a10 10 0 0 1-10-9Z" fill="#DFF3D6" />
        <path d="M722 402v-14a18 18 0 0 1 36 0v14" stroke="#7FB06A" strokeWidth="5" fill="none" />
        <circle cx="728" cy="414" r="8" fill="#3E8C3A" />
        <circle cx="746" cy="412" r="7" fill="#D6432A" />
        <circle cx="738" cy="428" r="6" fill="#E4871F" />
      </g>

      {/* Foreground shadow */}
      <g data-layer="0.92">
        <rect x="0" y="576" width="800" height="44" fill="#B98A52" opacity="0.25" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Scene 4 — the delivery journey                                     */
/* ------------------------------------------------------------------ */

export function DeliveryScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 900 620" className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id="del-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DCEFF6" />
          <stop offset="55%" stopColor="#F3F0DE" />
          <stop offset="100%" stopColor="#F8EFDA" />
        </linearGradient>
        <linearGradient id="del-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8C8B82" />
          <stop offset="100%" stopColor="#6E6D66" />
        </linearGradient>
      </defs>

      <rect width="900" height="620" fill="url(#del-sky)" />

      {/* Sun + clouds */}
      <g data-layer="0.1">
        <circle cx="710" cy="120" r="54" fill="#FFE6A6" />
        <circle cx="710" cy="120" r="80" fill="#FFE6A6" opacity="0.25" />
        <g fill="#FFFFFF" opacity="0.8">
          <ellipse cx="210" cy="120" rx="70" ry="24" />
          <ellipse cx="260" cy="106" rx="46" ry="20" />
          <ellipse cx="540" cy="88" rx="58" ry="18" />
        </g>
      </g>

      {/* Far houses */}
      <g data-layer="0.2">
        {[
          { x: 20, h: 150, w: 150, roof: '#C98A5E', wall: '#F2DFC3' },
          { x: 190, h: 120, w: 120, roof: '#B4703F', wall: '#EFD6B4' },
          { x: 330, h: 170, w: 130, roof: '#A85F44', wall: '#F6E6CC' }
        ].map((house, index) => (
          <g key={index}>
            <rect x={house.x} y={430 - house.h} width={house.w} height={house.h} fill={house.wall} />
            <polygon points={`${house.x - 12},${430 - house.h} ${house.x + house.w / 2},${430 - house.h - 46} ${house.x + house.w + 12},${430 - house.h}`} fill={house.roof} />
            <rect x={house.x + 22} y={330 - house.h / 3} width="30" height="34" fill="#8FB6C9" />
            <rect x={house.x + house.w - 54} y={345 - house.h / 3} width="30" height="34" fill="#8FB6C9" />
          </g>
        ))}
      </g>

      {/* Trees */}
      <g data-layer="0.28">
        {[70, 260, 620, 800].map((x, index) => (
          <g key={index}>
            <rect x={x - 6} y={392} width="12" height="42" fill="#8A6240" />
            <circle cx={x} cy={370} r={38 + (index % 2) * 8} fill="#4C9A63" />
            <circle cx={x - 22} cy={384} r="22" fill="#3E8C3A" />
            <circle cx={x + 22} cy={386} r="20" fill="#5CAB71" />
          </g>
        ))}
      </g>

      {/* Road */}
      <g data-layer="0.36">
        <path d="M-20 560C180 505 360 520 520 500s260-52 400-30v150H-20Z" fill="url(#del-road)" />
        <path
          d="M-20 560C180 505 360 520 520 500s260-52 400-30"
          stroke="#F7F3E4"
          strokeWidth="5"
          strokeDasharray="26 22"
          fill="none"
          opacity="0.85"
        />
        <path d="M-20 604C180 549 360 564 520 544s260-52 400-30v120H-20Z" fill="#5C7C48" opacity="0.35" />
      </g>

      {/* Destination pin */}
      <g data-pin data-layer="0.44">
        <g transform="translate(700 214)">
          <ellipse cx="0" cy="150" rx="34" ry="9" fill="rgba(60,40,18,0.22)" />
          <path d="M0 0c-26 0-46 20-46 45 0 33 46 82 46 82s46-49 46-82C46 20 26 0 0 0Z" fill="#2F6B45" />
          <circle cx="0" cy="44" r="17" fill="#C8F751" />
          <circle cx="0" cy="44" r="7" fill="#04120A" />
        </g>
      </g>

      {/* Delivery scooter (its own layer: GSAP drives it along the road) */}
      <g data-scooter data-layer="0.62">
        <g transform="translate(300 430)">
          <ellipse cx="0" cy="96" rx="76" ry="12" fill="rgba(40,30,10,0.22)" />
          {/* wheels */}
          <circle cx="-44" cy="74" r="26" fill="#2C2C2C" />
          <circle cx="-44" cy="74" r="11" fill="#B9BEC2" />
          <circle cx="46" cy="74" r="26" fill="#2C2C2C" />
          <circle cx="46" cy="74" r="11" fill="#B9BEC2" />
          {/* body */}
          <path d="M-58 58c0-14 10-24 24-24h34l18 24h24c8 0 14 6 14 14s-6 14-14 14h-72c-16 0-28-12-28-28Z" fill="#3E8C3A" />
          <path d="M-58 58c0-14 10-24 24-24h18v52h-14c-16 0-28-12-28-28Z" fill="#4C9A63" />
          {/* seat */}
          <rect x="-40" y="24" width="54" height="12" rx="6" fill="#2C3B2A" />
          {/* delivery box */}
          <rect x="-96" y="-16" width="76" height="60" rx="10" fill="#E7F7DA" stroke="#3E8C3A" strokeWidth="4" />
          <path d="M-96 4h76" stroke="#3E8C3A" strokeWidth="4" />
          <circle cx="-70" cy="18" r="8" fill="#D6432A" />
          <circle cx="-50" cy="18" r="7" fill="#E4871F" />
          {/* rider */}
          <circle cx="-8" cy="-34" r="16" fill="#D9A87C" />
          <path d="M-26 -30c0-12 8-20 18-20s18 8 18 20z" fill="#22331F" />
          <path d="M-24 -14h34l6 34h-46Z" fill="#F2F6EE" />
          {/* handlebar */}
          <path d="M32 34 44 6" stroke="#4A4A4A" strokeWidth="6" strokeLinecap="round" />
          <path d="M30 6h24" stroke="#4A4A4A" strokeWidth="6" strokeLinecap="round" />
        </g>
      </g>

      {/* Foreground shrubs */}
      <g data-layer="0.9">
        <circle cx="60" cy="600" r="42" fill="#3E8C3A" opacity="0.9" />
        <circle cx="120" cy="614" r="34" fill="#4C9A63" opacity="0.9" />
        <circle cx="850" cy="606" r="46" fill="#3E8C3A" opacity="0.9" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Scene 5 — freshness at home                                       */
/* ------------------------------------------------------------------ */

export function KitchenScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 900 620" className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id="kit-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBF1DF" />
          <stop offset="100%" stopColor="#F1E2C8" />
        </linearGradient>
        <linearGradient id="kit-light" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF0C4" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFF0C4" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="kit-counter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E7D8C0" />
          <stop offset="100%" stopColor="#C9B695" />
        </linearGradient>
      </defs>

      <rect width="900" height="620" fill="url(#kit-wall)" />

      {/* Window + morning light */}
      <g data-layer="0.16">
        <rect x="96" y="60" width="270" height="250" rx="14" fill="#CFE7EE" />
        <rect x="96" y="60" width="270" height="250" rx="14" fill="#FFF6D8" opacity="0.35" />
        <circle cx="300" cy="130" r="34" fill="#FFE7A8" />
        <rect x="96" y="60" width="270" height="250" rx="14" fill="none" stroke="#F7F3E4" strokeWidth="12" />
        <path d="M231 60v250M96 185h270" stroke="#F7F3E4" strokeWidth="10" />
        <path d="M96 320 470 620H240L96 400Z" fill="url(#kit-light)" opacity="0.55" />
        <rect x="70" y="52" width="26" height="270" rx="10" fill="#D9C7A6" />
        <rect x="366" y="52" width="26" height="270" rx="10" fill="#D9C7A6" />
      </g>

      {/* Wall shelf with jars */}
      <g data-layer="0.24">
        <rect x="560" y="180" width="280" height="12" rx="6" fill="#C9A575" />
        {[0, 1, 2, 3].map(index => (
          <g key={index}>
            <rect x={580 + index * 64} y={126} width="42" height="56" rx="8" fill="#EADFCA" stroke="#B99C72" strokeWidth="3" />
            <rect x={586 + index * 64} y={140} width="30" height="20" rx="4" fill={['#D6432A', '#E4871F', '#3E8C3A', '#8B6B2E'][index]} opacity="0.7" />
          </g>
        ))}
      </g>

      {/* Cabinet */}
      <g data-layer="0.3">
        <rect x="560" y="236" width="280" height="180" rx="10" fill="#E4D3B6" stroke="#C9B695" strokeWidth="4" />
        <path d="M700 236v180" stroke="#C9B695" strokeWidth="4" />
        <circle cx="688" cy="326" r="5" fill="#A08457" />
        <circle cx="712" cy="326" r="5" fill="#A08457" />
      </g>

      {/* Family */}
      <g data-layer="0.42">
        {/* adult */}
        <ellipse cx="620" cy="590" rx="72" ry="14" fill="rgba(80,54,24,0.16)" />
        <path d="M582 400c0-30 17-52 38-52s38 22 38 52v70h-76Z" fill="#3E8C3A" />
        <circle cx="620" cy="322" r="28" fill="#D9A87C" />
        <path d="M592 318c0-18 12-28 28-28s28 10 28 28c0-6-28-12-56 0Z" fill="#2E211A" />
        <path d="M584 456c-20 8-30 26-26 44" stroke="#D9A87C" strokeWidth="14" strokeLinecap="round" fill="none" />
        {/* child */}
        <ellipse cx="728" cy="592" rx="44" ry="11" fill="rgba(80,54,24,0.14)" />
        <path d="M706 470c0-18 10-30 22-30s22 12 22 30v50h-44Z" fill="#F4A340" />
        <circle cx="728" cy="424" r="20" fill="#E0AE82" />
        <path d="M710 420c0-12 8-20 18-20s18 8 18 20c0-4-18-8-36 0Z" fill="#2E211A" />
      </g>

      {/* Counter */}
      <g data-layer="0.56">
        <rect x="0" y="470" width="900" height="26" rx="8" fill="#F3EBDD" />
        <rect x="0" y="496" width="900" height="124" fill="url(#kit-counter)" />
        <path d="M0 540h900M0 584h900" stroke="#B9A585" strokeWidth="3" opacity="0.6" />
      </g>

      {/* Grocery bag with vegetables spilling out */}
      <g data-shopping-bag data-layer="0.68">
        <g transform="translate(232 392)">
          <ellipse cx="60" cy="112" rx="88" ry="14" fill="rgba(80,54,24,0.18)" />
          <path d="M6 34h108l-14 78a12 12 0 0 1-12 10H33a12 12 0 0 1-12-10Z" fill="#E7F7DA" stroke="#8DBE77" strokeWidth="4" />
          <path d="M28 34V16a32 32 0 0 1 64 0v18" stroke="#8DBE77" strokeWidth="6" fill="none" />
          <circle cx="36" cy="6" r="17" fill="#D6432A" />
          <circle cx="66" cy="-2" r="15" fill="#3E8C3A" />
          <circle cx="88" cy="10" r="13" fill="#E4871F" />
          <path d="M6 48h108" stroke="#8DBE77" strokeWidth="4" />
        </g>
      </g>

      {/* Basket on the counter */}
      <g data-layer="0.74">
        <g transform="translate(486 404)">
          <ellipse cx="70" cy="88" rx="84" ry="13" fill="rgba(80,54,24,0.16)" />
          <path d="M16 26h108l-12 58a14 14 0 0 1-14 11H42a14 14 0 0 1-14-11Z" fill="#C99B62" />
          <path d="M16 26h108" stroke="#E0BC86" strokeWidth="8" strokeLinecap="round" />
          {[0, 1, 2, 3].map(index => (
            <path key={index} d={`M22 ${44 + index * 12}h96`} stroke="#A87F4B" strokeWidth="3" opacity="0.55" />
          ))}
          <circle cx="46" cy="20" r="16" fill="#D6432A" />
          <circle cx="76" cy="14" r="15" fill="#3E8C3A" />
          <circle cx="100" cy="22" r="13" fill="#E4871F" />
        </g>
      </g>

      {/* Cooking pot with steam */}
      <g data-layer="0.82">
        <ellipse cx="790" cy="466" rx="52" ry="10" fill="rgba(80,54,24,0.2)" />
        <rect x="748" y="404" width="84" height="58" rx="10" fill="#B9C2C8" />
        <rect x="740" y="396" width="100" height="14" rx="7" fill="#D6DDE2" />
        <path d="M756 392c-10-16 8-24 0-40M786 386c-10-16 8-26 0-42M812 392c-10-14 6-22 0-36" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.6" />
      </g>
    </svg>
  );
}
