import type { ReactNode } from "react";
import type { ArticleSlug } from "../../lib/articles";

/*
 * One small illustration per article, drawn from the things it is about: a
 * captcha, a cookie banner, a receipt of cookies. All share a 320 × 180 stage
 * and the theme's colours, so they follow light and dark mode.
 */

/** A raised sheet, such as a window or a banner. */
function Panel({
  x,
  y,
  w,
  h,
  r = 12,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
}) {
  return (
    <>
      <rect
        x={x}
        y={y + 5}
        width={w}
        height={h}
        rx={r}
        className="fill-black/20"
      />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={r}
        className="fill-surface stroke-border"
      />
    </>
  );
}

/** A line of text, without the text. */
const Line = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <rect
    x={x}
    y={y}
    width={w}
    height={6}
    rx={3}
    className="fill-foreground/15"
  />
);

function Text({
  x,
  y,
  size = 11,
  className = "fill-foreground",
  middle = false,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  className?: string;
  middle?: boolean;
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={600}
      textAnchor={middle ? "middle" : "start"}
      className={className}
    >
      {children}
    </text>
  );
}

/** A button: filled in the picture's colour, or plain. */
function Button({
  x,
  y,
  w,
  plain = false,
  children,
}: {
  x: number;
  y: number;
  w: number;
  plain?: boolean;
  children: string;
}) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width={w}
        height={26}
        rx={13}
        className={plain ? "fill-foreground/10" : "fill-current"}
      />
      <Text
        x={x + w / 2}
        y={y + 17}
        middle
        className={plain ? "fill-foreground" : "fill-background"}
      >
        {children}
      </Text>
    </>
  );
}

function Window({ children }: { children?: ReactNode }) {
  return (
    <>
      <Panel x={44} y={24} w={232} h={180} />
      {[60, 72, 84].map((x) => (
        <circle key={x} cx={x} cy={40} r={3.5} className="fill-foreground/20" />
      ))}
      <rect
        x={100}
        y={33}
        width={160}
        height={14}
        rx={7}
        className="fill-foreground/10"
      />
      {children}
    </>
  );
}

const Cursor = ({ x, y }: { x: number; y: number }) => (
  <path
    d="M0 0v20l5-4.5 3.5 7.5 4-2-3.5-7.5H16Z"
    transform={`translate(${x} ${y})`}
    className="fill-foreground stroke-background"
    strokeWidth={1.5}
    strokeLinejoin="round"
  />
);

function Cookie({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 20})`}>
      <path
        d="M2-20A20 20 0 1 0 20 1 9 9 0 0 1 10-8 9 9 0 0 1 2-20Z"
        className="fill-current"
      />
      {[
        [-8, -6, 2.6],
        [-3, 7, 3],
        [8, 6, 2.4],
        [-12, 5, 1.8],
        [2, -3, 2],
      ].map(([cx, cy, size]) => (
        <circle
          key={`${cx},${cy}`}
          cx={cx}
          cy={cy}
          r={size}
          className="fill-background/60"
        />
      ))}
    </g>
  );
}

const Tick = ({ x, y }: { x: number; y: number }) => (
  <path
    d="m-5 0 4 4 7-8"
    transform={`translate(${x} ${y})`}
    className="fill-none stroke-background"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

const art: Record<ArticleSlug, { tone: string; picture: ReactNode }> = {
  "be-private-online": {
    tone: "text-accent",
    picture: (
      <>
        <g className="opacity-40" transform="rotate(9 160 100)">
          <Window />
        </g>
        <rect
          x={82}
          y={70}
          width={156}
          height={48}
          rx={24}
          className="fill-current"
        />
        <Text x={160} y={100} size={18} middle className="fill-background">
          Get private
        </Text>
        <path
          d="M214 104v34l9-8 6 13 7-3-6-13h12z"
          className="fill-foreground stroke-background"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </>
    ),
  },
  "data-leaks-of-2026": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={72} y={18} w={176} h={100} />
        <Text x={88} y={44} size={11}>
          Name
        </Text>
        <Line x={146} y={37} w={82} />
        <Text x={88} y={70} size={11}>
          Birthday
        </Text>
        <Line x={146} y={63} w={62} />
        <Text x={88} y={96} size={11}>
          Address
        </Text>
        <Line x={146} y={89} w={74} />
        <path
          transform="translate(104 142) scale(1)"
          d="M0-16C6-6 10-1 10 5a10 10 0 0 1-20 0c0-6 4-11 10-21z"
          className="fill-current"
        />
        <path
          transform="translate(160 152) scale(1.3)"
          d="M0-16C6-6 10-1 10 5a10 10 0 0 1-20 0c0-6 4-11 10-21z"
          className="fill-current"
        />
        <path
          transform="translate(214 138) scale(0.85)"
          d="M0-16C6-6 10-1 10 5a10 10 0 0 1-20 0c0-6 4-11 10-21z"
          className="fill-current"
        />
      </>
    ),
  },
  "is-self-hosting-always-better": {
    tone: "text-warning",
    picture: (
      <>
        <path
          d="M160 16 66 82h22v78h144V82h22z"
          className="fill-surface stroke-border"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <rect
          x={106}
          y={74}
          width={62}
          height={22}
          rx={5}
          className="fill-foreground/10"
        />
        <circle cx={118} cy={85} r={3.5} className="fill-current" />
        <Line x={128} y={82} w={30} />
        <rect
          x={106}
          y={102}
          width={62}
          height={22}
          rx={5}
          className="fill-foreground/10"
        />
        <circle cx={118} cy={113} r={3.5} className="fill-current" />
        <Line x={128} y={110} w={30} />
        <rect
          x={184}
          y={98}
          width={32}
          height={62}
          rx={0}
          className="fill-foreground/70"
        />
        <path d="M184 98l20 9v60l-20-7z" className="fill-current" />
        <circle cx={199} cy={136} r={2.2} className="fill-background" />
      </>
    ),
  },
  "who-pays-for-the-internet": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={34} y={30} w={130} h={120} />
        <path
          d="M64 76 L68 50 L86 64 H112 L130 50 L134 76 Q138 122 99 124 Q60 122 64 76 Z"
          className="fill-current"
        />
        <circle cx={85} cy={86} r={5} className="fill-background" />
        <circle cx={113} cy={86} r={5} className="fill-background" />
        <path d="M95 97 H103 L99 102 Z" className="fill-background" />
        <path
          d="M99 102 Q94 110 88 106 M99 102 Q104 110 110 106 M76 98 L54 94 M76 103 L55 107 M122 98 L144 94 M122 103 L143 107"
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          className="stroke-background"
        />
        <path
          d="M186 24 H280 V150 L268 142 L256 150 L244 142 L233 150 L221 142 L210 150 L198 142 L186 150 Z"
          className="fill-foreground"
        />
        <rect
          x={200}
          y={42}
          width={44}
          height={7}
          rx={3.5}
          className="fill-background/40"
        />
        <rect
          x={200}
          y={60}
          width={66}
          height={5}
          rx={2.5}
          className="fill-background/25"
        />
        <rect
          x={200}
          y={73}
          width={66}
          height={5}
          rx={2.5}
          className="fill-background/25"
        />
        <rect
          x={200}
          y={86}
          width={50}
          height={5}
          rx={2.5}
          className="fill-background/25"
        />
        <rect
          x={200}
          y={106}
          width={66}
          height={22}
          rx={6}
          className="fill-danger"
        />
        <Text x={233} y={122} size={14} middle>
          €€€
        </Text>
      </>
    ),
  },
  "what-your-links-give-away": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={30} y={40} w={260} h={44} r={22} />
        <Text x={50} y={68} size={15}>
          video.example/cat
        </Text>
        <rect
          x={186}
          y={50}
          width={92}
          height={24}
          rx={12}
          className="fill-current"
        />
        <Text x={232} y={67} size={13} middle>
          ?by=you
        </Text>
        <path
          d="M232 76 Q232 94 214 98"
          fill="none"
          strokeWidth={3}
          strokeLinecap="round"
          className="stroke-foreground/40"
        />
        <Panel x={112} y={96} w={104} h={62} r={10} />
        <circle cx={138} cy={118} r={9} className="fill-current" />
        <path d="M122 144 Q138 124 154 144 Z" className="fill-current" />
        <rect
          x={164}
          y={112}
          width={40}
          height={7}
          rx={3.5}
          className="fill-foreground/60"
        />
        <rect
          x={164}
          y={126}
          width={30}
          height={7}
          rx={3.5}
          className="fill-foreground/30"
        />
      </>
    ),
  },
  "good-cookie-bad-cookie": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={92} y={14} w={136} h={152} r={8} />
        <Text x={160} y={38} size={17} middle>
          WANTED
        </Text>
        <circle cx={160} cy={98} r={30} className="fill-current" />
        <path
          d="M118 78 Q160 92 202 78 Q196 70 182 71 L177 51 Q160 58 143 51 L138 71 Q124 70 118 78 Z"
          className="fill-foreground"
        />
        <circle cx={150} cy={97} r={3} className="fill-background" />
        <circle cx={170} cy={97} r={3} className="fill-background" />
        <circle cx={143} cy={109} r={4} className="fill-background/50" />
        <circle cx={176} cy={111} r={4} className="fill-background/50" />
        <path
          d="M152 113 Q160 107 168 113"
          fill="none"
          strokeWidth={3}
          strokeLinecap="round"
          className="stroke-background"
        />
        <Text x={160} y={152} size={13} middle>
          33 cookies
        </Text>
      </>
    ),
  },
  "manifest-v3-and-ad-blockers": {
    tone: "text-danger",
    picture: (
      <>
        <Panel x={36} y={24} w={248} h={132} />
        <rect
          x={157}
          y={48}
          width={6}
          height={84}
          rx={3}
          className="fill-foreground/30"
        />
        <rect
          x={130}
          y={130}
          width={60}
          height={8}
          rx={4}
          className="fill-foreground/30"
        />
        <path
          d="M92 66 L228 54"
          strokeWidth={6}
          strokeLinecap="round"
          className="stroke-foreground/30"
        />
        <path
          d="M92 66 L70 102 M92 66 L114 102 M228 54 L206 90 M228 54 L250 90"
          fill="none"
          strokeWidth={2}
          className="stroke-foreground/30"
        />
        <path
          d="M62 102 H122 Q118 120 92 120 Q66 120 62 102 Z"
          className="fill-current"
        />
        <path
          d="M198 90 H258 Q254 108 228 108 Q202 108 198 90 Z"
          className="fill-success"
        />
        <Text x={92} y={96} size={17} middle>
          $
        </Text>
        <path
          d="M228 62 L240 66 V74 C240 81 235 85 228 87 C221 85 216 81 216 74 V66 Z"
          className="fill-success"
        />
      </>
    ),
  },
  "privacy-extensions": {
    tone: "text-success",
    picture: (
      <>
        <Panel x={36} y={36} w={248} h={126} />
        <path
          d="M160 52 L200 66 V98 C200 122 183 138 160 147 C137 138 120 122 120 98 V66 Z"
          className="fill-current"
        />
        <path
          d="M142 99 L155 112 L179 86"
          fill="none"
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-background"
        />
        {[66, 93, 120].map((y) => (
          <g key={y}>
            <rect
              x={56}
              y={y}
              width={44}
              height={14}
              rx={7}
              className="fill-danger"
            />
            <rect
              x={220}
              y={y}
              width={44}
              height={14}
              rx={7}
              className="fill-foreground/10"
            />
          </g>
        ))}
      </>
    ),
  },
  "cookie-names-explained": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={36} y={36} w={248} h={126} />
        <rect
          x={56}
          y={52}
          width={92}
          height={26}
          rx={8}
          className="fill-current"
        />
        <Text x={102} y={70} size={14} middle className="fill-background">
          _ga
        </Text>
        <Text x={166} y={70} size={13}>
          Google
        </Text>
        <rect
          x={56}
          y={86}
          width={92}
          height={26}
          rx={8}
          className="fill-current"
        />
        <Text x={102} y={104} size={14} middle className="fill-background">
          _fbp
        </Text>
        <Text x={166} y={104} size={13}>
          Facebook
        </Text>
        <rect
          x={56}
          y={120}
          width={92}
          height={26}
          rx={8}
          className="fill-foreground/10"
        />
        <Text x={102} y={138} size={14} middle className="fill-foreground">
          __cf_bm
        </Text>
        <Text x={166} y={138} size={13}>
          Bot check
        </Text>
      </>
    ),
  },
  "german-and-english-websites": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={26} y={34} w={126} h={128} />
        <Panel x={168} y={34} w={126} h={128} />
        <Text x={89} y={76} size={26} middle>
          .de
        </Text>
        <Text x={231} y={76} size={26} middle>
          .com
        </Text>
        <circle cx={49} cy={104} r={6} className="fill-current" />
        <circle cx={69} cy={104} r={6} className="fill-current" />
        <circle cx={89} cy={104} r={6} className="fill-current" />
        <circle cx={109} cy={104} r={6} className="fill-foreground/15" />
        <circle cx={129} cy={104} r={6} className="fill-foreground/15" />
        <circle cx={49} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={69} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={89} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={109} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={129} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={49} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={69} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={89} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={109} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={129} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={191} cy={104} r={6} className="fill-current" />
        <circle cx={211} cy={104} r={6} className="fill-current" />
        <circle cx={231} cy={104} r={6} className="fill-current" />
        <circle cx={251} cy={104} r={6} className="fill-current" />
        <circle cx={271} cy={104} r={6} className="fill-current" />
        <circle cx={191} cy={124} r={6} className="fill-current" />
        <circle cx={211} cy={124} r={6} className="fill-current" />
        <circle cx={231} cy={124} r={6} className="fill-current" />
        <circle cx={251} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={271} cy={124} r={6} className="fill-foreground/15" />
        <circle cx={191} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={211} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={231} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={251} cy={144} r={6} className="fill-foreground/15" />
        <circle cx={271} cy={144} r={6} className="fill-foreground/15" />
      </>
    ),
  },
  "delete-your-advertising-id": {
    tone: "text-danger",
    picture: (
      <>
        <Panel x={104} y={14} w={112} h={190} r={20} />
        <rect
          x={142}
          y={24}
          width={36}
          height={6}
          rx={3}
          className="fill-foreground/15"
        />
        <Text x={160} y={62} size={11} middle className="fill-muted">
          Advertising ID
        </Text>
        <Text x={160} y={90} size={17} middle>
          3840…00d
        </Text>
        <path
          d="M112 97 208 73"
          className="fill-none stroke-current"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <Button x={120} y={118} w={80}>
          Delete
        </Button>
        <Cursor x={178} y={136} />
      </>
    ),
  },
  "websites-that-do-not-track-you": {
    tone: "text-success",
    picture: (
      <>
        <Panel x={56} y={30} w={208} h={132} />
        <circle cx={74} cy={47} r={4} className="fill-foreground/20" />
        <circle cx={87} cy={47} r={4} className="fill-foreground/20" />
        <circle cx={100} cy={47} r={4} className="fill-foreground/20" />
        <Text x={160} y={104} size={44} middle className="fill-current">
          0
        </Text>
        <Text x={160} y={134} size={13} middle>
          cookies, 0 strangers
        </Text>
      </>
    ),
  },
  "which-websites-track-the-most": {
    tone: "text-danger",
    picture: (
      <>
        <Panel x={36} y={24} w={248} h={138} />
        {(
          [
            ["News", 39],
            ["Shops", 34],
            ["Travel", 21],
            ["Banks", 18],
          ] as const
        ).map(([name, cookies], index) => (
          <g key={name}>
            <Text x={54} y={53 + index * 29} size={12}>
              {name}
            </Text>
            <rect
              x={108}
              y={42 + index * 29}
              width={cookies * 3.2}
              height={14}
              rx={7}
              className={index ? "fill-foreground/20" : "fill-current"}
            />
            <Text x={118 + cookies * 3.2} y={53 + index * 29} size={12}>
              {cookies}
            </Text>
          </g>
        ))}
      </>
    ),
  },
  "what-is-google-tag-manager": {
    tone: "text-accent",
    picture: (
      <>
        <path
          d="M134 62v-16q0-8 8-8h36q8 0 8 8v16"
          className="fill-none stroke-current"
          strokeWidth={7}
          strokeLinecap="round"
        />
        <Panel x={62} y={60} w={196} h={100} />
        {(["Ads", "Stats", "Clicks"] as const).map((name, index) => (
          <g key={name}>
            <rect
              x={76 + index * 58}
              y={80}
              width={52}
              height={28}
              rx={8}
              className={index === 0 ? "fill-current" : "fill-foreground/15"}
            />
            <Text x={102 + index * 58} y={98} size={12} middle>
              {name}
            </Text>
          </g>
        ))}
        <Line x={76} y={124} w={168} />
        <Line x={76} y={139} w={104} />
      </>
    ),
  },
  "internet-privacy-2026": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={70} y={28} w={180} h={134} />
        <rect
          x={70}
          y={28}
          width={180}
          height={28}
          rx={12}
          className="fill-current"
        />
        <rect x={70} y={44} width={180} height={12} className="fill-current" />
        <Text x={160} y={104} size={42} middle>
          2026
        </Text>
        <Text x={160} y={136} size={13} middle className="fill-current">
          89% track too early
        </Text>
      </>
    ),
  },
  "what-is-legitimate-interest": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={48} y={28} w={224} h={132} />
        <Text x={66} y={54} size={13}>
          Consent
        </Text>
        <Text x={164} y={54} size={13} className="fill-current">
          Our interest
        </Text>
        <rect
          x={164}
          y={62}
          width={84}
          height={3}
          rx={1.5}
          className="fill-current"
        />
        {[0, 1, 2].map((row) => (
          <g key={row}>
            <rect
              x={66}
              y={80 + row * 24}
              width={30}
              height={16}
              rx={8}
              className="fill-foreground/20"
            />
            <circle
              cx={74}
              cy={88 + row * 24}
              r={6}
              className="fill-foreground/50"
            />
            <rect
              x={164}
              y={80 + row * 24}
              width={30}
              height={16}
              rx={8}
              className="fill-current"
            />
            <circle
              cx={186}
              cy={88 + row * 24}
              r={6}
              className="fill-foreground"
            />
            <Line x={204} y={85 + row * 24} w={44} />
            <Line x={104} y={85 + row * 24} w={36} />
          </g>
        ))}
      </>
    ),
  },
  "what-is-criteo": {
    tone: "text-danger",
    picture: (
      <>
        <Panel x={56} y={26} w={208} h={136} />
        <Line x={74} y={44} w={120} />
        <Line x={74} y={58} w={90} />
        <rect
          x={74}
          y={76}
          width={172}
          height={70}
          rx={10}
          className="fill-foreground/10"
        />
        <path
          d="M92 92q3-4 8-2 8 4 15-3 3-3 7 0l20 20q4 4 11 5l16 3q10 2 10 12v3H88v-22q0-9 4-16Z"
          className="fill-current"
        />
        <path
          d="m125 97 7-6m0 13 7-6m0 13 7-6"
          className="stroke-foreground"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <rect
          x={85}
          y={130}
          width={97}
          height={8}
          rx={4}
          className="fill-foreground"
        />
        <Text x={196} y={116} size={12}>
          Still
        </Text>
        <Text x={196} y={131} size={12}>
          here!
        </Text>
      </>
    ),
  },
  "what-is-doubleclick": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={40} y={34} w={240} h={160} />
        <circle cx={58} cy={51} r={4} className="fill-foreground/20" />
        <circle cx={71} cy={51} r={4} className="fill-foreground/20" />
        <circle cx={84} cy={51} r={4} className="fill-foreground/20" />
        <Line x={60} y={78} w={92} />
        <rect
          x={52}
          y={98}
          width={216}
          height={36}
          rx={10}
          className="fill-current"
        />
        <Text x={160} y={122} size={18} middle className="fill-background">
          doubleclick.net?
        </Text>
        <Line x={60} y={148} w={128} />
        <Line x={60} y={164} w={76} />
      </>
    ),
  },
  "email-aliases-explained": {
    tone: "text-success",
    picture: (
      <>
        <path
          d="M142 44h22v92h-22M142 90h50"
          className="fill-none stroke-current"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Panel x={28} y={27} w={114} h={34} r={17} />
        <Text x={85} y={48} size={11} middle>
          maple.k4f9@…
        </Text>
        <Panel x={28} y={73} w={114} h={34} r={17} />
        <Text x={85} y={94} size={11} middle>
          river.x7c2@…
        </Text>
        <Panel x={28} y={119} w={114} h={34} r={17} />
        <Text x={85} y={140} size={11} middle>
          cloud.m3t8@…
        </Text>
        <Panel x={196} y={52} w={96} h={76} />
        <Text x={244} y={76} size={13} middle>
          You
        </Text>
        <Line x={212} y={90} w={64} />
        <Line x={212} y={104} w={44} />
      </>
    ),
  },
  "data-removal-services": {
    tone: "text-danger",
    picture: (
      <>
        <path
          d="M160 62v22M92 104V84h136v20"
          className="fill-none stroke-current"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Panel x={132} y={14} w={56} h={50} r={14} />
        <circle cx={160} cy={32} r={7} className="fill-current" />
        <path d="M147 53q13-18 26 0z" className="fill-current" />
        <Panel x={32} y={104} w={120} h={56} />
        <Text x={92} y={128} size={13} middle>
          We collect
        </Text>
        <Line x={52} y={140} w={80} />
        <Panel x={168} y={104} w={120} h={56} />
        <Text x={228} y={128} size={13} middle>
          We delete
        </Text>
        <Line x={188} y={140} w={80} />
      </>
    ),
  },
  "ask-a-company-for-your-data": {
    tone: "text-success",
    picture: (
      <>
        <Panel x={56} y={20} w={208} h={140} />
        <Text x={72} y={43} className="fill-foreground/50">
          To
        </Text>
        <rect
          x={92}
          y={30}
          width={86}
          height={19}
          rx={9.5}
          className="fill-foreground/10"
        />
        <Text x={135} y={43.5} size={10} middle>
          The company
        </Text>
        <path d="M56 58h208M56 88h208" className="stroke-border" />
        <Text x={72} y={78} size={12}>
          What do you know about me?
        </Text>
        <Line x={72} y={101} w={168} />
        <Line x={72} y={115} w={112} />
        <Button x={178} y={126} w={72}>
          Send
        </Button>
      </>
    ),
  },
  "sign-in-with-google": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={88} y={22} w={144} h={180} />
        <circle cx={160} cy={54} r={14} className="fill-foreground/20" />
        <path d="M138 84q22-26 44 0z" className="fill-foreground/20" />
        <Button x={104} y={98} w={112}>
          Continue with …
        </Button>
        <Button x={104} y={132} w={112} plain>
          Password
        </Button>
        <circle
          cx={262}
          cy={74}
          r={15}
          className="fill-none stroke-current"
          strokeWidth={7}
        />
        <path
          d="M262 89v56M262 128h15M262 143h11"
          className="fill-none stroke-current"
          strokeWidth={7}
          strokeLinecap="round"
        />
      </>
    ),
  },
  "deleting-cookies-is-not-enough": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={176} y={24} w={104} h={132} />
        {[36, 76, 116].map((y) => (
          <g key={y}>
            <rect
              x={188}
              y={y}
              width={80}
              height={32}
              rx={6}
              className={y === 76 ? "fill-current" : "fill-foreground/10"}
            />
            {y === 76 ? (
              <Text x={228} y={97} size={13} middle className="fill-background">
                4711
              </Text>
            ) : (
              <rect
                x={218}
                y={y + 13}
                width={20}
                height={5}
                rx={2.5}
                className="fill-foreground/30"
              />
            )}
          </g>
        ))}
        <Cookie x={92} y={66} r={24} />
        <path
          d="m64 38 56 56M120 38l-56 56"
          className="fill-none stroke-danger"
          strokeWidth={7}
          strokeLinecap="round"
        />
        <path d="M58 116h68l-7 44H65z" className="fill-surface stroke-border" />
        <path
          d="M50 116h84M80 128l3 22M104 128l-3 22"
          className="fill-none stroke-foreground/40"
          strokeWidth={5}
          strokeLinecap="round"
        />
      </>
    ),
  },
  "the-auction-behind-every-ad": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={98} y={30} w={124} h={84} />
        <Line x={112} y={44} w={64} />
        <rect
          x={112}
          y={60}
          width={96}
          height={40}
          rx={8}
          opacity={0.2}
          className="fill-current"
        />
        <Text x={160} y={85} size={13} middle className="fill-current">
          SOLD
        </Text>
        {(
          [
            [24, "0.09"],
            [94, "0.21"],
            [164, "0.78"],
            [234, "0.02"],
          ] as const
        ).map(([x, bid]) => {
          const won = bid === "0.78";
          const y = won ? 118 : 134;
          return (
            <g key={bid}>
              <rect
                x={x + 28}
                y={y + 26}
                width={6}
                height={40}
                rx={3}
                className="fill-foreground/25"
              />
              <rect
                x={x}
                y={y}
                width={62}
                height={30}
                rx={8}
                className={won ? "fill-current" : "fill-surface stroke-border"}
              />
              <Text
                x={x + 31}
                y={y + 20}
                size={13}
                middle
                className={won ? "fill-background" : "fill-foreground"}
              >
                {bid}
              </Text>
            </g>
          );
        })}
      </>
    ),
  },
  "private-window-and-vpn": {
    tone: "text-accent",
    picture: (
      <>
        <Window />
        <path
          d="M122 104q38-13 76 0c3 22-6 32-19 32-10 0-14-9-19-9s-9 9-19 9c-13 0-22-10-19-32z"
          className="fill-current"
        />
        {[142, 178].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={116} rx={9} ry={6} className="fill-surface" />
            <circle cx={x + 2} cy={116} r={3.5} className="fill-foreground" />
          </g>
        ))}
        {(
          [
            [28, 60],
            [292, 60],
            [28, 132],
            [292, 132],
          ] as const
        ).map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <path
              d={`M${x - 18} ${y}q18-18 36 0q-18 18-36 0z`}
              className="fill-surface stroke-foreground/40"
              strokeWidth={2}
            />
            <circle
              cx={x + (x < 160 ? 4 : -4)}
              cy={y}
              r={5}
              className="fill-foreground/70"
            />
          </g>
        ))}
      </>
    ),
  },
  "read-a-privacy-policy": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={84} y={18} w={132} h={190} />
        {[36, 50, 64, 78, 106, 120, 134, 148, 162].map((y, index) => (
          <Line key={y} x={100} y={y} w={[100, 88, 96, 60][index % 4]} />
        ))}
        <rect
          x={96}
          y={88}
          width={108}
          height={14}
          rx={4}
          opacity={0.35}
          className="fill-current"
        />
        <path
          d="m222 126 30 30"
          className="fill-none stroke-foreground/60"
          strokeWidth={10}
          strokeLinecap="round"
        />
        <circle
          cx={196}
          cy={100}
          r={36}
          className="fill-surface stroke-foreground/60"
          strokeWidth={5}
        />
        <Text x={196} y={96} size={12} middle>
          trusted
        </Text>
        <Text x={196} y={112} size={12} middle className="fill-current">
          partners?
        </Text>
      </>
    ),
  },
  "fake-captchas-that-install-malware": {
    tone: "text-danger",
    picture: (
      <>
        {/* A thief looks over the captcha: cap, mask, eyes and fingers. */}
        <path
          d="M122 90V54a38 38 0 0 1 76 0v36Z"
          className="fill-foreground/25"
        />
        <path d="M120 46a40 34 0 0 1 80 0Z" className="fill-current" />
        <rect
          x={114}
          y={40}
          width={92}
          height={10}
          rx={5}
          className="fill-current"
        />
        <path
          d="M120 54h80v12c0 10-24 12-34 3q-6-5-12 0c-10 9-34 7-34-3Z"
          className="fill-black"
        />
        {[143, 177].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={63} rx={9} ry={6} className="fill-white" />
            <circle cx={x + 3} cy={64} r={3.5} className="fill-black" />
          </g>
        ))}
        <Panel x={56} y={80} w={208} h={46} />
        {[84, 94, 104, 210, 220, 230].map((x) => (
          <rect
            key={x}
            x={x}
            y={73}
            width={8}
            height={16}
            rx={4}
            className="fill-current"
          />
        ))}
        <rect
          x={74}
          y={92}
          width={22}
          height={22}
          rx={5}
          className="fill-current"
        />
        <path
          d="m80 98 10 10m0-10-10 10"
          className="fill-none stroke-background"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Text x={108} y={108} size={14}>
          I’m not a robot
        </Text>
        {/* The keys no real captcha asks for. */}
        {(
          [
            [56, 58, "Win"],
            [120, 38, "R"],
            [172, 48, "Ctrl"],
            [226, 38, "V"],
          ] as const
        ).map(([x, w, key]) => (
          <g key={key}>
            <Panel x={x} y={136} w={w} h={30} r={8} />
            {key === "Win" ? (
              <path
                d="M78 144h6.5v6.5H78Zm7.5 0H92v6.5h-6.5ZM78 151.5h6.5v6.5H78Zm7.5 0H92v6.5h-6.5Z"
                className="fill-foreground"
              />
            ) : (
              <Text x={x + w / 2} y={156} size={13} middle>
                {key}
              </Text>
            )}
          </g>
        ))}
      </>
    ),
  },
  "tracking-pixels-in-emails": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={70} y={44} w={180} h={112} />
        <path
          d="m76 52 84 62 84-62"
          className="fill-none stroke-foreground/25"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Line x={90} y={132} w={60} />
        <rect x={212} y={124} width={14} height={14} className="fill-current" />
        <circle
          cx={219}
          cy={131}
          r={22}
          className="fill-none stroke-current"
          strokeWidth={2}
          strokeDasharray="4 5"
        />
        <circle
          cx={219}
          cy={131}
          r={36}
          opacity={0.45}
          className="fill-none stroke-current"
          strokeWidth={2}
          strokeDasharray="4 7"
        />
      </>
    ),
  },
  "why-captchas-get-weirder": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={62} y={18} w={196} h={144} />
        <Text x={78} y={42} size={12}>
          Select every Yoko
        </Text>
        {[0, 1, 2].map((tile) => (
          <rect
            key={tile}
            x={78 + tile * 57}
            y={56}
            width={50}
            height={90}
            rx={8}
            className={
              tile === 1 ? "fill-current opacity-30" : "fill-foreground/10"
            }
          />
        ))}
        {[0, 1, 2].map((snail) => (
          <g
            key={snail}
            transform={`translate(${103 + snail * 57} ${[108, 98, 104][snail]}) rotate(${[0, -14, 168][snail]})`}
            className="fill-none stroke-foreground"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M-20 16h32q8 0 8-9V-6M20-6l-4-7M20-6l5-7" />
            <circle cx={-4} cy={0} r={15} className="fill-surface" />
            <path d="M-4 0a4 4 0 1 1 4 4 8 8 0 1 1 5-9" />
            {snail === 2 && <path d="M-4-15v-18" strokeDasharray="4 5" />}
          </g>
        ))}
        <circle cx={250} cy={150} r={15} className="fill-current" />
        <Text x={250} y={155} size={16} middle className="fill-background">
          ?
        </Text>
      </>
    ),
  },
  "captchas-to-try": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={92} y={14} w={136} h={152} />
        {Array.from({ length: 9 }, (_, tile) => (
          <rect
            key={tile}
            x={102 + (tile % 3) * 40}
            y={24 + Math.floor(tile / 3) * 40}
            width={36}
            height={36}
            rx={5}
            className={
              tile > 2 ? "fill-current opacity-40" : "fill-foreground/10"
            }
          />
        ))}
        <g
          className="fill-none stroke-foreground"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx={133} cy={106} r={19} />
          <circle cx={187} cy={106} r={19} />
          <path d="m133 106 15-28h30l-20 28ZM148 78l10 28M144 70l4 8M138 70h12M187 106l-11-38 12-9" />
        </g>
        <circle cx={222} cy={150} r={15} className="fill-current" />
        <Tick x={222} y={150} />
      </>
    ),
  },
  "cookie-banner-tricks": {
    tone: "text-danger",
    picture: (
      <>
        <Panel x={46} y={30} w={228} h={120} />
        <Line x={64} y={48} w={170} />
        <Line x={64} y={62} w={120} />
        <rect
          x={64}
          y={80}
          width={192}
          height={34}
          rx={17}
          className="fill-current"
        />
        <Text x={160} y={102} size={14} middle className="fill-background">
          Yes, please!
        </Text>
        <Text x={160} y={134} size={8} middle className="fill-muted">
          no, I hate good websites
        </Text>
      </>
    ),
  },
  "when-tracking-protects-you": {
    tone: "text-success",
    picture: (
      <>
        <Panel x={52} y={56} w={216} h={68} />
        <rect
          x={70}
          y={76}
          width={28}
          height={28}
          rx={7}
          className="fill-current"
        />
        <Tick x={84} y={90} />
        <Text x={112} y={95} size={15}>
          I’m not a robot
        </Text>
        <Cursor x={92} y={100} />
      </>
    ),
  },
  "why-websites-want-cookies": {
    tone: "text-warning",
    picture: (
      <>
        <Window>
          <Line x={62} y={64} w={120} />
          <Line x={62} y={78} w={90} />
        </Window>
        <Panel x={62} y={92} w={196} h={70} />
        <Cookie x={92} y={127} r={18} />
        <Line x={122} y={106} w={112} />
        <Button x={122} y={122} w={112}>
          Accept all
        </Button>
        <Cursor x={214} y={138} />
      </>
    ),
  },
  "check-a-website-yourself": {
    tone: "text-accent",
    picture: (
      <>
        <Window />
        {["_ga", "IDE", "_fbp", "session"].map((name, index) => (
          <g key={name}>
            <rect
              x={56}
              y={58 + index * 27}
              width={208}
              height={22}
              rx={6}
              className={
                index === 1 ? "fill-current opacity-25" : "fill-foreground/5"
              }
            />
            <Text x={66} y={73 + index * 27}>
              {name}
            </Text>
            <Line x={130} y={66 + index * 27} w={[84, 104, 70, 40][index]} />
          </g>
        ))}
        <g
          className="fill-none stroke-current"
          strokeWidth={6}
          strokeLinecap="round"
        >
          <circle cx={238} cy={104} r={27} className="fill-background/40" />
          <path d="m258 124 20 20" />
        </g>
      </>
    ),
  },
  "how-long-cookies-last": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={52} y={28} w={216} h={124} />
        {(
          [
            ["Cart", 26, false],
            ["Login", 44, false],
            ["Statistics", 96, true],
            ["Ads", 120, true],
          ] as const
        ).map(([name, w, long], index) => (
          <g key={name}>
            <Text x={68} y={55 + index * 26}>
              {name}
            </Text>
            <rect
              x={130}
              y={45 + index * 26}
              width={w}
              height={12}
              rx={6}
              className={long ? "fill-current" : "fill-foreground/20"}
            />
          </g>
        ))}
      </>
    ),
  },
  "cookie-banner-check": {
    tone: "text-accent",
    picture: (
      <>
        <Panel x={46} y={42} w={228} h={96} />
        <Line x={64} y={60} w={150} />
        <Line x={64} y={74} w={104} />
        <Button x={64} y={96} w={92} plain>
          Reject all
        </Button>
        <Button x={164} y={96} w={92}>
          Accept all
        </Button>
      </>
    ),
  },
  "where-websites-are-hosted": {
    tone: "text-accent",
    picture: (
      <>
        <path
          d="M84 90h152"
          className="stroke-current"
          strokeWidth={3}
          strokeDasharray="2 9"
          strokeLinecap="round"
        />
        <Panel x={30} y={64} w={62} h={52} />
        <Line x={42} y={78} w={38} />
        <Line x={42} y={92} w={26} />
        <Panel x={228} y={56} w={62} h={68} />
        {[66, 86, 106].map((y) => (
          <g key={y}>
            <rect
              x={238}
              y={y}
              width={42}
              height={12}
              rx={4}
              className="fill-foreground/15"
            />
            <circle cx={246} cy={y + 6} r={2.5} className="fill-current" />
          </g>
        ))}
        <path
          d="M136 116a20 20 0 0 1-2-40 28 28 0 0 1 53-6 23 23 0 0 1-3 46Z"
          className="fill-current"
        />
        <Text x={160} y={103} size={15} middle className="fill-background">
          US
        </Text>
      </>
    ),
  },
  "browser-fingerprinting": {
    tone: "text-danger",
    picture: (
      <g
        className="fill-none stroke-current"
        strokeWidth={6}
        strokeLinecap="round"
      >
        <path d="M160 92v18c0 14-3 26-8 36" />
        <path d="M144 122V92a16 16 0 0 1 32 0v20c0 16-3 30-8 42" />
        <path d="M128 128V92a32 32 0 0 1 64 0v18c0 14-2 26-5 38" />
        <path d="M112 118V92a48 48 0 0 1 80-36" />
        <path d="M204 72a48 48 0 0 1 4 20v26" />
        <path d="M98 104V92a62 62 0 0 1 97-51" />
        <path d="M211 56a62 62 0 0 1 11 36v12" />
      </g>
    ),
  },
  "companies-that-see-you-most": {
    tone: "text-danger",
    picture: (
      <>
        <g className="stroke-current" strokeWidth={2.5} strokeDasharray="5 6">
          <path d="M160 92 66 48M160 92 254 48M160 92 66 138M160 92l94 46" />
        </g>
        {[
          [36, 28],
          [224, 28],
          [36, 118],
          [224, 118],
        ].map(([x, y]) => (
          <g key={`${x},${y}`}>
            <Panel x={x} y={y} w={60} h={40} r={9} />
            <Line x={x + 11} y={y + 12} w={38} />
            <Line x={x + 11} y={y + 23} w={24} />
          </g>
        ))}
        <path
          d="M108 92c14-24 32-36 52-36s38 12 52 36c-14 24-32 36-52 36s-38-12-52-36Z"
          className="fill-surface stroke-current"
          strokeWidth={5}
        />
        <circle cx={160} cy={92} r={18} className="fill-current" />
        <circle cx={166} cy={86} r={5} className="fill-surface" />
      </>
    ),
  },
  "pay-or-okay": {
    tone: "text-warning",
    picture: (
      <>
        <Panel x={42} y={38} w={112} h={104} />
        <Cookie x={98} y={74} r={20} />
        <Button x={56} y={106} w={84}>
          Okay
        </Button>
        <Panel x={166} y={38} w={112} h={104} />
        <Text x={222} y={82} size={24} middle>
          €4.99
        </Text>
        <Button x={180} y={106} w={84} plain>
          Subscribe
        </Button>
      </>
    ),
  },
  "state-of-tracking-december-2026": {
    tone: "text-accent",
    picture: (
      <>
        <path
          d="M84 138a76 76 0 0 1 152 0"
          className="fill-none stroke-foreground/15"
          strokeWidth={18}
          strokeLinecap="round"
        />
        <path
          d="M84 138a76 76 0 0 1 78-76"
          className="fill-none stroke-current"
          strokeWidth={18}
          strokeLinecap="round"
        />
        <Text x={160} y={132} size={44} middle>
          51
        </Text>
        <Text x={160} y={152} size={12} middle className="fill-muted">
          out of 100
        </Text>
      </>
    ),
  },
  "banks-and-health-insurers": {
    tone: "text-success",
    picture: (
      <>
        <g transform="rotate(-6 130 92)">
          <rect
            x={54}
            y={44}
            width={150}
            height={94}
            rx={12}
            className="fill-current"
          />
          <rect
            x={54}
            y={62}
            width={150}
            height={16}
            className="fill-background/50"
          />
          <rect
            x={68}
            y={104}
            width={64}
            height={8}
            rx={4}
            className="fill-background/50"
          />
        </g>
        <Panel x={174} y={68} w={84} h={84} r={20} />
        <path
          d="M216 132c-16-11-24-20-24-30a12 12 0 0 1 24-5 12 12 0 0 1 24 5c0 10-8 19-24 30Z"
          className="fill-current"
        />
      </>
    ),
  },
  "advertising-ids-explained": {
    tone: "text-warning",
    picture: (
      <>
        <g transform="rotate(-5 160 90)">
          <path
            d="M88 50h164a14 14 0 0 1 14 14v52a14 14 0 0 1-14 14H88L52 90Z"
            className="fill-surface stroke-border"
          />
          <circle cx={82} cy={90} r={8} className="fill-current" />
          <Text x={104} y={80} size={12} className="fill-muted">
            Your number
          </Text>
          <Text x={104} y={107} size={22}>
            4F7A-91C2
          </Text>
        </g>
        <path
          d="M74 93C40 104 26 84 30 40"
          className="fill-none stroke-current"
          strokeWidth={3}
          strokeLinecap="round"
        />
      </>
    ),
  },
  "what-reject-all-does": {
    tone: "text-danger",
    picture: (
      <>
        <Cookie x={88} y={62} r={22} />
        <Cookie x={160} y={50} r={26} />
        <Cookie x={236} y={64} r={20} />
        <Panel x={70} y={92} w={180} h={62} />
        <Button x={90} y={110} w={140}>
          Reject all
        </Button>
        <Cursor x={206} y={126} />
      </>
    ),
  },
  "online-shops-few-cookies": {
    tone: "text-accent",
    picture: (
      <>
        <path
          d="M134 64V52a26 26 0 0 1 52 0v12"
          className="fill-none stroke-foreground/40"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <path
          d="M108 62h104l10 82a12 12 0 0 1-12 13H110a12 12 0 0 1-12-13Z"
          className="fill-current"
        />
        <path
          d="M128 108c10-15 21-22 32-22s22 7 32 22c-10 15-21 22-32 22s-22-7-32-22Z"
          className="fill-background"
        />
        <circle cx={160} cy={108} r={11} className="fill-current" />
      </>
    ),
  },
  "news-sites-before-you-accept": {
    tone: "text-danger",
    picture: (
      <>
        <Panel x={66} y={20} w={188} h={184} />
        <Text x={160} y={50} size={20} middle>
          THE NEWS
        </Text>
        <rect
          x={82}
          y={62}
          width={72}
          height={50}
          rx={6}
          className="fill-foreground/15"
        />
        <Line x={166} y={64} w={72} />
        <Line x={166} y={78} w={60} />
        <Line x={166} y={92} w={68} />
        <Panel x={48} y={104} w={224} h={48} />
        <Cookie x={74} y={128} r={13} />
        <Line x={98} y={125} w={62} />
        <Button x={174} y={115} w={84}>
          Accept
        </Button>
      </>
    ),
  },
};

/** The article's illustration, filling the width it is given. */
export function ArticleArt({
  slug,
  className = "",
}: {
  slug: ArticleSlug;
  className?: string;
}) {
  const { tone, picture } = art[slug];
  return (
    <div
      aria-hidden="true"
      className={`grid place-items-center overflow-hidden bg-linear-to-br from-current/35 to-current/10 ${tone} ${className}`}
    >
      <svg viewBox="0 0 320 180" className="size-full">
        {picture}
      </svg>
    </div>
  );
}
