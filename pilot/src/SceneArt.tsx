// Draws a scene from its structured state (handoff §8): every number shown comes from authored
// data; the picture itself carries no facts the text doesn't. Four views: over the glareshield
// (cockpit), the ramp, a side-view figure of reported cloud layers (sky), and a route map.
import { useId } from "react";
import type { SceneArt as Art } from "../engine/types.ts";

const W = 400, H = 240;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

const SKY = {
  day: ["#4F86A8", "#BFDCE6"],
  dusk: ["#22385A", "#EDB074"],
  night: ["#060F17", "#1C3444"]
} as const;

interface Props { art: Art; label?: string; frozen?: boolean; className?: string; decorative?: boolean }

export function SceneArt({ art, label, frozen, className, decorative }: Props) {
  const id = useId().replace(/:/g, "");
  const body = art.view === "cockpit" ? <Cockpit a={art} id={id} />
    : art.view === "ramp" ? <Ramp a={art} id={id} />
    : art.view === "sky" ? <SkyFigure a={art} id={id} />
    : <RouteMap a={art} id={id} />;
  const figure = art.view === "sky";
  return (
    <figure className={`art ${className ?? ""} ${frozen ? "frozen" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio={figure ? "xMidYMid meet" : "xMidYMid slice"}
        role={decorative ? undefined : "img"} aria-hidden={decorative ? true : undefined} aria-label={decorative ? undefined : art.alt}>
        {body}
      </svg>
      {label && <span className="art-tag">{label}</span>}
      {!decorative && <figcaption>{art.caption}<span className="art-kind">{figure ? " · Figure" : " · Illustration"}</span></figcaption>}
    </figure>
  );
}

function SkyGrad({ id, time, grey }: { id: string; time: Art["time"]; grey: number }) {
  const [top, bottom] = SKY[time];
  return (
    <defs>
      <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
      <linearGradient id={`${id}cloud`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={time === "night" ? "#2A3A46" : "#8D9AA3"} />
        <stop offset="1" stopColor={time === "night" ? "#1A2731" : time === "dusk" ? "#6E6A72" : "#B5BFC5"} />
      </linearGradient>
      <linearGradient id={`${id}haze`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#D9DFE2" stopOpacity={0.2 + grey * 0.5} />
        <stop offset="0.55" stopColor="#D9DFE2" stopOpacity={0.35 + grey * 0.6} />
        <stop offset="1" stopColor="#D9DFE2" stopOpacity={0.1 + grey * 0.4} />
      </linearGradient>
      <radialGradient id={`${id}sun`}>
        <stop offset="0" stopColor="#FFF2CF" />
        <stop offset="0.25" stopColor="#F6C978" stopOpacity="0.9" />
        <stop offset="1" stopColor="#F6C978" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** A scalloped cloud base from x0 to x1 at height y, filled up to the top. */
function cloudDeck(y: number, seed = 1) {
  let d = `M0 0 L${W} 0 L${W} ${y}`;
  for (let x = W, i = 0; x > -30; x -= 34, i++) {
    const dy = ((i * 7 + seed * 3) % 5) * 2.2;
    d += ` Q${x - 17} ${y + 12 + dy} ${x - 34} ${y + ((i + seed) % 3) * 2}`;
  }
  return d + ` L0 0Z`;
}

function Rain({ x0, x1, y0, y1, dark }: { x0: number; x1: number; y0: number; y1: number; dark: boolean }) {
  const lines = [];
  for (let x = x0; x < x1; x += 6) {
    const len = 10 + ((x * 13) % 9);
    for (let y = y0 + ((x * 7) % 14); y < y1; y += 22) lines.push(<line key={`${x}-${y}`} x1={x} y1={y} x2={x - 3} y2={y + len} />);
  }
  return <g stroke={dark ? "#5C6A74" : "#8C9AA3"} strokeWidth="1.2" opacity="0.7">{lines}</g>;
}

function Cockpit({ a, id }: { a: Art; id: string }) {
  const hz = 132;
  const ceiling = a.ceilingFt;
  const vis = a.visibilitySM ?? 10;
  const grey = clamp((10 - vis) / 10, 0, 1);
  const deckY = ceiling === undefined ? null : ceiling <= 0 ? H : hz - 8 - clamp(ceiling / 5000, 0, 1) * 96;
  const squeeze = clamp((a.progress ?? 0.35) - 0.35, 0, 0.5) * 60;
  const night = a.time === "night";
  const ground = night ? ["#0B1A14", "#13241B"] : a.time === "dusk" ? ["#3F4A3A", "#58603F"] : ["#4C6B4A", "#6F8A5A"];
  return (
    <g>
      <SkyGrad id={id} time={a.time} grey={grey} />
      <rect width={W} height={H} fill={`url(#${id}sky)`} />
      {a.time === "dusk" && <circle cx="318" cy={hz - 14} r="60" fill={`url(#${id}sun)`} />}
      {night && [[40, 30], [90, 60], [150, 22], [260, 40], [330, 18], [370, 70]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.2" fill="#DDE6EA" />)}
      {a.terrain === "valley" ? (
        <g>
          {/* far ridges, paler, then near ridges converging on the valley */}
          <path d={`M0 ${hz} L60 ${hz - 34} L120 ${hz - 18} L170 ${hz - 30} L${200 - 6 + squeeze / 3} ${hz} Z`} fill="#6F8492" opacity="0.85" />
          <path d={`M${206 - squeeze / 3} ${hz} L240 ${hz - 28} L300 ${hz - 40} L350 ${hz - 22} L${W} ${hz - 30} L${W} ${hz} Z`} fill="#6F8492" opacity="0.85" />
          <path d={`M0 ${H} L0 ${hz - 50} L70 ${hz - 70} L130 ${hz - 30} L${178 + squeeze} ${hz + 6} L${150 + squeeze} ${H} Z`} fill={night ? "#0E1C17" : "#3E5447"} />
          <path d={`M0 ${hz - 50} L70 ${hz - 70} L80 ${hz - 50} L40 ${hz - 30} L0 ${hz - 20}Z`} fill="#FFFFFF" opacity="0.07" />
          <path d={`M${W} ${H} L${W} ${hz - 56} L330 ${hz - 76} L270 ${hz - 34} L${222 - squeeze} ${hz + 6} L${250 - squeeze} ${H} Z`} fill={night ? "#0B1713" : "#33473C"} />
          <path d={`M${150 + squeeze} ${H} L${178 + squeeze} ${hz + 6} L${222 - squeeze} ${hz + 6} L${250 - squeeze} ${H}Z`} fill={ground[0]} />
          <path d={`M200 ${hz + 7} C196 ${hz + 30} 214 ${hz + 50} 196 ${hz + 80} S188 ${H - 20} 204 ${H}`} stroke={night ? "#2B4152" : "#9CC3D2"} strokeWidth="5" fill="none" opacity="0.8" />
        </g>
      ) : (
        <g>
          <rect y={hz} width={W} height={H - hz} fill={ground[0]} />
          {/* fields in perspective */}
          {[-5, -3, -1, 1, 3, 5].map((k, i) => (
            <path key={k} d={`M${200 + k * 6} ${hz} L${200 + k * 90} ${H} L${200 + (k + 2) * 90} ${H} L${200 + (k + 2) * 6} ${hz}Z`} fill={i % 2 ? ground[1] : "#7A7448"} opacity={night ? 0.25 : 0.55} />
          ))}
          {[hz + 10, hz + 26, hz + 52, hz + 92].map(y => <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="#2E3A2A" strokeOpacity="0.35" />)}
          <path d={`M196 ${hz} L120 ${H} L140 ${H} L200 ${hz}Z`} fill={night ? "#1E2A26" : "#6B6B66"} />
          {/* towers: obstacles over flat ground */}
          {[[96, 34], [292, 26]].map(([x, h]) => (
            <g key={x}>
              <line x1={x} x2={x} y1={hz + 4} y2={hz + 4 - h} stroke="#26323A" strokeWidth="1.6" />
              <circle cx={x} cy={hz + 4 - h} r="2" fill="#E8604C" />
            </g>
          ))}
          {night && [[60, 150], [80, 156], [110, 146], [300, 150], [320, 158], [270, 144], [210, 140]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.6" fill="#F3D38A" />)}
          {a.diverted && (
            <g>
              <path d={`M318 ${hz + 8} L356 ${hz + 8} L386 ${hz + 30} L330 ${hz + 30}Z`} fill="#4B5257" />
              <line x1="337" y1={hz + 19} x2="358" y2={hz + 19} stroke="#F4F6F5" strokeWidth="1.5" strokeDasharray="4 3" />
            </g>
          )}
        </g>
      )}
      {a.showers && deckY !== null && deckY < H && <Rain x0={232} x1={372} y0={deckY} y1={hz + 26} dark={a.time !== "day"} />}
      {deckY !== null && <path d={cloudDeck(deckY, a.terrain === "plains" ? 2 : 1)} fill={`url(#${id}cloud)`} opacity={ceiling !== undefined && ceiling > 6000 ? 0.55 : 0.95} />}
      {grey > 0 && <rect width={W} height={H} fill={`url(#${id}haze)`} />}
      {a.haze && <rect y={hz - 40} width={W} height="70" fill="#E9D7B7" opacity="0.28" />}
      {/* the airplane: windshield posts, compass, glareshield */}
      <path d="M0 0 L36 0 L14 200 L0 200Z" fill="#0A141B" />
      <path d={`M${W} 0 L${W - 36} 0 L${W - 14} 200 L${W} 200Z`} fill="#0A141B" />
      <rect width={W} height="10" fill="#0A141B" />
      <rect x="194" y="8" width="12" height="12" rx="3" fill="#121E26" stroke="#2B3C48" />
      <path d={`M0 ${H} L0 202 Q200 178 ${W} 202 L${W} ${H}Z`} fill="#0E1820" />
      <path d={`M0 202 Q200 178 ${W} 202`} fill="none" stroke="#3B5262" strokeWidth="1.5" />
      {[120, 162, 238, 280].map(x => <circle key={x} cx={x} cy="222" r="11" fill="#0A1218" stroke="#2C3E4A" strokeWidth="1.5" />)}
      {a.turnedBack && <Badge x={46} y={24} text="Turned back toward VFR" />}
      {a.diverted && <Badge x={46} y={24} text="Diverting to the alternate" />}
    </g>
  );
}

function Badge({ x, y, text }: { x: number; y: number; text: string }) {
  const w = text.length * 6.4 + 18;
  return (
    <g>
      <rect x={x} y={y} width={w} height="20" rx="10" fill="#0C1C28" opacity="0.88" />
      <text x={x + 9} y={y + 14} fontSize="11.5" fill="#74B5A9" fontFamily="Barlow, system-ui, sans-serif" fontWeight="600">{text}</text>
    </g>
  );
}

function Airplane({ x, y, night }: { x: number; y: number; night: boolean }) {
  const body = night ? "#B9C3C8" : "#EEF1F1";
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="44" rx="84" ry="6" fill="#000" opacity="0.28" />
      {/* fuselage, tail, cabin windows */}
      <path d="M-70 14 C-60 4 -30 0 6 0 L40 2 C56 4 66 10 70 18 C64 24 50 26 30 26 L-20 24 L-78 20 Z" fill={body} />
      <path d="M-70 14 L-86 -14 L-74 -14 L-56 10Z" fill={body} />
      <path d="M-84 -12 L-74 -12 L-62 6" stroke="#74B5A9" strokeWidth="3" fill="none" />
      <path d="M-40 18 L60 20" stroke="#74B5A9" strokeWidth="3" />
      <path d="M8 4 L34 4 L44 14 L8 14Z" fill="#253844" />
      <path d="M-14 4 L4 4 L4 14 L-14 14Z" fill="#253844" />
      {/* high wing seen edge-on, strut */}
      <rect x="-30" y="-6" width="76" height="7" rx="3" fill={body} />
      <path d="M-22 1 L-34 -2" stroke={body} strokeWidth="3" />
      <line x1="10" y1="1" x2="-4" y2="20" stroke="#8C979D" strokeWidth="2" />
      {/* prop, gear */}
      <rect x="69" y="4" width="3" height="28" rx="1.5" fill="#2E3A40" />
      <circle cx="72" cy="18" r="4" fill="#D4DADD" />
      <line x1="40" y1="24" x2="44" y2="38" stroke="#59656B" strokeWidth="2.5" />
      <line x1="-4" y1="24" x2="-12" y2="38" stroke="#59656B" strokeWidth="2.5" />
      <circle cx="44" cy="40" r="5" fill="#1B262C" />
      <circle cx="-12" cy="40" r="5.5" fill="#1B262C" />
      <circle cx="-74" cy="24" r="3" fill="#1B262C" />
    </g>
  );
}

function Ramp({ a, id }: { a: Art; id: string }) {
  const hz = 150;
  const dusk = a.time === "dusk", night = a.time === "night";
  return (
    <g>
      <SkyGrad id={id} time={a.time} grey={0} />
      <rect width={W} height={H} fill={`url(#${id}sky)`} />
      {a.hot && <circle cx="340" cy="40" r="70" fill={`url(#${id}sun)`} />}
      {dusk && <circle cx="300" cy={hz - 6} r="56" fill={`url(#${id}sun)`} />}
      {/* mountains around a high airport */}
      <path d={`M0 ${hz} L50 ${hz - 46} L96 ${hz - 22} L150 ${hz - 64} L214 ${hz - 18} L270 ${hz - 50} L330 ${hz - 26} L${W} ${hz - 58} L${W} ${hz}Z`} fill="#6D8090" opacity={dusk ? 0.7 : 0.6} />
      <path d={`M150 ${hz - 64} L162 ${hz - 50} L148 ${hz - 44} L138 ${hz - 52}Z`} fill="#fff" opacity="0.35" />
      <path d={`M0 ${hz} L80 ${hz - 18} L160 ${hz - 6} L250 ${hz - 22} L${W} ${hz - 8} L${W} ${hz}Z`} fill="#4E6372" />
      {/* tarmac, runway edge and taxi line */}
      <rect y={hz} width={W} height={H - hz} fill={night ? "#1C252B" : dusk ? "#3A4248" : "#6B7277"} />
      <rect y={hz} width={W} height="10" fill={night ? "#222D33" : "#7E868A"} />
      <path d={`M0 ${H - 18} C120 ${H - 30} 240 ${H - 40} ${W} ${hz + 26}`} stroke="#E8B45F" strokeWidth="2.5" fill="none" opacity="0.85" />
      {/* hangar */}
      <path d={`M14 ${hz + 18} L14 ${hz - 22} Q70 ${hz - 52} 126 ${hz - 22} L126 ${hz + 18}Z`} fill={dusk || night ? "#2A3944" : "#8C9AA3"} />
      <path d={`M14 ${hz - 22} Q70 ${hz - 52} 126 ${hz - 22}`} stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" fill="none" />
      <rect x="30" y={hz - 18} width="80" height="36" fill={dusk || night ? "#F0C987" : "#56646C"} opacity={dusk || night ? 0.85 : 1} />
      {(dusk || night) && <path d={`M30 ${hz + 18} L110 ${hz + 18} L136 ${H} L4 ${H}Z`} fill="#F0C987" opacity="0.16" />}
      <Airplane x={250} y={hz + 8} night={night} />
      {dusk && <g stroke="#C7CDD0" strokeWidth="1" opacity="0.7"><line x1="230" y1={hz + 30} x2="222" y2={hz + 52} /><line x1="292" y1={hz + 30} x2="300" y2={hz + 52} /></g>}
      {a.hot && (
        <g fill="none" stroke="#FFF3D6" strokeWidth="1.4" opacity="0.5">
          {[hz + 4, hz + 12, hz + 20].map((y, i) => (
            <path key={y} d={`M0 ${y} q20 -4 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} transform={`translate(${i * 13} 0)`} />
          ))}
        </g>
      )}
    </g>
  );
}

const DENSITY: Record<string, number> = { FEW: 2, SCT: 4, BKN: 7, OVC: 12 };

function SkyFigure({ a, id }: { a: Art; id: string }) {
  const layers = a.layers ?? [];
  const top = Math.max(2000, Math.ceil(Math.max(...layers.map(l => l.baseFt), 1000) * 1.2 / 1000) * 1000);
  const g = 206, h = 176;
  const yOf = (ft: number) => g - (ft / top) * h;
  const ticks = Array.from({ length: top / 1000 + 1 }, (_, i) => i * 1000).filter(t => top <= 6000 || t % 2000 === 0);
  return (
    <g fontFamily="Barlow, system-ui, sans-serif">
      <defs>
        <linearGradient id={`${id}fig`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6E9CB8" /><stop offset="1" stopColor="#D4E6EC" /></linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}fig)`} />
      {/* altitude scale (above ground level) */}
      <line x1="58" x2="58" y1={yOf(top)} y2={g} stroke="#0C1C28" strokeOpacity="0.5" />
      {ticks.map(t => (
        <g key={t}>
          <line x1="54" x2="58" y1={yOf(t)} y2={yOf(t)} stroke="#0C1C28" strokeOpacity="0.6" />
          <text x="50" y={yOf(t) + 4} fontSize="11" textAnchor="end" fill="#0C1C28">{t === 0 ? "0" : `${(t / 1000).toLocaleString("en-US")},000`}</text>
        </g>
      ))}
      <text x="8" y="14" fontSize="11" fill="#0C1C28" fontWeight="600">ft above ground</text>
      {layers.map((l, i) => {
        const y = yOf(l.baseFt);
        const n = DENSITY[l.cover] ?? 3;
        const span = 300;
        return (
          <g key={i}>
            {l.cover === "OVC"
              ? <path d={`M70 ${y - 18} L392 ${y - 18} L392 ${y} ${Array.from({ length: 10 }, (_, k) => `Q${392 - k * 32 - 16} ${y + 7} ${392 - (k + 1) * 32} ${y}`).join(" ")} Z`} fill="#F4F6F5" stroke="#7A8A94" strokeWidth="1" />
              : Array.from({ length: n }, (_, k) => {
                const cx = 86 + (k + 0.5) * (span / n) + ((k * 37 + i * 11) % 14) - 7;
                const r = 9 + ((k + i) % 3) * 3;
                return (
                  <g key={k}>
                    <ellipse cx={cx} cy={y - r * 0.55} rx={r * 1.6} ry={r * 0.75} fill="#F4F6F5" stroke="#7A8A94" strokeWidth="1" />
                    <ellipse cx={cx + r * 0.3} cy={y - r * 0.95} rx={r} ry={r * 0.6} fill="#F4F6F5" />
                  </g>
                );
              })}
            <line x1="58" x2="392" y1={y} y2={y} stroke="#0C1C28" strokeOpacity="0.35" strokeDasharray="3 4" />
            <rect x="62" y={y - 9} width={l.cover.length * 8 + 70} height="18" rx="4" fill="#0C1C28" opacity="0.85" />
            <text x="68" y={y + 4} fontSize="11.5" fill="#F4F6F5" fontWeight="600">{l.cover} {l.baseFt.toLocaleString("en-US")} ft</text>
          </g>
        );
      })}
      {/* ground, runway, tower */}
      <rect y={g} width={W} height={H - g} fill="#5A6E57" />
      <rect x="150" y={g} width="180" height="6" fill="#3D4549" />
      <rect x="118" y={g - 22} width="10" height="22" fill="#2E3A40" />
      <rect x="114" y={g - 30} width="18" height="9" rx="2" fill="#253844" />
    </g>
  );
}

function RouteMap({ a, id }: { a: Art; id: string }) {
  const p = clamp(a.progress ?? 0.5, 0, 1);
  const x = 40 + p * 320, y = 160 - p * 80;
  return (
    <g fontFamily="Barlow, system-ui, sans-serif">
      <defs><linearGradient id={`${id}map`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#DDE7DA" /><stop offset="1" stopColor="#C9D8CF" /></linearGradient></defs>
      <rect width={W} height={H} fill={`url(#${id}map)`} />
      <path d="M0 60 C80 40 140 90 220 70 S340 20 400 50" stroke="#B4C6B9" strokeWidth="26" fill="none" />
      <line x1="40" y1="160" x2="360" y2="80" stroke="#C2449A" strokeWidth="2.5" />
      <circle cx="40" cy="160" r="7" fill="#1E5C8A" /><circle cx="360" cy="80" r="7" fill="#1E5C8A" />
      <path d={`M${x} ${y} l-7 9 l7 -3 l7 3z`} fill="#0C1C28" transform={`rotate(${a.turnedBack ? 194 : 14} ${x} ${y + 3})`} />
    </g>
  );
}
