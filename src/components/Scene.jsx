import { useLayoutEffect } from 'react';
import { sceneOf } from '../lib/scenes.js';
import { useApp } from './ui.jsx';

/** The place behind a group's cards, the same for everyone in the group. */
export default function Scene({ group }) {
  const scene = sceneOf(group);
  const { dark } = useApp();
  // The end of the ground also colours the pages of a PDF, which go on below the picture.
  const ground = scene && shade(dark)(DRAWINGS[scene].ground[1]);
  useLayoutEffect(() => {
    if (!ground) return;
    document.documentElement.style.setProperty('--ground', ground);
    return () => document.documentElement.style.removeProperty('--ground');
  }, [ground]);
  return scene && <div className="scene" aria-hidden="true"><Backdrop scene={scene} wide /></div>;
}

// Each drawing is 1200 x 300 with the ground at the bottom. A phone shows only the middle,
// about 410 to 790, and the first card covers everything below 200.
const W = 1200;
const spread = (n, draw) => Array.from({ length: n }, (_, i) => draw(i));
const NIGHT = [0.42, 0.42, 0.6]; // how much red, green and blue is left after dark
const darker = (hex) => `rgb(${NIGHT.map((left, i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * left)).join(' ')})`;

const shade = (dark) => (color) => (dark ? darker(color) : color);

/** One scene, by day in the light themes and by night in the dark ones. Without `wide` it is a small still picture. */
export function Backdrop({ scene, wide }) {
  const { dark } = useApp();
  if (!scene) return <span className="backdrop" />;
  const { sky, ground, art: Art, indoors } = DRAWINGS[scene];
  const c = shade(dark);
  const [top, low] = dark && !indoors ? ['#0a1230', '#2c4576'] : sky.map(c);
  return (
    <span className={`backdrop ${wide ? 'moving' : ''}`} style={{ background: `linear-gradient(${top}, ${low} max(200px, 17vw), ${c(ground[0])} 0 max(300px, 25vw), ${c(ground[1])})` }}>
      <svg viewBox={wide ? `0 0 ${W} 300` : '430 20 340 230'} preserveAspectRatio={wide ? 'xMidYMax slice' : 'xMidYMid slice'}
        style={{ background: wide ? undefined : `linear-gradient(${top}, ${low})` }}>
        {!indoors && (dark ? <Night /> : <circle cx="690" cy="82" r="24" fill="#ffd866" />)}
        <Art c={c} dark={dark} />
      </svg>
    </span>
  );
}

const Night = () => (
  <>
    {spread(60, (i) => <circle key={i} className={i % 4 ? undefined : 'twinkle'} style={{ '--i': i % 5 }} cx={(i * 277) % W} cy={(i * 61) % 145} r={i % 3 ? 1 : 1.7} fill="#fff" opacity="0.8" />)}
    <circle cx="690" cy="82" r="21" fill="#f6efd2" />
    <g fill="#ddd3ac"><circle cx="683" cy="76" r="4" /><circle cx="697" cy="87" r="5.5" /><circle cx="694" cy="71" r="2.5" /></g>
  </>
);

const Clouds = ({ c, y = 0 }) => (
  <g className="drift" fill={c('#ffffff')} opacity="0.85">
    {[[150, 70], [480, 96], [830, 62], [1080, 100]].map(([x, cy]) => (
      <path key={x} transform={`translate(${x} ${cy + y})`} d="M0 16a11 11 0 0 1 9-17a17 17 0 0 1 32-4a13 13 0 0 1 19 9a8 8 0 0 1 2 12Z" />
    ))}
  </g>
);

/** A strip with a wavy top edge, wide enough to slide sideways by one wave without showing its end. */
const wave = (y, size, length, bottom) =>
  `M${-length * 2} ${y}${spread(Math.ceil(W / length) + 4, () => `q${length / 4} ${-size} ${length / 2} 0t${length / 2} 0`).join('')}V${bottom}H${-length * 2}Z`;
const Wave = ({ y, size, length, bottom = 300, fill, slow }) => (
  <path className={slow ? 'swell slow' : 'swell'} style={{ '--length': `${length}px` }} d={wave(y, size, length, bottom)} fill={fill} />
);

const Palm = ({ c, x, y, size = 1, lean = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${size * lean} ${size})`}>
    <path d="M-5 0Q4-60 25-108l7 2Q17-56 7 0Z" fill={c('#8a5f38')} />
    <path d="M-1-20l9 2M4-42l8 2M11-64l8 3M18-84l8 3" stroke={c('#6d4826')} strokeWidth="2" />
    <g className="sway" style={{ transformOrigin: '28px -108px' }}>
      <g fill={c('#2f8f4e')}>
        <path d="M28-108Q2-138-26-116Q2-122 28-108Z" /><path d="M28-108Q-8-114-22-82Q0-104 28-108Z" />
        <path d="M28-108Q58-140 84-114Q54-122 28-108Z" /><path d="M28-108Q66-112 78-78Q56-102 28-108Z" />
      </g>
      <g fill={c('#46ad61')}>
        <path d="M28-108Q22-144-4-146Q20-132 28-108Z" /><path d="M28-108Q36-146 64-144Q38-132 28-108Z" />
        <path d="M28-108Q6-94 8-66Q20-90 28-108Z" /><path d="M28-108Q52-94 50-64Q36-88 28-108Z" />
      </g>
      <g fill={c('#7a4a22')}><circle cx="24" cy="-103" r="4.5" /><circle cx="32" cy="-102" r="4.5" /></g>
    </g>
  </g>
);

const Pine = ({ c, x, y, size = 1, fill = '#2c6e49', snow }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-3 0h6v-12h-6Z" fill={c('#6b4a2f')} />
    <path d="M-20-10L0-44 20-10ZM-16-28L0-60 16-28ZM-11-46L0-76 11-46Z" fill={c(fill)} />
    {snow && <path d="M-11-46L0-76 11-46 5-50 0-45-5-50ZM-10-38 0-45 10-38 16-28 8-33 0-27-8-33-16-28ZM-14-20-20-10-9-16 0-10 9-16 20-10 14-20 0-27Z" fill={c('#ffffff')} />}
  </g>
);

const Peaks = ({ c, near, far, caps }) => (
  <>
    <path d="M0 200L90 120 170 165 280 88 390 170 470 118 560 176 640 104 760 178 850 110 960 170 1060 96 1200 180V300H0Z" fill={c(far)} />
    <path d="M0 230L140 140 250 205 400 116 505 200 590 134 690 206 800 128 930 212 1040 138 1200 220V300H0Z" fill={c(near)} />
    <g fill={c('#ffffff')} opacity={caps}>
      <path d="M280 88L247 111 266 107 281 118 296 108 316 115ZM640 104L608 129 628 124 642 136 656 126 680 128ZM1060 96L1026 121 1047 117 1062 130 1077 119 1103 122Z" />
      <path d="M400 116L364 138 386 134 402 148 417 136 429 140ZM590 134L556 160 580 154 594 166 606 155 620 157ZM800 128L765 154 788 149 803 162 819 150 838 153ZM140 140L104 163 127 159 141 171 158 160 176 160Z" />
    </g>
  </>
);

const Beach = ({ c }) => (
  <>
    <Clouds c={c} />
    <path d="M0 152Q60 118 150 132T330 152ZM860 152Q950 112 1050 130T1200 146V152Z" fill={c('#5f9e8f')} />
    <rect y="150" width={W} height="150" fill={c('#1f9fc0')} />
    <Wave y={162} size={5} length={120} fill={c('#2eaecb')} slow />
    <g className="sail">
      <path d="M560 160h46q-5 11-14 11h-19q-9 0-13-11Z" fill={c('#a4512f')} />
      <path d="M582 157V108l24 45Z" fill={c('#ffffff')} /><path d="M579 157V116l-17 38Z" fill={c('#ff8a5c')} />
    </g>
    <Wave y={174} size={6} length={90} fill={c('#43bfd3')} />
    <Wave y={187} size={5} length={150} fill={c('#7fdbe0')} slow />
    <Wave y={196} size={5} length={200} fill={c('#ffffff')} />
    <Wave y={201} size={5} length={200} fill={c('#f1d9a0')} />
    <Palm c={c} x={452} y={222} size={1.05} /><Palm c={c} x={418} y={226} size={0.8} lean={-1} />
    <Palm c={c} x={110} y={232} size={1.2} /><Palm c={c} x={180} y={226} size={0.9} />
    <Palm c={c} x={1080} y={230} size={1.2} lean={-1} /><Palm c={c} x={960} y={224} size={0.85} lean={-1} />
    <g transform="translate(742 212) rotate(9)">
      <path d="M-1.5 0h3v-58h-3Z" fill={c('#f5efe0')} />
      <path d="M-38-50Q0-94 38-50Z" fill={c('#e8503a')} /><path d="M-14-50Q-9-76 0-73 9-76 14-50Z" fill={c('#fff3dc')} />
    </g>
  </>
);

const Mountain = ({ c }) => (
  <>
    <Clouds c={c} y={-14} />
    <Peaks c={c} far="#8fa9bf" near="#5f7f95" caps={0.9} />
    <path d="M0 206Q200 166 420 196T820 192 1200 204V300H0Z" fill={c('#5b9a5a')} />
    {spread(17, (i) => <Pine key={i} c={c} x={30 + i * 71} y={204 + (i % 3) * 6} size={0.5 + (i % 4) * 0.09} />)}
  </>
);

const Snow = ({ c, dark }) => (
  <>
    <Peaks c={c} far="#a9c0d6" near="#7c9bb8" caps={1} />
    <path d="M0 204Q220 170 440 194T840 188 1200 204V300H0Z" fill={c('#f4f8fc')} />
    {[40, 160, 250, 340, 430, 474, 735, 772, 880, 970, 1090, 1160].map((x, i) => <Pine key={x} c={c} x={x} y={204 + (i % 3) * 6} size={0.6 + (i % 4) * 0.12} fill="#2f6b5c" snow />)}
    <g transform="translate(600 206)">
      <path d="M-30-28H30V0H-30Z" fill={c('#9a6238')} /><path d="M-40-26L0-58 40-26 34-22 0-49-34-22Z" fill={c('#ffffff')} />
      <path d="M-28-24L0-46 28-24Z" fill={c('#7d4d2a')} />
      <path d="M-20-18h12v11h-12ZM8-18h12v11H8Z" fill={dark ? '#ffd27a' : '#cfe6f2'} /><path d="M-5-19H6V0H-5Z" fill={c('#5f381d')} />
    </g>
    <g fill={dark ? '#dfe9ff' : '#ffffff'}>{spread(70, (i) => <circle key={i} className="fall" style={{ '--i': i % 14, '--time': `${9 + (i % 5) * 2}s` }} cx={(i * 173) % W} cy={0} r={1.4 + (i % 3) * 0.7} />)}</g>
  </>
);

const Forest = ({ c, dark }) => (
  <>
    <path d="M0 160Q150 96 320 138T660 122 960 134 1200 112V300H0Z" fill={c('#a3c9a8')} />
    {spread(32, (i) => <Pine key={i} c={c} x={i * 39} y={184} size={0.85 + (i % 3) * 0.16} fill="#6ba37a" />)}
    {spread(20, (i) => <Pine key={i} c={c} x={14 + i * 63} y={206} size={1.1 + (i % 4) * 0.2} fill={i % 2 ? '#3c7d52' : '#326c47'} />)}
    <path d="M0 200Q300 186 600 200T1200 198V300H0Z" fill={c('#5d8a4c')} />
    <g transform="translate(610 208)">
      <path d="M-34 0L0-46 34 0Z" fill={c('#e58a3c')} /><path d="M-13 0L0-46 13 0Z" fill={dark ? '#ffcf75' : '#8a4a1c'} />
    </g>
    <g className="flicker" style={{ transformOrigin: '675px 208px' }}>
      <path d="M664 208Q659 192 675 176Q691 192 686 208Z" fill="#ff8a30" /><path d="M669 208Q667 198 675 189Q683 198 681 208Z" fill="#ffd45c" />
    </g>
    <path d="M660 206l30 5M690 206l-30 5" stroke={c('#5b3a20')} strokeWidth="4" strokeLinecap="round" />
    {dark && <g fill="#e9ff8f">{spread(16, (i) => <circle key={i} className="twinkle" style={{ '--i': i % 5 }} cx={(i * 211 + 40) % W} cy={130 + (i * 37) % 70} r="2" />)}</g>}
  </>
);

const Cactus = ({ c, x, y, size = 1 }) => (
  <path transform={`translate(${x} ${y}) scale(${size})`} d="M0 0V-52M0-18H-15V-36M0-26H14V-44" fill="none" stroke={c('#4f8a57')} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
);
const Desert = ({ c }) => (
  <>
    <path d="M0 172Q160 110 330 158T640 146 900 160 1200 126V300H0Z" fill={c('#eab676')} />
    <path d="M0 194Q240 130 470 184T900 168 1200 192V300H0Z" fill={c('#dd9d58')} />
    {/* Two camels in line */}
    {[520, 585].map((x) => (
      <g key={x} transform={`translate(${x} 178) scale(0.95)`} fill={c('#7a4a28')}>
        <path d="M-20-22Q-18-34-8-34-2-46 6-34 18-34 20-20Q28-24 29-40L42-42 43-37 35-35Q34-14 18-10L18 8H14L12-9H-10L-11 8H-15L-17-10Q-22-14-20-22Z" />
        <path d="M-9-34L8-34 11-20-12-20Z" fill={c('#d2473a')} />
      </g>
    ))}
    <path d="M0 208Q300 172 640 200T1200 198V300H0Z" fill={c('#d08c48')} />
    <Cactus c={c} x={452} y={212} size={1.15} /><Cactus c={c} x={752} y={210} size={0.85} /><Cactus c={c} x={150} y={212} size={1.3} /><Cactus c={c} x={1010} y={210} size={1.1} />
  </>
);

const Road = ({ c, dark }) => (
  <>
    <Clouds c={c} />
    <path d="M0 176Q170 100 360 152T700 130 980 148 1200 116V300H0Z" fill={c('#93c08a')} />
    <path d="M0 196Q220 140 460 180T880 166 1200 186V300H0Z" fill={c('#6fa968')} />
    {[70, 210, 330, 440, 480, 730, 765, 900, 1040, 1130].map((x, i) => (
      <g key={x} transform={`translate(${x} 184) scale(${0.8 + (i % 3) * 0.2})`}>
        <path d="M-3 0h6v-20h-6Z" fill={c('#7a5433')} /><circle cy="-32" r="17" fill={c('#3f8a4f')} /><circle cx="-5" cy="-37" r="8" fill={c('#57a564')} />
      </g>
    ))}
    <rect y="182" width={W} height="118" fill={c('#4a4f57')} /><rect y="182" width={W} height="3" fill={c('#e9e6da')} />
    <path className="dashes" d={`M-80 208H${W + 80}`} stroke={c('#ffd866')} strokeWidth="4" strokeDasharray="34 26" />
    <g className="bump">
      <path d="M572 160h64V139q0-5-5-5H577q-5 0-5 5ZM594 128h12v6h-12Z" fill={c('#8a5a33')} />
      <path d="M545 196V178q0-7 7-8l22-3 15-18q3-4 8-4h42q6 0 9 5l11 18 13 3q7 2 7 9v16Z" fill={c('#e0483a')} />
      <path d="M582 167l12-14q1-2 4-2h13v16ZM616 151h20q3 0 5 3l8 13h-33Z" fill={dark ? '#ffe3a0' : '#cfeaf5'} />
      <path d="M672 178h7v7h-7Z" fill={dark ? '#fff3b8' : c('#fff3b8')} />{dark && <path d="M679 178l110-14v40l-110-19Z" fill="#fff3b8" opacity="0.22" />}
      {[573, 654].map((x) => <g key={x}><circle cx={x} cy="196" r="11" fill={c('#23262b')} /><circle cx={x} cy="196" r="5" fill={c('#c9ced4')} /></g>)}
    </g>
  </>
);

const City = ({ c, dark }) => (
  <>
    <Clouds c={c} y={-16} />
    {spread(27, (i) => <rect key={i} x={i * 46 - 10} y={170 - ((i * 53) % 82)} width="42" height="200" fill={c('#a9bccd')} />)}
    {spread(20, (i) => {
      const x = i * 62 - 14;
      const y = 176 - ((i * 47) % 88);
      return (
        <g key={i}>
          <rect x={x} y={y} width="50" height="200" fill={c(['#5f7d99', '#7a6f9b', '#4f8a92', '#8a7566'][i % 4])} />
          {i % 5 === 2 && <path d={`M${x + 25} ${y}v-20`} stroke={c('#5a6675')} strokeWidth="2.5" />}
          {spread(3 * Math.floor((200 - y) / 17), (j) => ((i + j * 7) % 4 === 0 && dark ? null : (
            <rect key={j} x={x + 7 + (j % 3) * 13} y={y + 9 + Math.floor(j / 3) * 17} width="9" height="10" fill={dark ? '#ffd58a' : '#dcecf5'} opacity={dark ? 0.85 : 0.8} />
          )))}
        </g>
      );
    })}
    <rect y="200" width={W} height="100" fill={c('#6d7681')} /><rect y="200" width={W} height="4" fill={c('#c4cbd2')} />
    <g className="metro">
      <path d="M500 182q0-6 6-6h176q14 0 20 14v8H500Z" fill={c('#f2f4f6')} /><path d="M500 191h202v4H500Z" fill={c('#e0483a')} />
      {spread(7, (i) => <rect key={i} x={508 + i * 26} y="180" width="19" height="8" rx="1.5" fill={dark ? '#ffe3a0' : '#7fb4cf'} />)}
    </g>
  </>
);

const Home = ({ c, dark }) => (
  <>
    <g stroke={c('#e2c9a6')} strokeWidth="2">{spread(25, (i) => <path key={i} d={`M${i * 50} 0V200`} />)}</g>
    <rect x="548" y="62" width="104" height="92" rx="4" fill={c('#ffffff')} /><rect x="556" y="70" width="88" height="76" fill={dark ? '#1a2b5c' : '#a9ddf3'} />
    {dark ? <circle cx="622" cy="90" r="9" fill="#f6efd2" /> : <circle cx="622" cy="90" r="9" fill="#ffd866" />}
    <path d="M556 146v-14q20-18 42-6t46-8v28Z" fill={c('#6fae72')} /><path d="M598 70h4v76h-4ZM556 106h88v4h-88Z" fill={c('#ffffff')} />
    <path d="M536 56h20q0 60-14 104h-12Q538 110 536 56ZM664 56h-20q0 60 14 104h12Q662 110 664 56Z" fill={c('#e07a5f')} /><path d="M526 54h148v5H526Z" fill={c('#7a4f2c')} />
    {/* Lamp, plant and pictures */}
    {dark && <circle cx="470" cy="112" r="62" fill="#ffcf75" opacity="0.2" />}
    <path d="M468 118h4v84h-4ZM454 200h32v5h-32Z" fill={c('#6b4a2f')} /><path d="M452 122l9-32h18l9 32Z" fill={dark ? '#ffdd94' : '#f0b95a'} />
    <g transform="translate(738 204)"><path d="M-15-26h30L10 0h-20Z" fill={c('#c96a45')} /><g className="sway" style={{ transformOrigin: '0 -26px' }} fill={c('#3f8a4f')}><path d="M0-26Q-34-46-28-80-4-62 0-26Z" /><path d="M0-26Q34-46 28-80 4-62 0-26Z" /><path d="M0-26Q-15-66 0-98 15-66 0-26Z" /></g></g>
    {[[220, 80, '#7fa7b8'], [320, 92, '#e0a458'], [880, 78, '#c97b84'], [1000, 92, '#7fae8b']].map(([x, y, fill]) => (
      <g key={x}><rect x={x} y={y} width="64" height="50" fill={c('#7a4f2c')} /><rect x={x + 5} y={y + 5} width="54" height="40" fill={c('#fff6e6')} /><path d={`M${x + 5} ${y + 45}l18-24 13 14 9-9 14 19Z`} fill={c(fill)} /></g>
    ))}
    <rect y="200" width={W} height="5" fill={c('#fff6e6')} />
  </>
);

const Food = ({ c, dark }) => (
  <>
    <g fill={c('#e5604a')}>{spread(20, (i) => <path key={i} d={`M${i * 60} 0h30v38q-15 13-30 0Z`} />)}</g>
    <g fill={c('#fff3dc')}>{spread(20, (i) => <path key={i} d={`M${i * 60 + 30} 0h30v38q-15 13-30 0Z`} />)}</g>
    {[250, 600, 950].map((x) => (
      <g key={x}>
        <path d={`M${x} 44V74`} stroke={c('#5b4232')} strokeWidth="2.5" /><path d={`M${x - 22} 94q2-20 22-20t22 20Z`} fill={c('#3f6f6b')} />
        <circle cx={x} cy="96" r="6" fill="#ffd866" />{dark && <path d={`M${x - 20} 95h40l54 105H${x - 74}Z`} fill="#ffcf75" opacity="0.17" />}
      </g>
    ))}
    {[[600, 0], [230, 1], [965, 2]].map(([x, k]) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <g className="steam" fill="none" stroke={c('#ffffff')} strokeWidth="4" strokeLinecap="round" opacity="0.8">{[-18, 0, 18].map((s) => <path key={s} style={{ '--i': k + s / 18 + 1 }} d={`M${s} 146q-7-9 0-17t0-17`} />)}</g>
        <path d="M-46 156H46Q43 192 14 200h-28Q-43 192-46 156Z" fill={c('#d9583f')} /><path d="M-40 156q8-15 22-9 8-12 21-4 15-6 19 5 13-3 18 8Z" fill={c('#f3b53f')} />
        <path d="M-49 153h98v6h-98Z" fill={c('#f7e3c2')} />
      </g>
    ))}
    <g transform="translate(470 200)"><path d="M-17-34h34l-3 34h-28Z" fill={c('#fff6e6')} /><path d="M16-28q15 0 11 12-3 8-14 7" fill="none" stroke={c('#fff6e6')} strokeWidth="5" /><path d="M-17-34h34l-1 7h-32Z" fill={c('#8a5a33')} /></g>
    <g transform="translate(735 200)"><path d="M-34 0L-28-9H28L34 0Z" fill={c('#fff6e6')} /><path d="M-24-10L-6-42 14-10Z" fill={c('#e9a13b')} /><path d="M-2-10L14-36 28-10Z" fill={c('#d98a2b')} /></g>
    <rect y="200" width={W} height="6" fill={c('#a86a3c')} />
  </>
);

const PARTY = ['#ff5f6d', '#ffc54d', '#41c7b9', '#7d7cf0', '#ff8ad0'];
const Party = ({ c }) => (
  <>
    {[0, 400, 800].map((x) => (
      <g key={x}>
        <path d={`M${x} 26q200 74 400 0`} fill="none" stroke={c('#8a6f8f')} strokeWidth="2" />
        {spread(9, (i) => { const t = (i + 0.5) / 9; return <path key={i} transform={`translate(${x + t * 400} ${26 + 148 * t * (1 - t)})`} d="M-13 0h26L0 25Z" fill={c(PARTY[(i + x / 400) % 5])} />; })}
      </g>
    ))}
    {[60, 130, 300, 442, 474, 505, 706, 742, 772, 930, 1010, 1130].map((x, i) => (
      <g key={x} className="float" style={{ '--i': i % 5 }}>
        <path d={`M${x} ${142 + (i % 3) * 14}q7 26-2 72`} fill="none" stroke={c('#8a6f8f')} strokeWidth="1.5" />
        <path d={`M${x} ${146 + (i % 3) * 14}l-5 6h10Z`} fill={c(PARTY[i % 5])} /><ellipse cx={x} cy={118 + (i % 3) * 14} rx="22" ry="28" fill={c(PARTY[i % 5])} /><ellipse cx={x - 8} cy={106 + (i % 3) * 14} rx="5" ry="8" fill="#ffffff" opacity="0.45" />
      </g>
    ))}
    <g transform="translate(606 206)">
      <path d="M-46-34h92V0h-92ZM-31-62h62v28h-62Z" fill={c('#ffe9ef')} /><path d="M-46-34h92v9q-8 9-15 0-8 9-16 0-8 9-15 0-8 9-16 0-8 9-15 0-8 9-15 0ZM-31-62h62v7q-8 9-16 0-8 9-15 0-8 9-16 0-8 9-15 0Z" fill={c('#ff7d9c')} />
      {[-18, 0, 18].map((x) => <g key={x}><path d={`M${x - 2}-62h4v-15h-4Z`} fill={c('#7d7cf0')} /><path className="flicker" style={{ transformOrigin: `${x}px -77px` }} d={`M${x}-91q7 9 0 14q-7-5 0-14Z`} fill="#ffb52e" /></g>)}
    </g>
    <g>{spread(44, (i) => <rect key={i} className="fall" style={{ '--i': i % 14, '--time': `${8 + (i % 5) * 2}s` }} x={(i * 197) % W} y="0" width="5" height="8" fill={c(PARTY[i % 5])} />)}</g>
  </>
);

// sky and ground run from top to bottom; indoors, the sky is a wall.
const DRAWINGS = {
  beach: { sky: ['#6cc4ee', '#d8f3f6'], ground: ['#f1d9a0', '#dcb873'], art: Beach },
  mountain: { sky: ['#7fc0ea', '#e4f3f6'], ground: ['#5b9a5a', '#3f7748'], art: Mountain },
  snow: { sky: ['#93bfe0', '#e9f3fa'], ground: ['#f4f8fc', '#c9dbea'], art: Snow },
  forest: { sky: ['#a9dbe0', '#e9f6dc'], ground: ['#5d8a4c', '#3c6238'], art: Forest },
  desert: { sky: ['#ffc37a', '#ffecc9'], ground: ['#d08c48', '#b06f34'], art: Desert },
  road: { sky: ['#7cc6ee', '#e2f4f4'], ground: ['#4a4f57', '#363a41'], art: Road },
  city: { sky: ['#8fc4e8', '#f4e6d8'], ground: ['#6d7681', '#4c545e'], art: City },
  home: { sky: ['#f3dcb8', '#f0d3a8'], ground: ['#b98552', '#8f6139'], art: Home, indoors: true },
  food: { sky: ['#f7dfba', '#f2cf9f'], ground: ['#a86a3c', '#7c4a28'], art: Food, indoors: true },
  party: { sky: ['#fbd9e6', '#fdeed2'], ground: ['#c58fb0', '#8f5f86'], art: Party, indoors: true },
};
