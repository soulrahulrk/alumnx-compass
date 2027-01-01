import { memo } from "react";

export function CompassMark() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className="mark">
      <circle cx="20" cy="20" r="17" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M20 2v6m0 24v6M2 20h6m24 0h6"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="m29.6 8.6-5.7 15.1-8-7.1Z" fill="#ff925c" />
      <path d="m10.4 31.4 5.5-14.8 8 7.1Z" fill="currentColor" />
      <circle cx="20" cy="20" r="1.7" fill="#103b35" />
    </svg>
  );
}

// Contours stay in the empty portion of the history rail.
export const Contours = memo(function Contours() {
  return (
    <svg
      viewBox="0 0 280 205"
      className="contours"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth=".85"
    >
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          transform={"translate(" + -8 * i + " " + -8 * i + ")"}
          d="M-40 200Q20 224 57 186T146 170C217 199 247 103 213 75S202 9 259 10Q305 13 326-39"
        />
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          transform={"translate(" + 8 * i + " " + 8 * i + ")"}
          d="M15 234C102 126 135 230 204 172C256 128 203 87 210 53S272 10 301 24"
        />
      ))}
    </svg>
  );
});

// Hand-drawn silhouettes in three planes. The same deterministic tree line
// is rendered on the server and in the browser, at any screen density.
function Pines({
  start,
  end,
  from,
  to,
  size,
  ink,
}: {
  start: number;
  end: number;
  from: number;
  to: number;
  size: number;
  ink: string;
}) {
  const count = Math.ceil(((end - start) * 4) / size);
  return (
    <g fill={ink}>
      {Array.from({ length: count }, (_, i) => {
        const f = i / count;
        const h = Math.round(size * (0.38 + ((i * 17 + 11) % 31) / 42));
        return (
          <use
            key={i}
            href="#spruce"
            x={Math.round(start + (end - start) * f - h * 0.26)}
            y={Math.round(from + (to - from) * f - h + 3)}
            width={h * 0.52}
            height={h}
          />
        );
      })}
    </g>
  );
}

export default memo(function Scene() {
  return (
    <svg className="scene" viewBox="0 0 480 210" aria-hidden="true" fill="none">
      <defs>
        <symbol id="spruce" viewBox="0 0 26 50">
          <path d="m12 0 4 11-1-1 4 9-3-1 6 10-4-1 6 10-4-1 6 10-11-2-1 6h-2l-1-7-11 2 7-11-5 3 6-11-4 2 6-12-3 2 4-9-1 1Z" />
        </symbol>
        <pattern
          id="stone"
          patternUnits="userSpaceOnUse"
          width="4"
          height="6"
          patternTransform="rotate(36)"
        >
          <path stroke="#27473d" opacity=".4" strokeWidth="1.3" d="M0 0v6" />
        </pattern>
        <pattern
          id="paper"
          patternUnits="userSpaceOnUse"
          width="15"
          height="11"
        >
          <path
            stroke="#fcfaf3"
            strokeWidth="1"
            opacity=".32"
            d="M2 5h1m2-4h2m3 7h1m1-4h.9M0 10h1"
          />
        </pattern>
      </defs>
      <circle cx="226" cy="73" r="47" fill="#f48a51" />
      <circle cx="226" cy="73" r="47" fill="url(#paper)" />
      <path fill="#fcfaf4" d="M137 63h112l-24 3h-75zM178 79h161l-82 2h-60z" />
      <path
        d="M137 53q7-3 13 3 1-8 10-10m-66 26q6-2 9 1 1-4 6-6m43 5q4-1 7 3 1-6 7-8"
        stroke="#17483b"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        fill="#bed4c9"
        d="M37 162 102 121 126 126 166 91 175 94 204 71 242 102 299 73 407 147 431 179 62 190Z"
      />
      <path
        fill="#f5f3dd"
        d="M158 109 183 88 204 71 231 100 212 91 215 100 202 88 196 90 191 87Z"
      />
      <path
        fill="#87b2a6"
        d="m87 150 24-24 7-1 31-26 11 7 10 9 6-2 21 16 28-24 13-2 21-13 27-20 15-2 26-30 22 18 16 20 8 3 14 16 12-9 51 67-35 26-292 12Z"
      />
      <path
        fill="#497f75"
        d="M327 38 309 80 291 98 268 139 350 124 349 118 361 111 362 100 373 97 365 76 349 56ZM149 99l-3 19-20 32 67 2 5-22-22-17-6 2Z"
      />
      <path
        fill="url(#stone)"
        d="M327 38 309 80 291 98 268 139 350 124 349 118 361 111 362 100 373 97 365 76 349 56Z"
      />
      <path
        fill="#fff8df"
        d="m219 116 40-26 27-20 15-2 26-30 22 18 16 20 8 3 14 16-20-10-17-18 5 18-24-28-4 2-2-13-9 21-12 16-5-4-13 5-13 16 6-16-23 17 4-6Z"
      />
      <path
        fill="#c7d8bd"
        d="m327 38-2 8-9 21-12 16-5-4-13 5-13 16 14-24 15-2 8-11Z"
      />
      <path
        d="m313 86-22 35 21-21-10 17m32-41 12 25m-192 13 24 27m-35-27-21 22m185-63-31 42m25-33-22 22m76-26 15 18"
        stroke="#fbf3dd"
        strokeWidth="1.5"
      />
      <path
        fill="#689584"
        d="M35 175 72 139 108 129 167 145 209 135 228 138 243 131 265 140 304 138 348 119 365 110 406 125 435 182Z"
      />
      <Pines start={79} end={186} from={140} to={155} size={14} ink="#689584" />
      <Pines
        start={299}
        end={370}
        from={141}
        to={116}
        size={16}
        ink="#689584"
      />
      <path fill="#b1d0c0" d="M94 150H373L366 181L67 197Z" />
      <path
        d="M155 154h134m-65 5h82m-167 2h75m17 3h34m-95 1h29m56-12h67"
        stroke="#fffae6"
        strokeWidth="2"
      />
      <path
        d="M0 210q45-11 78-42t89-10l70 19 44-4 80-38 58 26 55 49Z"
        fill="#276555"
      />
      <Pines start={58} end={128} from={186} to={152} size={29} ink="#276555" />
      <Pines
        start={123}
        end={201}
        from={151}
        to={171}
        size={20}
        ink="#276555"
      />
      <Pines
        start={285}
        end={370}
        from={173}
        to={135}
        size={30}
        ink="#276555"
      />
      <path
        d="M68 210c60-47 157-34 180-37 42-7 79-13 95-7 53 20 63 28 100 44Z"
        fill="#8da970"
      />
      <path
        d="M202 210q55-25 109-24c47-4-23-15-61-13 42-6 104 6 89 14-20 7-71 7-97 23"
        fill="#ffe2a1"
      />
      <path
        d="M0 210q75-30 110-22t77 22m110 0q34-16 52-18c40-8 61-35 92-13l39 31"
        fill="#103e35"
      />
      <g fill="#123f35">
        <use href="#spruce" x="51" y="123" width="40" height="77" />
        <use href="#spruce" x="85" y="100" width="54" height="104" />
        <use href="#spruce" x="124" y="143" width="26" height="50" />
        <use href="#spruce" x="354" y="105" width="48" height="92" />
        <use href="#spruce" x="383" y="54" width="75" height="144" />
        <use href="#spruce" x="435" y="111" width="43" height="83" />
      </g>
      <path
        d="m168 186 14-2m-18 6 33-2m99-9h16m-122 19 17-1m142-24 12-1"
        stroke="#f6efca"
        strokeWidth="1.5"
      />
      <g transform="translate(232 128)">
        <path stroke="#153d37" strokeWidth="5" d="m8 31-5 25m10-24 8 20" />
        <path stroke="#153d37" strokeWidth="2" d="m23 20 9 32" />
        <path fill="#133932" d="m3 5 3-5 6-1 5 4-3 8-9 1Z" />
        <path fill="#f47638" d="m3 9 12 1 6 10 5-2 1 4-10 6 1 9H1l-5-15Z" />
        <rect x="-3" y="12" width="15" height="20" rx="4" fill="#733f26" />
        <path stroke="#fee4ae" strokeWidth="2" d="M-2 19h13" />
      </g>
      <path
        fill="url(#paper)"
        d="m0 210 85-43 41-37 93 12 107-92 93 113 61 47Z"
      />
    </svg>
  );
});
