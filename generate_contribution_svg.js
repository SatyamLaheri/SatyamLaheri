const fs = require('fs');
const path = require('path');

const COLS = 53;
const ROWS = 7;

const USERNAME = 'SatyamLaheri';
const calendarUrl = 'https://github.com/users/' + USERNAME + '/contributions';

const font = {
  S: ['111','100','100','111','001','001','111'],
  A: ['010','101','101','111','101','101','101'],
  T: ['111','010','010','010','010','010','010'],
  Y: ['101','101','101','010','010','010','010'],
  M: ['101','111','111','101','101','101','101'],
  L: ['100','100','100','100','100','100','111'],
  H: ['101','101','101','111','101','101','101'],
  E: ['111','100','100','110','100','100','111'],
  R: ['110','101','101','110','101','101','101'],
  I: ['111','010','010','010','010','010','111'],
};

const letters = USERNAME.toUpperCase();
const targetGrid = Array.from({ length: ROWS }, (_, row) => {
  const pixels = [...letters].map(letter => font[letter][row]).join('0');
  const padding = Math.floor((COLS - pixels.length) / 2);
  return Array.from({ length: COLS }, (_, column) => Number(pixels[column - padding] || 0));
});

function parseCalendar(html) {
  const heading = html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?\s+in the last year/i);
  const cells = [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"\s+id="contribution-day-component-(\d+)-(\d+)"\s+data-level="([0-4])"/g)];
  if (!heading || cells.length < 364 || cells.length > COLS * ROWS) {
    throw new Error('GitHub calendar was incomplete or its markup changed.');
  }
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  const months = new Map();
  const days = new Set();
  for (const [, date, row, column, level] of cells) {
    if (Number(row) >= ROWS || Number(column) >= COLS || days.has(date)) {
      throw new Error('Unexpected calendar cell: ' + date);
    }
    days.add(date);
    grid[row][column] = Number(level);
    if (date.endsWith('-01')) {
      const label = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(date));
      months.set(Number(column), label);
    }
  }
  const dates = [...days].sort();
  return { grid, months, total: heading[1], from: dates[0], through: dates.at(-1) };
}

const SVG_WIDTH = 890;
const SVG_HEIGHT = 345;
const GRID_START_X = 64;
const GRID_START_Y = 88;
const CELL_SIZE = 11;
const CELL_GAP = 3.8;
const PITCH = CELL_SIZE + CELL_GAP;

// Impact center (where robot knocks)
const IMPACT_COL = 26;
const IMPACT_ROW = 3;
const IMPACT_X = GRID_START_X + IMPACT_COL * PITCH;
const IMPACT_Y = GRID_START_Y + IMPACT_ROW * PITCH;

function generateSVG(theme, calendar) {
  const isLight = theme === 'light';

  const colors = {
    squares: isLight ? [
      '#ebedf0', // level 0 (empty square)
      '#9be9a8', // level 1
      '#40c463', // level 2
      '#30a14e', // level 3
      '#216e39'  // level 4
    ] : [
      '#161b22', // level 0
      '#0e4429', // level 1
      '#006d32', // level 2
      '#26a641', // level 3
      '#39d353'  // level 4
    ],
    cardBg1: isLight ? '#FFFFFF' : '#0D1117',
    cardBg2: isLight ? '#F6F8FA' : '#0B0E14',
    cardBg3: isLight ? '#FFFFFF' : '#080A0F',
    cardBorder: isLight ? '#D0D7DE' : '#30363D',
    textPrimary: isLight ? '#1F2328' : '#E6EDF3',
    textMuted: isLight ? '#656D76' : '#8B949E',
    linkBlue: isLight ? '#0969DA' : '#58A6FF',
    brandAccent: isLight ? '#0969DA' : '#00F2FF',
    brandGreen: isLight ? '#1A7F37' : '#39D353',
    nameGreen: isLight ? '#1A7F37' : '#39D353',
    flashGreen: isLight ? '#30A14E' : '#39D353',
    badgeBg: isLight ? '#F6F8FA' : '#161B22',
    badgeBorder: isLight ? '#D0D7DE' : '#30363D',
    moreBtnBg: isLight ? '#EAEEF2' : '#21262D',
    divider: isLight ? '#D0D7DE' : '#21262D',
    shockwaveColor: isLight ? '#0969DA' : '#00F2FF',
    robotBorder: isLight ? '#0969DA' : '#00F2FF',
    robotShadowColor: isLight ? '#0969DA' : '#00F2FF',
  };

  let svgSquares = [];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = (GRID_START_X + c * PITCH).toFixed(1);
      const y = (GRID_START_Y + r * PITCH).toFixed(1);
      const isName = targetGrid[r][c] === 1;
      const initialColor = colors.squares[calendar.grid[r][c]];

      const dist = Math.abs(c - IMPACT_COL) + Math.abs(r - IMPACT_ROW) * 0.5;
      const targetColor = isName ? colors.nameGreen : colors.squares[0];

      svgSquares.push(`
        <rect class="sq sq-${r}-${c} ${isName ? 'sq-name' : 'sq-bg'}" 
              x="${x}" y="${y}" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2.5" ry="2.5"
              fill="${initialColor}">
          <animate attributeName="fill" 
                   values="${initialColor}; ${initialColor}; ${colors.flashGreen}; ${targetColor}; ${targetColor}; ${initialColor}" 
                   keyTimes="0; ${Math.min(0.24 + dist * 0.005, 0.40).toFixed(3)}; ${(0.28 + dist * 0.005).toFixed(3)}; ${(0.34 + dist * 0.005).toFixed(3)}; 0.85; 1" 
                   dur="9s" repeatCount="indefinite" />
          ${isName ? `
          <animateTransform attributeName="transform" 
                   type="scale" 
                   values="1; 1; 1.25; 1; 1.05; 1; 1"
                   keyTimes="0; ${(0.26 + dist * 0.005).toFixed(3)}; ${(0.30 + dist * 0.005).toFixed(3)}; ${(0.36 + dist * 0.005).toFixed(3)}; 0.60; 0.70; 1"
                   additive="sum"
                   transform-origin="${x}px ${y}px"
                   dur="9s" repeatCount="indefinite" />
          ` : `
          <animate attributeName="opacity"
                   values="1; 1; ${isLight ? '0.45' : '0.3'}; ${isLight ? '0.35' : '0.25'}; ${isLight ? '0.35' : '0.25'}; 1"
                   keyTimes="0; ${(0.26 + dist * 0.005).toFixed(3)}; ${(0.32 + dist * 0.005).toFixed(3)}; 0.60; 0.85; 1"
                   dur="9s" repeatCount="indefinite" />
          `}
        </rect>
      `);
    }
  }

  return `<svg width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <title>${USERNAME} public GitHub contributions</title>
  <defs>
    <!-- Glow filter for text and knock burst -->
    <filter id="neonGlow_${theme}" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${isLight ? '2' : '4'}" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>

    <filter id="shockwaveGlow_${theme}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="${isLight ? '4' : '6'}" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>

    <linearGradient id="cardBgGradient_${theme}" x1="0" y1="0" x2="${SVG_WIDTH}" y2="${SVG_HEIGHT}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${colors.cardBg1}" />
      <stop offset="50%" stop-color="${colors.cardBg2}" />
      <stop offset="100%" stop-color="${colors.cardBg3}" />
    </linearGradient>

    <!-- Robot gradients -->
    <linearGradient id="robotBodyGrad_${theme}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="60%" stop-color="#E2E8F0" />
      <stop offset="100%" stop-color="#94A3B8" />
    </linearGradient>

    <linearGradient id="robotScreenGrad_${theme}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#141419" />
      <stop offset="50%" stop-color="#1E1E26" />
      <stop offset="100%" stop-color="#0F0F14" />
    </linearGradient>

    <radialGradient id="robotHoverShadow_${theme}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${colors.robotShadowColor}" stop-opacity="${isLight ? '0.35' : '0.6'}" />
      <stop offset="60%" stop-color="${colors.linkBlue}" stop-opacity="${isLight ? '0.15' : '0.2'}" />
      <stop offset="100%" stop-color="${isLight ? '#FFFFFF' : '#000000'}" stop-opacity="0" />
    </radialGradient>

    <style><![CDATA[
      text {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', Helvetica, Arial, sans-serif;
      }
      
      .mono {
        font-family: 'Fira Code', 'Courier New', monospace;
      }

      /* ROBOT FLIGHT AND KNOCK ANIMATION */
      @keyframes robotChoreography {
        0% {
          transform: translate(680px, -110px) rotate(15deg) scale(0.85);
          opacity: 0;
        }
        8% {
          transform: translate(520px, 10px) rotate(-5deg) scale(0.9);
          opacity: 1;
        }
        18% {
          transform: translate(415px, 16px) rotate(0deg) scale(0.9);
        }
        21% {
          transform: translate(415px, 4px) rotate(-8deg) scale(0.9);
        }
        24% {
          transform: translate(415px, 42px) rotate(4deg) scale(0.92);
        }
        26% {
          transform: translate(415px, 20px) rotate(-2deg) scale(0.9);
        }
        32% {
          transform: translate(415px, 6px) rotate(0deg) scale(0.9);
        }
        50% {
          transform: translate(410px, 2px) rotate(-3deg) scale(0.9);
        }
        70% {
          transform: translate(420px, 8px) rotate(3deg) scale(0.9);
        }
        84% {
          transform: translate(415px, 6px) rotate(0deg) scale(0.9);
          opacity: 1;
        }
        94% {
          transform: translate(680px, -110px) rotate(-15deg) scale(0.85);
          opacity: 0;
        }
        100% {
          transform: translate(680px, -110px) rotate(15deg) scale(0.85);
          opacity: 0;
        }
      }

      /* ROBOT KNOCKING ARM */
      @keyframes robotKnockArm {
        0%, 18% {
          transform: rotate(0deg);
        }
        21% {
          transform: rotate(-65deg);
        }
        24% {
          transform: rotate(50deg);
        }
        27% {
          transform: rotate(10deg);
        }
        33%, 75% {
          transform: rotate(-35deg);
        }
        40%, 55%, 70% {
          transform: rotate(15deg);
        }
        48%, 63% {
          transform: rotate(-40deg);
        }
        85%, 100% {
          transform: rotate(0deg);
        }
      }

      /* SHOCKWAVE EXPANSION RING */
      @keyframes shockwavePulse {
        0%, 23.9% {
          r: 0;
          opacity: 0;
          stroke-width: 8;
        }
        24.1% {
          r: 5;
          opacity: 1;
          stroke-width: 6;
        }
        32% {
          r: 440;
          opacity: 0;
          stroke-width: 1;
        }
        100% {
          r: 0;
          opacity: 0;
        }
      }

      /* KNOCK IMPACT FLASH */
      @keyframes knockFlash {
        0%, 23.9% {
          opacity: 0;
          transform: scale(0.3);
        }
        24.1% {
          opacity: 1;
          transform: scale(1.3);
        }
        28% {
          opacity: 0;
          transform: scale(2);
        }
        100% {
          opacity: 0;
        }
      }

      .robot-actor {
        animation: robotChoreography 9s cubic-bezier(0.25, 1, 0.5, 1) infinite;
        transform-origin: center;
      }

      .robot-striking-arm {
        transform-origin: 10px 80px;
        animation: robotKnockArm 9s ease-in-out infinite;
      }

      .shockwave-ring {
        animation: shockwavePulse 9s ease-out infinite;
        transform-origin: ${IMPACT_X}px ${IMPACT_Y}px;
      }

      .knock-burst {
        animation: knockFlash 9s ease-out infinite;
        transform-origin: ${IMPACT_X}px ${IMPACT_Y}px;
      }

      .org-badge {
        transition: transform 0.2s;
      }
      .org-badge:hover {
        transform: translateY(-2px);
      }
    ]]></style>
  </defs>

  <!-- CONTAINER CARD -->
  <rect x="1" y="1" width="${SVG_WIDTH - 2}" height="${SVG_HEIGHT - 2}" rx="12" ry="12" 
        fill="url(#cardBgGradient_${theme})" stroke="${colors.cardBorder}" stroke-width="1.2" />

  <!-- HEADER BAR (Contribution total) -->
  <g transform="translate(24, 25)">
    <!-- GitHub Contrib Icon -->
    <svg x="0" y="-4" width="22" height="22" viewBox="0 0 16 16" fill="${colors.brandAccent}">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
    </svg>

    <!-- Header Title Switching on Knock during animation -->
    <g>
      <!-- Initial Title: ${calendar.total} contributions in the last year -->
      <text x="32" y="13" font-size="14.5" font-weight="600" fill="${colors.textPrimary}">
        <tspan>${calendar.total} contributions in the last year</tspan>
        <animate attributeName="opacity" values="1; 1; 0; 0; 0; 1" keyTimes="0; 0.24; 0.27; 0.84; 0.88; 1" dur="9s" repeatCount="indefinite"/>
      </text>

      <!-- Transformed Title: ⚡ ${calendar.total} contributions in the last year • ${USERNAME} -->
      <text x="32" y="13" font-size="14.5" font-weight="700" fill="${colors.brandGreen}" opacity="0">
        <tspan fill="${colors.brandGreen}">⚡ ${calendar.total} contributions in the last year</tspan>
        <tspan fill="${colors.textMuted}"> • </tspan>
        <tspan fill="${colors.brandGreen}">${USERNAME}</tspan>
        <animate attributeName="opacity" values="0; 0; 1; 1; 1; 0" keyTimes="0; 0.26; 0.30; 0.82; 0.86; 1" dur="9s" repeatCount="indefinite"/>
      </text>
    </g>

    <!-- Top Right Status Badges -->
    <g transform="translate(640, 2)">
      <rect x="0" y="-3" width="95" height="22" rx="11" fill="${colors.badgeBg}" stroke="${colors.badgeBorder}" stroke-width="1"/>
      <circle cx="12" cy="8" r="4" fill="${colors.brandGreen}">
        <animate attributeName="opacity" values="1; 0.4; 1" dur="1.8s" repeatCount="indefinite"/>
      </circle>
      <text x="24" y="12" font-size="11" font-weight="500" fill="${colors.textMuted}">Snapshot</text>
    </g>

  </g>

  <!-- MONTH LABELS -->
  <g font-size="10" font-weight="500" fill="${colors.textMuted}" transform="translate(${GRID_START_X}, 74)">
    ${[...calendar.months].map(([column, month]) => `<text x="${column * PITCH}">${month}</text>`).join("")}
  </g>

  <!-- DAY OF WEEK LABELS -->
  <g font-size="9.5" font-weight="500" fill="${colors.textMuted}" text-anchor="end">
    <text x="${GRID_START_X - 10}" y="${GRID_START_Y + 1 * PITCH + 9}">Mon</text>
    <text x="${GRID_START_X - 10}" y="${GRID_START_Y + 3 * PITCH + 9}">Wed</text>
    <text x="${GRID_START_X - 10}" y="${GRID_START_Y + 5 * PITCH + 9}">Fri</text>
  </g>

  <!-- CONTRIBUTION SQUARES MATRIX -->
  <g id="contribution-grid">
    ${svgSquares.join('\n')}
  </g>

  <!-- SHOCKWAVE EXPANDING RING FROM IMPACT -->
  <circle cx="${IMPACT_X}" cy="${IMPACT_Y}" r="0" fill="none" stroke="${colors.shockwaveColor}" stroke-width="4" 
          filter="url(#shockwaveGlow_${theme})" class="shockwave-ring" />
  
  <!-- IMPACT BURST FLASH -->
  <g class="knock-burst" transform="translate(${IMPACT_X}, ${IMPACT_Y})">
    <circle cx="0" cy="0" r="16" fill="${colors.brandAccent}" opacity="0.6" filter="url(#neonGlow_${theme})"/>
    <circle cx="0" cy="0" r="8" fill="#FFFFFF"/>
    <line x1="-18" y1="-18" x2="18" y2="18" stroke="${colors.brandAccent}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="18" y1="-18" x2="-18" y2="18" stroke="${colors.brandAccent}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="0" y1="-24" x2="0" y2="24" stroke="${colors.brandAccent}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="-24" y1="0" x2="24" y2="0" stroke="${colors.brandAccent}" stroke-width="2.5" stroke-linecap="round"/>
  </g>

  <!-- FOOTER BAR: LEARN MORE AND LESS/MORE LEGEND -->
  <g transform="translate(${GRID_START_X}, 208)">
    <text x="0" y="10" font-size="11" font-weight="400" fill="${colors.linkBlue}" cursor="pointer">
      Learn how we count contributions
    </text>

    <!-- Legend at Right -->
    <g transform="translate(680, 0)">
      <text x="-32" y="10" font-size="11" font-weight="400" fill="${colors.textMuted}">Less</text>
      <rect x="0" y="0" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2" fill="${colors.squares[0]}"/>
      <rect x="${1 * PITCH}" y="0" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2" fill="${colors.squares[1]}"/>
      <rect x="${2 * PITCH}" y="0" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2" fill="${colors.squares[2]}"/>
      <rect x="${3 * PITCH}" y="0" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2" fill="${colors.squares[3]}"/>
      <rect x="${4 * PITCH}" y="0" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2" fill="${colors.squares[4]}"/>
      <text x="${5 * PITCH + 8}" y="10" font-size="11" font-weight="400" fill="${colors.textMuted}">More</text>
    </g>
  </g>

  <!-- SECTION DIVIDER -->
  <line x1="24" y1="230" x2="${SVG_WIDTH - 24}" y2="230" stroke="${colors.divider}" stroke-width="1" />

  <g transform="translate(24, 260)" fill="${colors.textMuted}">
    <text font-size="13" font-weight="600">Public GitHub contribution calendar</text>
    <text y="22" font-size="11">${calendar.from} to ${calendar.through}</text>
  </g>

  <!-- ==================== ANIMATED ROBOT ACTOR ==================== -->
  <g class="robot-actor">
    <!-- Hover Shadow -->
    <ellipse cx="45" cy="115" rx="25" ry="6" fill="url(#robotHoverShadow_${theme})" />

    <!-- Robot Group (scaled for scene) -->
    <g transform="translate(0, 0) scale(0.65)">
      <!-- Side Ears -->
      <rect x="-4" y="60" width="10" height="20" rx="3" fill="#64748B"/>
      <rect x="134" y="60" width="10" height="20" rx="3" fill="#64748B"/>

      <!-- Antenna -->
      <line x1="70" y1="0" x2="70" y2="-22" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="70" cy="-22" r="5.5" fill="#EF4444">
        <animate attributeName="opacity" values="1; 0.25; 1" dur="0.9s" repeatCount="indefinite"/>
        <animate attributeName="r" values="5.5; 7; 5.5" dur="0.9s" repeatCount="indefinite"/>
      </circle>

      <!-- Right Arm (Passive Bob) -->
      <g style="transform-origin: 131px 80px;">
        <animateTransform attributeName="transform" type="rotate" values="0 131 80; 12 131 80; 0 131 80" dur="2.4s" repeatCount="indefinite"/>
        <path d="M131 80 C155 95 155 115 131 125" stroke="#94A3B8" stroke-width="6" stroke-linecap="round" fill="none"/>
        <circle cx="131" cy="125" r="5.5" fill="#475569"/>
        <circle cx="131" cy="125" r="2.5" fill="${colors.brandAccent}"/>
      </g>

      <!-- Left Arm (The Striking and Knocking Arm) -->
      <g class="robot-striking-arm">
        <path d="M10 80 C-15 95 -15 118 10 126" stroke="#94A3B8" stroke-width="6" stroke-linecap="round" fill="none"/>
        <circle cx="10" cy="126" r="6" fill="#475569"/>
        <circle cx="10" cy="126" r="2.5" fill="${colors.brandAccent}"/>
      </g>

      <!-- Robot Circular Body -->
      <circle cx="70.5" cy="70.5" r="66" fill="url(#robotBodyGrad_${theme})" stroke="${colors.robotBorder}" stroke-width="2"/>

      <!-- Screen Face -->
      <rect x="26" y="42" width="89" height="57" rx="16" fill="url(#robotScreenGrad_${theme})" stroke="#334155" stroke-width="2"/>

      <!-- Glowing Cyan Eyes (Happy Smiling Visor) -->
      <g filter="url(#neonGlow_${theme})">
        <path d="M50 60 C46 52 38 60 42 68 L50 76 L58 68 C62 60 54 52 50 60 Z" fill="#00F2FF"/>
        <path d="M91 60 C87 52 79 60 83 68 L91 76 L99 68 C103 60 95 52 91 60 Z" fill="#00F2FF"/>
        <path d="M55 83 C65 90 76 90 86 83" stroke="#00F2FF" stroke-width="3" stroke-linecap="round"/>
      </g>

      <!-- Chest Status Indicators -->
      <rect x="50" y="112" width="41" height="12" rx="4" fill="#0F172A" stroke="#334155" stroke-width="1"/>
      <circle cx="58" cy="118" r="2.5" fill="#00F2FF">
        <animate attributeName="opacity" values="0.3; 1; 0.3" dur="1.2s" repeatCount="indefinite"/>
      </circle>
      <circle cx="70.5" cy="118" r="2.5" fill="#EF4444">
        <animate attributeName="opacity" values="0.3; 1; 0.3" dur="0.8s" repeatCount="indefinite"/>
      </circle>
      <circle cx="83" cy="118" r="2.5" fill="#22C55E">
        <animate attributeName="opacity" values="0.3; 1; 0.3" dur="1.6s" repeatCount="indefinite"/>
      </circle>
    </g>
  </g>
</svg>
`;
}

async function main() {
  const input = process.argv[2];
  let html;
  if (input) {
    html = fs.readFileSync(input, 'utf8');
  } else {
    const response = await fetch(calendarUrl, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('GitHub calendar returned HTTP ' + response.status);
    html = await response.text();
  }

  const calendar = parseCalendar(html);
  for (const [theme, suffix] of [['dark', ''], ['light', '_light']]) {
    const filename = 'github_contribution_animation' + suffix + '.svg';
    fs.writeFileSync(path.join(__dirname, filename), generateSVG(theme, calendar));
  }
  console.log(USERNAME + ': ' + calendar.total + ' contributions, ' + calendar.from + ' through ' + calendar.through);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
