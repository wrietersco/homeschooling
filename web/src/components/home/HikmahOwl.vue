<!-- Hikmah the owl, the brand character. Quiet: it only breathes and blinks. -->
<template>
  <div class="owl" role="img" aria-label="Hikmah the owl">
    <svg viewBox="0 0 240 256" class="owl-svg">
      <defs>
        <linearGradient id="owl-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#A78BFA" />
          <stop offset="1" stop-color="#7C3AED" />
        </linearGradient>
        <linearGradient id="owl-belly" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFF7E8" />
          <stop offset="1" stop-color="#FFE9C8" />
        </linearGradient>
      </defs>

      <!-- One gentle bob for the whole bird -->
      <g class="bob">
        <!-- ear tufts -->
        <path d="M64,92 Q54,58 78,50 Q80,74 92,84 Z" fill="#7C3AED" />
        <path d="M176,92 Q186,58 162,50 Q160,74 148,84 Z" fill="#7C3AED" />

        <!-- body -->
        <ellipse cx="120" cy="146" rx="80" ry="85" fill="url(#owl-body)" />

        <!-- face patches -->
        <circle cx="95" cy="112" r="36" fill="#FFF6E5" />
        <circle cx="145" cy="112" r="36" fill="#FFF6E5" />

        <!-- eyes: the lids blink -->
        <g>
          <circle cx="95" cy="110" r="23" fill="#fff" />
          <circle cx="145" cy="110" r="23" fill="#fff" />
          <g>
            <circle cx="95" cy="110" r="11" fill="#3A2C5F" />
            <circle cx="145" cy="110" r="11" fill="#3A2C5F" />
            <circle cx="99" cy="106" r="3.6" fill="#fff" />
            <circle cx="149" cy="106" r="3.6" fill="#fff" />
            <circle cx="92" cy="113" r="2" fill="#fff" opacity="0.8" />
            <circle cx="142" cy="113" r="2" fill="#fff" opacity="0.8" />
          </g>
          <circle class="lid lid-l" cx="95" cy="110" r="23.5" fill="#FFF6E5" />
          <circle class="lid lid-r" cx="145" cy="110" r="23.5" fill="#FFF6E5" />
        </g>

        <!-- cheeks + beak -->
        <ellipse cx="76" cy="138" rx="9" ry="6" fill="#FFB3C1" opacity="0.75" />
        <ellipse cx="164" cy="138" rx="9" ry="6" fill="#FFB3C1" opacity="0.75" />
        <path d="M120,128 C131,134 132,143 120,153 C108,143 109,134 120,128 Z" fill="#FF9F45" stroke="#E8842F" stroke-width="1.5" />

        <!-- belly with feather scallops -->
        <ellipse cx="120" cy="192" rx="50" ry="44" fill="url(#owl-belly)" />
        <g fill="none" stroke="#EFD9B8" stroke-width="2.5" stroke-linecap="round">
          <path d="M86,178 Q98,190 110,178" />
          <path d="M130,178 Q142,190 154,178" />
          <path d="M100,198 Q112,210 124,198" />
          <path d="M120,182 Q126,188 132,182" opacity="0.7" />
        </g>

        <!-- wings -->
        <path d="M194,134 Q212,162 199,194 Q184,210 165,199 Q180,170 178,142 Q186,128 194,134 Z" fill="#6D28D9" />
        <path d="M46,134 Q28,162 41,194 Q56,210 75,199 Q60,170 62,142 Q54,128 46,134 Z" fill="#6D28D9" />

        <!-- feet -->
        <g fill="#FF9F45">
          <ellipse cx="96" cy="231" rx="6" ry="5.5" /><ellipse cx="107" cy="233" rx="6" ry="5.5" /><ellipse cx="118" cy="231" rx="6" ry="5.5" />
          <ellipse cx="122" cy="231" rx="6" ry="5.5" /><ellipse cx="133" cy="233" rx="6" ry="5.5" /><ellipse cx="144" cy="231" rx="6" ry="5.5" />
        </g>

        <!-- scholar's mortarboard + swaying tassel -->
        <g transform="translate(120 40)">
          <path d="M-26,10 Q0,22 26,10 L26,2 Q0,12 -26,2 Z" fill="#3B1B76" />
          <g class="tassel">
            <path d="M52,0 L58,26" stroke="#FFC93C" stroke-width="3" stroke-linecap="round" />
            <circle cx="58" cy="28" r="5" fill="#FFC93C" />
          </g>
          <path d="M0,-14 L52,0 L0,14 L-52,0 Z" fill="#4C1D95" stroke="#3B1B76" stroke-width="2" />
          <circle cx="0" cy="0" r="3.5" fill="#FFD54F" />
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.owl-svg { display: block; width: 100%; height: auto; }
.bob { transform-box: fill-box; transform-origin: center; animation: owl-bob 4s ease-in-out infinite alternate; }
.lid { transform-box: fill-box; transform-origin: center top; transform: scaleY(0.05); animation: owl-blink 5.2s infinite; }
.lid-r { animation-delay: 0.06s; }
.tassel { transform-box: fill-box; transform-origin: top left; }

@keyframes owl-bob { from { transform: translateY(-3px); } to { transform: translateY(3px); } }
@keyframes owl-blink {
  0%, 91%, 100% { transform: scaleY(0.05); }
  94.5% { transform: scaleY(1); }
  97% { transform: scaleY(0.05); }
}

@media (prefers-reduced-motion: reduce) {
  .bob, .lid { animation: none; }
  .lid { transform: scaleY(0); }
}
</style>
