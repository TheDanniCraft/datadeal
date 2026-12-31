import type { ReactNode } from "react";

/** A lake in the mountains, 320 × 180, used as the "photo" in captchas. */
export function Landscape({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop offset="0" stopColor="#3b4a9e" />
          <stop offset="0.6" stopColor="#e08a8a" />
          <stop offset="1" stopColor="#f7c98b" />
        </linearGradient>
        <linearGradient id={id + "lake"} x2="0" y2="1">
          <stop offset="0" stopColor="#d99a93" />
          <stop offset="1" stopColor="#38508f" />
        </linearGradient>
      </defs>
      <rect width={320} height={180} fill={`url(#${id}sky)`} />
      <circle cx={226} cy={62} r={34} fill="#fff" opacity={0.15} />
      <circle cx={226} cy={62} r={20} fill="#ffe9b8" />
      <path
        d="M0 108 40 70l26 20 44-52 38 42 24-20 48 48 34-30 66 40v30H0Z"
        fill="#6a5a94"
      />
      <path
        d="m110 38-19 23 11-3 8 7 9-8 12 5ZM172 60l-11 10 8 1 6 5 8-3Z"
        fill="#fff"
        opacity={0.85}
      />
      <path d="M0 118q40-26 84-8t88-4 74 4 74-14v34H0Z" fill="#3d4a74" />
      <rect y={124} width={320} height={56} fill={`url(#${id}lake)`} />
      <path
        d="M206 132h42M196 141h60M212 150h30M40 138h34M88 152h44M20 164h52M250 166h48"
        stroke="#fff"
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.35}
      />
      <g fill="#1f2a48">
        <path d="m18 72 12 24h-7l10 20h-9l12 26H0l12-26H3l10-20H6Z" />
        <path d="m50 92 9 18h-5l8 14h-7l9 18H36l9-18h-7l8-14h-5Z" />
        <path d="m300 78 11 22h-6l9 18h-8l12 26h-36l12-26h-8l9-18h-6Z" />
        <path d="M0 140q40-6 70 2l-14 38H0ZM320 142q-30-6-52 2l10 36h42Z" />
      </g>
    </>
  );
}

const line = {
  fill: "none",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Things a captcha asks for, each drawn in 100 × 100. */
export const things = {
  bicycle: {
    name: "a bicycle",
    picture: (
      <g {...line} stroke="#2a2f45" strokeWidth={5}>
        <circle cx={27} cy={62} r={17} />
        <circle cx={73} cy={62} r={17} />
        <path d="m27 62 13-25h26L49 62ZM40 37l9 25M36 30h11M73 62 63 28l9-5" />
      </g>
    ),
  },
  light: {
    name: "a traffic light",
    picture: (
      <>
        <path d="M50 74v22" stroke="#2a2f45" strokeWidth={7} />
        <rect x={34} y={10} width={32} height={68} rx={9} fill="#2a2f45" />
        <circle cx={50} cy={25} r={8} fill="#e5484d" />
        <circle cx={50} cy={44} r={8} fill="#f5b83d" />
        <circle cx={50} cy={63} r={8} fill="#30a46c" />
      </>
    ),
  },
  bus: {
    name: "a bus",
    picture: (
      <>
        <rect x={12} y={26} width={76} height={46} rx={9} fill="#e5484d" />
        <path
          d="M20 35h16v14H20zM42 35h16v14H42zM64 35h16v14H64z"
          fill="#dcecff"
        />
        <circle cx={30} cy={73} r={9} fill="#2a2f45" />
        <circle cx={70} cy={73} r={9} fill="#2a2f45" />
      </>
    ),
  },
  hydrant: {
    name: "a fire hydrant",
    picture: (
      <g fill="#d9482b">
        <path d="M36 34a14 14 0 0 1 28 0Z" />
        <rect x={30} y={34} width={40} height={8} rx={3} />
        <rect x={36} y={42} width={28} height={36} />
        <rect x={26} y={50} width={48} height={12} rx={5} />
        <rect x={29} y={76} width={42} height={9} rx={3} />
        <circle cx={50} cy={56} r={6} fill="#fff" opacity={0.7} />
      </g>
    ),
  },
  tree: {
    name: "a tree",
    picture: (
      <>
        <path d="M50 54v34" stroke="#7a5134" strokeWidth={9} />
        <circle cx={50} cy={32} r={19} fill="#30a46c" />
        <circle cx={35} cy={46} r={16} fill="#2b8f5f" />
        <circle cx={65} cy={46} r={16} fill="#3bb57a" />
      </>
    ),
  },
  boat: {
    name: "a boat",
    picture: (
      <>
        <path d="M50 14v50" stroke="#2a2f45" strokeWidth={4} />
        <path d="M54 16 80 58H54Z" fill="#fff" />
        <path d="M46 24 26 58h20Z" fill="#f5b83d" />
        <path d="M16 64h68L74 82H26Z" fill="#e5484d" />
      </>
    ),
  },
} satisfies Record<string, { name: string; picture: ReactNode }>;

export type Thing = keyof typeof things;

const skies = ["#cfe0fb", "#fbe3cf", "#d9f0e2", "#e8dcfa", "#dfe6ee"];

/** One thing on a street, with a different backdrop per `variant`. */
export function ThingTile({
  thing,
  variant,
}: {
  thing: Thing;
  variant: number;
}) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full">
      <rect width={100} height={100} fill={skies[variant % skies.length]} />
      <path
        d={`M0 ${72 + (variant % 3) * 4}q50-10 100 0v40H0Z`}
        fill="#9aa5b8"
        opacity={0.6}
      />
      <g
        transform={`translate(50 50) scale(${0.72 + (variant % 4) * 0.08}) rotate(${((variant * 7) % 11) - 5}) translate(-50 -50)`}
      >
        {things[thing].picture}
      </g>
    </svg>
  );
}

export const piece = {
  width: 52,
  /** The outline of a puzzle piece whose body starts at x and y. */
  path: (x: number, y: number) =>
    `M${x} ${y}h14a8 8 0 1 1 12 0h14v14a8 8 0 1 1 0 12v14H${x}Z`,
};

/**
 * The landscape with a gap, and the piece that was cut out of it. The piece
 * is shown at `position`; it fits when that equals `gap`.
 */
export function PuzzlePicture({
  id,
  gap,
  position,
}: {
  id: string;
  gap: number;
  position: number;
}) {
  const outline = piece.path(gap, 78);
  return (
    <svg
      viewBox="0 0 320 180"
      role="img"
      aria-label="A landscape with a gap for a puzzle piece"
      className="w-full rounded-xl"
    >
      <Landscape id={id} />
      <path d={outline} fill="#0b1020" opacity={0.6} />
      <path d={outline} fill="none" stroke="#fff" opacity={0.5} />
      <clipPath id={id + "piece"}>
        <path d={outline} />
      </clipPath>
      <g transform={`translate(${position - gap} 0)`}>
        <path
          d={outline}
          transform="translate(1.5 3)"
          fill="#000"
          opacity={0.4}
        />
        <g clipPath={`url(#${id}piece)`}>
          <Landscape id={id + "cut"} />
        </g>
        <path d={outline} fill="none" stroke="#fff" strokeWidth={2} />
      </g>
    </svg>
  );
}
