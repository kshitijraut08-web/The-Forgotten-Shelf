import { BookItem, CROPS, SHEETS, getCropBackgroundStyle } from './books';

/**
 * Computes aspect-preserving cover-fit coordinates for a cropped sheet sub-rect
 * inside an SVG frame (fx, fy, fw, fh). All generated sheets have 3:4 aspect.
 */
function computeSvgCoverCrop(
  cropKey: string,
  fx: number,
  fy: number,
  fw: number,
  fh: number,
  sheetAspect = 0.75,
): { href: string; x: number; y: number; width: number; height: number } {
  const rect = CROPS[cropKey];
  const cw = rect.x1 - rect.x0;
  const ch = rect.y1 - rect.y0;
  const cropAspect = (cw * sheetAspect) / ch;
  const frameAspect = fw / fh;

  let drawCropW = fw;
  let drawCropH = fh;
  if (frameAspect > cropAspect) {
    drawCropW = fw;
    drawCropH = fw / cropAspect;
  } else {
    drawCropH = fh;
    drawCropW = fh * cropAspect;
  }

  const fullW = drawCropW / cw;
  const fullH = drawCropH / ch;
  const cropCx = (rect.x0 + rect.x1) * 0.5;
  const cropCy = (rect.y0 + rect.y1) * 0.5;

  return {
    href: SHEETS[rect.sheet],
    x: fx + fw * 0.5 - cropCx * fullW,
    y: fy + fh * 0.5 - cropCy * fullH,
    width: fullW,
    height: fullH,
  };
}

export const INK_BLOBS = [
  { cx: 237, cy: 460, maxR: 390, delay: 0.0, dur: 0.92 },
  { cx: 112, cy: 175, maxR: 310, delay: 0.09, dur: 0.86 },
  { cx: 368, cy: 235, maxR: 300, delay: 0.14, dur: 0.84 },
  { cx: 96, cy: 715, maxR: 340, delay: 0.12, dur: 0.90 },
  { cx: 382, cy: 725, maxR: 320, delay: 0.18, dur: 0.86 },
  { cx: 235, cy: 86, maxR: 260, delay: 0.22, dur: 0.78 },
  { cx: 240, cy: 842, maxR: 260, delay: 0.20, dur: 0.78 },
] as const;

interface DetailCoverSvgProps {
  book: BookItem;
  assetsReady: boolean;
  onCircleRef: (index: number, el: SVGCircleElement | null) => void;
}

export function DetailCoverSvg({ book, assetsReady, onCircleRef }: DetailCoverSvgProps) {
  const plateX = 38;
  const plateY = 252;
  const plateW = 402;
  const plateH = 548;
  const imgAttrs = computeSvgCoverCrop(book.cropKey, plateX, plateY, plateW, plateH);

  const singleLine = book.titleLines.length === 1;
  const scale = book.titleScale ?? 1;
  const titleFontSize = Math.round((singleLine ? 56 : 48) * scale);
  const titleStartY = singleLine ? 168 : 144;
  const lineGap = Math.round(titleFontSize * 0.98);

  return (
    <svg
      className="detail-cover-svg"
      viewBox="0 0 474 900"
      role="img"
      aria-label={`Illustrated hardcover edition of ${book.title} by ${book.author}`}
    >
      <defs>
        <clipPath id="detail-plate-clip">
          <rect x={plateX} y={plateY} width={plateW} height={plateH} />
        </clipPath>

        <clipPath id="detail-cover-clip">
          <rect x="0" y="0" width="474" height="900" />
        </clipPath>

        {/* Organic ink-bleed displacement filter */}
        <filter id="ink-roughen" x="-25%" y="-25%" width="150%" height="150%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.022"
            numOctaves="4"
            seed="17"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="58"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        {/* Fine paper tooth overlay for detail cover */}
        <filter id="cover-tooth" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.72"
            numOctaves="2"
            stitchTiles="stitch"
            result="n"
          />
          <feColorMatrix
            type="matrix"
            values="0.33 0 0 0 0.25  0 0.30 0 0 0.20  0 0 0.26 0 0.14  0 0 0 0.18 0"
          />
        </filter>

        <linearGradient id="cover-hinge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.28)" />
          <stop offset="48%" stopColor="rgba(0,0,0,0.06)" />
          <stop offset="68%" stopColor="rgba(255,248,234,0.16)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </linearGradient>

        <linearGradient id="cover-edge-vignette" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,249,235,0.08)" />
          <stop offset="50%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.16)" />
        </linearGradient>

        <mask id="ink-spread-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="474" height="900">
          <rect x="0" y="0" width="474" height="900" fill="#000" />
          <g filter="url(#ink-roughen)">
            {INK_BLOBS.map((b, idx) => (
              <circle
                key={idx}
                ref={(el) => onCircleRef(idx, el)}
                cx={b.cx}
                cy={b.cy}
                r={b.maxR}
                fill="#fff"
              />
            ))}
          </g>
        </mask>
      </defs>

      <g clipPath="url(#detail-cover-clip)" mask="url(#ink-spread-mask)">
        {/* Cloth/Paper stock base */}
        <rect x="0" y="0" width="474" height="900" fill={book.palette.coverBg} />

        {/* Subtle editorial double-rule border frame */}
        <rect
          x="19"
          y="20"
          width="436"
          height="860"
          fill="none"
          stroke={book.palette.rule}
          strokeWidth="1"
        />

        {/* Author header */}
        <text
          x="239"
          y="64"
          textAnchor="middle"
          fill={book.palette.coverMuted}
          fontFamily='"Inter Tight", system-ui, sans-serif'
          fontWeight="600"
          fontSize="14.5"
          letterSpacing="3.2"
        >
          {book.author.toUpperCase()}
        </text>

        <line
          x1="38"
          y1="86"
          x2="440"
          y2="86"
          stroke={book.palette.rule}
          strokeWidth="1"
        />

        {/* Title typography */}
        <text
          x="239"
          y={titleStartY}
          textAnchor="middle"
          fill={book.palette.coverInk}
          fontFamily='"Newsreader", "Cormorant Garamond", Georgia, serif'
          fontWeight="400"
          fontSize={titleFontSize}
          letterSpacing="-1.1"
        >
          {book.titleLines.map((line, idx) => (
            <tspan key={idx} x="239" dy={idx === 0 ? 0 : lineGap}>
              {line}
            </tspan>
          ))}
        </text>

        {/* Artwork plate backdrop (graceful fallback if image unavailable) */}
        <rect
          x={plateX}
          y={plateY}
          width={plateW}
          height={plateH}
          fill={book.palette.spineBg}
        />

        {assetsReady ? (
          <g clipPath="url(#detail-plate-clip)">
            <image
              href={imgAttrs.href}
              x={imgAttrs.x}
              y={imgAttrs.y}
              width={imgAttrs.width}
              height={imgAttrs.height}
              preserveAspectRatio="none"
            />
          </g>
        ) : (
          <g clipPath="url(#detail-plate-clip)" opacity="0.45">
            <circle cx={plateX + plateW * 0.5} cy={plateY + plateH * 0.45} r="92" fill="none" stroke={book.palette.coverAccent} strokeWidth="1" />
            <line x1={plateX} y1={plateY + plateH * 0.72} x2={plateX + plateW} y2={plateY + plateH * 0.72} stroke={book.palette.coverAccent} strokeWidth="1" />
          </g>
        )}

        {/* Inner artwork hairline frame */}
        <rect
          x={plateX}
          y={plateY}
          width={plateW}
          height={plateH}
          fill="none"
          stroke={book.palette.rule}
          strokeWidth="1.2"
        />

        {/* Publishing-house colophon footer */}
        <line
          x1="38"
          y1="824"
          x2="440"
          y2="824"
          stroke={book.palette.rule}
          strokeWidth="1"
        />
        <text
          x="38"
          y="856"
          textAnchor="start"
          fill={book.palette.coverMuted}
          fontFamily='"Inter Tight", system-ui, sans-serif'
          fontWeight="600"
          fontSize="11.5"
          letterSpacing="2.4"
        >
          NO. {book.roman}
        </text>
        <polygon
          points="239,845 245,851 239,857 233,851"
          fill="none"
          stroke={book.palette.coverAccent}
          strokeWidth="1.2"
        />
        <text
          x="440"
          y="856"
          textAnchor="end"
          fill={book.palette.coverMuted}
          fontFamily='"Inter Tight", system-ui, sans-serif'
          fontWeight="600"
          fontSize="11.5"
          letterSpacing="2.4"
        >
          {book.year}
        </text>

        {/* Subtle cloth hinge shadow & aged edge sheen */}
        <rect x="0" y="0" width="22" height="900" fill="url(#cover-hinge-grad)" />
        <rect x="0" y="0" width="474" height="900" fill="url(#cover-edge-vignette)" />
        <rect
          x="0"
          y="0"
          width="474"
          height="900"
          filter="url(#cover-tooth)"
          opacity="0.24"
          style={{ mixBlendMode: 'multiply' }}
        />
      </g>
    </svg>
  );
}

/**
 * Generates CSS background crop styles for the 3D shelf front cover plate.
 */
export function getShelfPlateStyle(book: BookItem) {
  return getCropBackgroundStyle(book.cropKey);
}
