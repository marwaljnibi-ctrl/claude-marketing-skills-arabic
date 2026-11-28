/**
 * رسومات نباتية أصلية (SVG) — نظام بصري واحد:
 * خطوط ناعمة 1.6، أخضر مريمي، عاجي للتربة، ولون البتلات بحسب الزهرة.
 */
import type { FlowerArtKey, StageId } from '../db/types';

const STEM = '#6E9A78';
const LEAF = '#D6E8DA';
const LEAF2 = '#BCD9C3';
const SOIL = '#F2ECDF';
const SOIL_DOT = '#E2D7C0';
const SEED = '#CDB893';
const SEED_LINE = '#9F8963';
const POT = '#F1E1D6';
const POT_LINE = '#D9BFAE';

interface P { petal?: string; deep?: string; size?: number; className?: string; title?: string }

function Ground() {
  return (
    <g>
      <path d="M10 94 Q60 84 110 94 L110 104 Q60 112 10 104 Z" fill={SOIL} />
      {[22, 34, 47, 71, 84, 97, 58].map((x, i) => (
        <circle key={i} cx={x} cy={97 + (i % 3) * 2.5} r={1.1 + (i % 2) * 0.5} fill={SOIL_DOT} />
      ))}
    </g>
  );
}

function Pot({ children }: { children?: React.ReactNode }) {
  return (
    <g>
      {children}
      <path d="M34 80 H86 L80 108 Q60 112 40 108 Z" fill={POT} stroke={POT_LINE} strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="31" y="75" width="58" height="8" rx="3" fill="#F6EAE1" stroke={POT_LINE} strokeWidth="1.4" />
      <path d="M36 75 Q60 70 84 75" fill="#EDE3D2" />
    </g>
  );
}

/** ورقة بيضاوية مرسومة بين نقطتين */
function Leaf({ x, y, len, angle, w = 0.42, fill = LEAF, vein = true }: { x: number; y: number; len: number; angle: number; w?: number; fill?: string; vein?: boolean }) {
  const h = len * w;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={`M0 0 C ${len * 0.3} ${-h} ${len * 0.8} ${-h * 0.8} ${len} 0 C ${len * 0.8} ${h * 0.8} ${len * 0.3} ${h} 0 0 Z`} fill={fill} stroke={STEM} strokeWidth="1.3" strokeLinejoin="round" />
      {vein && <path d={`M1 0 L${len * 0.82} 0`} stroke={STEM} strokeWidth="0.8" strokeLinecap="round" opacity="0.55" />}
    </g>
  );
}

/** ورقة حقيقية مستديرة مفصّصة */
function LobedLeaf({ x, y, r, angle }: { x: number; y: number; r: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path
        d={`M0 0 C ${r * 0.2} ${-r * 0.5} ${r * 0.55} ${-r * 0.95} ${r} ${-r * 0.8} C ${r * 1.25} ${-r * 0.95} ${r * 1.55} ${-r * 0.55} ${r * 1.5} ${-r * 0.15} C ${r * 1.7} ${r * 0.1} ${r * 1.45} ${r * 0.6} ${r * 1.05} ${r * 0.55} C ${r * 0.75} ${r * 0.8} ${r * 0.3} ${r * 0.5} 0 0 Z`}
        fill={LEAF2} stroke={STEM} strokeWidth="1.3" strokeLinejoin="round"
      />
      <path d={`M1 0 Q ${r * 0.7} ${-r * 0.1} ${r * 1.2} ${-r * 0.2}`} stroke={STEM} strokeWidth="0.8" fill="none" opacity="0.5" />
    </g>
  );
}

function Blossom({ cx, cy, r, petal, deep, petals = 5, rot = 0 }: { cx: number; cy: number; r: number; petal: string; deep: string; petals?: number; rot?: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse key={i} cx="0" cy={-r * 0.55} rx={r * 0.42} ry={r * 0.58} fill={petal} stroke={deep} strokeWidth="0.9" transform={`rotate(${(360 / petals) * i})`} />
      ))}
      <circle r={r * 0.2} fill={deep} opacity="0.85" />
    </g>
  );
}

function Svg({ children, size = 120, className, title }: { children: React.ReactNode; size?: number; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className} role="img" aria-label={title} fill="none">
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

export function StageArt({ stage, petal = '#E9A9C0', deep = '#B25D7E', size, className, title }: P & { stage: StageId }) {
  const stem = (y1: number, y2: number, bend = 0) => (
    <path d={`M60 ${y1} C ${60 + bend} ${(y1 + y2) / 2} ${60 - bend} ${(y1 + y2) / 2} 60 ${y2}`} stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
  );
  let body: React.ReactNode;
  switch (stage) {
    case 'sown':
      body = (
        <>
          <Ground />
          <ellipse cx="60" cy="99" rx="7" ry="4.4" fill={SEED} stroke={SEED_LINE} strokeWidth="1.2" transform="rotate(-14 60 99)" />
          <path d="M56 98 Q60 96.5 64 98.5" stroke={SEED_LINE} strokeWidth="0.7" opacity="0.6" />
          <path d="M60 58 C 57 63 56 66 60 68 C 64 66 63 63 60 58 Z" fill="#DCEAF0" stroke="#A9C6D3" strokeWidth="1" />
          <path d="M44 72 C 42.5 74.5 42 76 44 77 C 46 76 45.5 74.5 44 72 Z" fill="#DCEAF0" stroke="#A9C6D3" strokeWidth="0.9" />
          <path d="M76 70 C 74.5 72.5 74 74 76 75 C 78 74 77.5 72.5 76 70 Z" fill="#DCEAF0" stroke="#A9C6D3" strokeWidth="0.9" />
        </>
      );
      break;
    case 'sprouted':
      body = (
        <>
          <Ground />
          <path d="M60 100 C 60 90 61 82 60 76 C 59 70 52 69 50 74" stroke={STEM} strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="49" cy="76.5" rx="4.6" ry="3" fill={SEED} stroke={SEED_LINE} strokeWidth="1" transform="rotate(30 49 76.5)" />
          <path d="M60 101 q -4 4 -7 5 M60 101 q 3 4 6 4.5" stroke="#C9B9A0" strokeWidth="1" strokeLinecap="round" />
        </>
      );
      break;
    case 'cotyledons':
      body = (
        <>
          <Ground />
          {stem(100, 66, 2)}
          <Leaf x={60} y={66} len={22} angle={-160} w={0.5} />
          <Leaf x={60} y={66} len={22} angle={-20} w={0.5} />
        </>
      );
      break;
    case 'true-leaves':
      body = (
        <>
          <Ground />
          {stem(100, 52, 2)}
          <Leaf x={60} y={76} len={18} angle={-165} w={0.5} />
          <Leaf x={60} y={76} len={18} angle={-15} w={0.5} />
          <LobedLeaf x={60} y={54} r={13} angle={-130} />
          <LobedLeaf x={60} y={54} r={11} angle={-55} />
        </>
      );
      break;
    case 'seedling-ready':
      body = (
        <>
          <path d="M40 84 H80 L75 108 H45 Z" fill={SOIL} stroke={SOIL_DOT} strokeWidth="1.2" />
          <path d="M60 92 q -6 6 -10 13 M60 94 q 5 5 9 12 M58 96 q -2 6 -1 11 M62 95 q 3 6 2 12" stroke="#CDBCA2" strokeWidth="1" strokeLinecap="round" />
          {stem(90, 42, 2)}
          <Leaf x={60} y={78} len={16} angle={-170} w={0.5} />
          <Leaf x={60} y={78} len={16} angle={-10} w={0.5} />
          <LobedLeaf x={60} y={64} r={12} angle={-150} />
          <LobedLeaf x={60} y={60} r={12} angle={-35} />
          <LobedLeaf x={60} y={46} r={10} angle={-100} />
        </>
      );
      break;
    case 'transplanted':
      body = (
        <Pot>
          {stem(78, 38, 2)}
          <LobedLeaf x={60} y={64} r={13} angle={-160} />
          <LobedLeaf x={60} y={58} r={13} angle={-25} />
          <LobedLeaf x={60} y={44} r={11} angle={-110} />
          <LobedLeaf x={60} y={46} r={9} angle={-60} />
        </Pot>
      );
      break;
    case 'established':
      body = (
        <Pot>
          <path d="M60 78 C 60 60 58 46 60 30 M60 62 C 52 54 46 50 40 48 M60 58 C 68 50 74 46 80 45" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
          <LobedLeaf x={60} y={70} r={13} angle={-170} />
          <LobedLeaf x={60} y={68} r={13} angle={-10} />
          <LobedLeaf x={42} y={49} r={10} angle={-150} />
          <LobedLeaf x={78} y={46} r={10} angle={-30} />
          <LobedLeaf x={60} y={40} r={10} angle={-120} />
          <LobedLeaf x={60} y={34} r={9} angle={-60} />
        </Pot>
      );
      break;
    case 'bud':
      body = (
        <Pot>
          <path d="M60 78 C 60 60 59 40 62 20" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
          <LobedLeaf x={60} y={70} r={13} angle={-170} />
          <LobedLeaf x={60} y={66} r={13} angle={-12} />
          <LobedLeaf x={60} y={52} r={11} angle={-140} />
          <LobedLeaf x={60} y={48} r={10} angle={-40} />
          <path d="M62 20 C 56 16 57 8 62 4 C 67 8 68 16 62 20 Z" fill={LEAF2} stroke={STEM} strokeWidth="1.2" />
          <path d="M62 12 C 60 9 60.5 6 62 4.5 C 63.5 6 64 9 62 12 Z" fill={petal} stroke={deep} strokeWidth="0.8" />
        </Pot>
      );
      break;
    case 'first-flower':
      body = (
        <Pot>
          <path d="M60 78 C 60 60 59 42 61 26" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
          <LobedLeaf x={60} y={70} r={13} angle={-170} />
          <LobedLeaf x={60} y={66} r={13} angle={-12} />
          <LobedLeaf x={60} y={52} r={11} angle={-140} />
          <LobedLeaf x={60} y={48} r={10} angle={-40} />
          <g className="anim-bloom" style={{ transformOrigin: '61px 18px' }}>
            <Blossom cx={61} cy={18} r={14} petal={petal} deep={deep} rot={8} />
          </g>
        </Pot>
      );
      break;
    case 'flowering':
      body = (
        <Pot>
          <path d="M60 78 C 60 60 58 40 60 26 M60 60 C 50 50 42 40 38 30 M60 58 C 70 48 78 40 82 32" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
          <LobedLeaf x={60} y={70} r={13} angle={-170} />
          <LobedLeaf x={60} y={66} r={13} angle={-12} />
          <LobedLeaf x={60} y={50} r={10} angle={-140} />
          <LobedLeaf x={60} y={47} r={10} angle={-40} />
          <Blossom cx={60} cy={20} r={12} petal={petal} deep={deep} rot={8} />
          <Blossom cx={37} cy={27} r={10} petal={petal} deep={deep} rot={-14} />
          <Blossom cx={83} cy={29} r={10} petal={petal} deep={deep} rot={20} />
        </Pot>
      );
      break;
  }
  return <Svg size={size} className={className} title={title}>{body}</Svg>;
}

// ——— صور الزهرة المتوقعة: رسومات نباتية للصنف ———

function GeraniumArt({ petal, deep }: { petal: string; deep: string }) {
  const florets: [number, number, number, number][] = [
    [60, 30, 11, 0], [44, 38, 10, 20], [76, 37, 10, -15], [52, 22, 9.5, 35], [69, 22, 9.5, -30],
    [37, 52, 9, 10], [83, 51, 9, -10], [60, 46, 10.5, 15], [47, 56, 9, -25], [73, 56, 9, 30], [60, 13, 8, 0],
  ];
  return (
    <>
      <path d="M60 64 C 60 80 58 96 60 118" stroke={STEM} strokeWidth="2" strokeLinecap="round" />
      <path d="M60 64 L44 52 M60 64 L76 51 M60 64 L60 30 M60 64 L52 22 M60 64 L69 22" stroke={STEM} strokeWidth="0.9" opacity="0.45" />
      <g transform="translate(30 100) rotate(-12)">
        <path d="M0 0 C -4 -14 10 -24 22 -20 C 34 -24 44 -12 38 0 C 36 10 22 14 18 10 C 12 14 2 10 0 0 Z" fill={LEAF2} stroke={STEM} strokeWidth="1.3" />
        <path d="M6 -3 C 6 -12 14 -16 20 -14 C 28 -16 33 -8 31 -2" stroke="#8FB79A" strokeWidth="2.6" fill="none" opacity="0.55" strokeLinecap="round" />
      </g>
      <g transform="translate(66 106) rotate(14)">
        <path d="M0 0 C -4 -13 9 -22 20 -18 C 31 -22 40 -11 35 0 C 33 9 20 13 16 9 C 11 13 2 9 0 0 Z" fill={LEAF} stroke={STEM} strokeWidth="1.3" />
        <path d="M6 -3 C 6 -11 13 -14 18 -12.5 C 25 -14 30 -7 28 -2" stroke="#9CC2A6" strokeWidth="2.4" fill="none" opacity="0.5" strokeLinecap="round" />
      </g>
      {florets.map(([x, y, r, rot], i) => (
        <Blossom key={i} cx={x} cy={y} r={r} petal={petal} deep={deep} rot={rot} />
      ))}
    </>
  );
}

function VincaArt({ petal, deep }: { petal: string; deep: string }) {
  const Pinwheel = ({ cx, cy, r, rot }: { cx: number; cy: number; r: number; rot: number }) => (
    <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
      {Array.from({ length: 5 }, (_, i) => (
        <path key={i} transform={`rotate(${72 * i})`} d={`M0 0 C ${r * 0.15} ${-r * 0.35} ${r * 0.7} ${-r * 0.95} ${r * 0.18} ${-r * 1.05} C ${-r * 0.35} ${-r * 1.1} ${-r * 0.5} ${-r * 0.5} 0 0 Z`} fill={petal} stroke={deep} strokeWidth="0.9" strokeLinejoin="round" />
      ))}
      <circle r={r * 0.24} fill={deep} />
      <circle r={r * 0.08} fill="#F6E7EF" />
    </g>
  );
  return (
    <>
      <path d="M60 60 C 60 80 59 98 60 118 M60 84 C 48 78 40 70 36 60 M60 80 C 72 74 80 66 84 58" stroke={STEM} strokeWidth="2" strokeLinecap="round" />
      <Leaf x={60} y={100} len={26} angle={-160} w={0.4} fill={LEAF2} />
      <Leaf x={60} y={96} len={26} angle={-20} w={0.4} fill={LEAF} />
      <Leaf x={60} y={74} len={20} angle={-140} w={0.42} />
      <Leaf x={60} y={72} len={20} angle={-40} w={0.42} fill={LEAF2} />
      <Pinwheel cx={60} cy={40} r={24} rot={10} />
      <Pinwheel cx={30} cy={56} r={14} rot={-20} />
      <Pinwheel cx={89} cy={52} r={15} rot={30} />
    </>
  );
}

function ImpatiensArt({ petal, deep }: { petal: string; deep: string }) {
  const Flower = ({ cx, cy, r, rot }: { cx: number; cy: number; r: number; rot: number }) => (
    <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
      {[0, 72, 144, 216, 288].map((a, i) => (
        <path key={i} transform={`rotate(${a})`} d={`M0 0 C ${-r * 0.7} ${-r * 0.3} ${-r * 0.75} ${-r * 1.05} ${-r * 0.1} ${-r * 1.05} C 0 ${-r * 0.95} 0 ${-r * 0.95} ${r * 0.1} ${-r * 1.05} C ${r * 0.75} ${-r * 1.05} ${r * 0.7} ${-r * 0.3} 0 0 Z`} fill={petal} stroke={deep} strokeWidth="0.9" />
      ))}
      <circle r={r * 0.17} fill="#F3D9A6" />
      <circle r={r * 0.3} fill="none" stroke={deep} strokeWidth="0.8" opacity="0.5" />
    </g>
  );
  const Serrated = ({ x, y, len, angle, fill }: { x: number; y: number; len: number; angle: number; fill: string }) => {
    const h = len * 0.32;
    const pts: string[] = [];
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const yy = -h * Math.sin(Math.PI * t) * 1.05;
      pts.push(`L ${len * t} ${yy - (i % 2 ? 1.4 : 0)}`);
    }
    return (
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        <path d={`M0 0 ${pts.join(' ')} L ${len} 0 C ${len * 0.7} ${h} ${len * 0.3} ${h} 0 0 Z`} fill={fill} stroke={STEM} strokeWidth="1.2" strokeLinejoin="round" />
        <path d={`M1 0 L ${len * 0.85} -1`} stroke={STEM} strokeWidth="0.8" opacity="0.5" />
      </g>
    );
  };
  return (
    <>
      <path d="M60 64 C 60 84 61 100 60 118 M60 90 C 50 84 42 76 38 70 M60 86 C 70 80 78 74 82 68" stroke={STEM} strokeWidth="2.2" strokeLinecap="round" />
      <Serrated x={60} y={104} len={30} angle={-165} fill={LEAF2} />
      <Serrated x={60} y={100} len={30} angle={-15} fill={LEAF} />
      <Serrated x={60} y={80} len={22} angle={-135} fill={LEAF} />
      <Serrated x={60} y={78} len={22} angle={-45} fill={LEAF2} />
      <Flower cx={60} cy={42} r={22} rot={0} />
      <Flower cx={30} cy={60} r={14} rot={-18} />
      <Flower cx={90} cy={58} r={14} rot={22} />
    </>
  );
}

export function FlowerArt({ art, petal = '#E9A9C0', deep = '#B25D7E', size, className, title }: P & { art: FlowerArtKey }) {
  return (
    <Svg size={size} className={className} title={title}>
      <g className="anim-sway">
        {art === 'geranium' && <GeraniumArt petal={petal} deep={deep} />}
        {art === 'vinca' && <VincaArt petal={petal} deep={deep} />}
        {art === 'impatiens' && <ImpatiensArt petal={petal} deep={deep} />}
        {art === 'generic' && <><path d="M60 50 V118" stroke={STEM} strokeWidth="2" /><Leaf x={60} y={92} len={24} angle={-150} /><Leaf x={60} y={88} len={24} angle={-30} /><Blossom cx={60} cy={40} r={22} petal={petal} deep={deep} /></>}
      </g>
    </Svg>
  );
}

/** غصن صغير للترويسة */
export function Sprig({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden fill="none">
      <path d="M8 28 C 12 20 16 14 24 6" stroke={STEM} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M13 19 C 9 18 7 15 7 12 C 11 12 13.5 15 13 19 Z" fill={LEAF} stroke={STEM} strokeWidth="1" />
      <path d="M17 14 C 18 10 21 8.5 24 9 C 23.5 12.5 20.5 14.5 17 14 Z" fill={LEAF2} stroke={STEM} strokeWidth="1" />
      <path d="M11 24 C 14.5 24.5 17 23 18 20 C 14.5 19.5 12 21 11 24 Z" fill={LEAF2} stroke={STEM} strokeWidth="1" />
      <circle cx="24.5" cy="5.5" r="2.4" fill="#F4D3DF" stroke="#D99AB1" strokeWidth="0.8" />
    </svg>
  );
}
