import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ImagePlus, RotateCcw, X } from 'lucide-react';
import { swatch } from '../lib/colors';

export type Placement = 'Front chest' | 'Front centre' | 'Back';
export interface TeeDesign { color: string; placement: Placement; text: string; number: string; textColor: string; logo: File | null }

const SHIRTS = ['Black', 'White', 'Red', 'Navy', 'Royal Blue', 'Sky Blue', 'Bottle Green', 'Yellow', 'Orange', 'Maroon', 'Melange Grey'];
const INKS = ['Auto', 'White', 'Black', 'Red', 'Yellow'];
const PLACEMENTS: Placement[] = ['Front chest', 'Front centre', 'Back'];
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_LOGO = 10 * 1024 * 1024;

/** A readable ink for a shirt: light ink on dark shirts, dark ink on light ones. */
function autoInk(hex: string) {
  const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 150 ? '#ffffff' : '#0d0f12';
}
const inkHex = (ink: string, shirtHex: string) => (ink === 'Auto' ? autoInk(shirtHex) : swatch(ink));

const BODY = 'M140 44 L70 80 L24 164 L84 196 L110 164 L110 384 Q110 400 126 400 L274 400 Q290 400 290 384 L290 164 L316 196 L376 164 L330 80 L260 44 Q200 DIP 140 44Z';

/** Text that is sized to fit a width, so a short word is big and a long one still fits. */
function fit(text: string, width: number, max: number) { return Math.max(14, Math.min(max, width / Math.max(3, text.length * 0.5))); }

/**
 * See it before we make it: pick the shirt colour, add a name, a number and a logo, choose where it goes, and the shirt
 * updates at once (front and back). "Use this design" hands the choices to the enquiry form, logo included.
 */
export default function TeeDesigner({ onUse }: { onUse: (d: TeeDesign) => void }) {
  const [color, setColor] = useState('Black'); const [ink, setInk] = useState('Auto'); const [placement, setPlacement] = useState<Placement>('Front centre');
  const [text, setText] = useState('YOUR TEAM'); const [number, setNumber] = useState('10');
  const [logo, setLogo] = useState<File | null>(null); const [logoUrl, setLogoUrl] = useState<string | null>(null); const [err, setErr] = useState('');
  const [view, setView] = useState<'front' | 'back'>('front');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setView(placement === 'Back' ? 'back' : 'front'); }, [placement]);
  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl); }, [logoUrl]);

  const shirt = swatch(color); const fill = inkHex(ink, shirt);
  const body = useMemo(() => BODY.replace('DIP', view === 'front' ? '104' : '70'), [view]);
  const clean = text.toUpperCase().slice(0, 18); const num = number.replace(/\D/g, '').slice(0, 3);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (!LOGO_TYPES.includes(f.type)) { setErr('Use a PNG, JPG or WebP image for the preview. (PDF files can still be added in the form below.)'); return; }
    if (f.size > MAX_LOGO) { setErr('That file is over 10 MB.'); return; }
    setErr(''); setLogo(f); setLogoUrl(URL.createObjectURL(f));
  };
  const clearLogo = () => { setLogo(null); setLogoUrl(null); if (fileRef.current) fileRef.current.value = ''; };
  const reset = () => { setColor('Black'); setInk('Auto'); setPlacement('Front centre'); setText('YOUR TEAM'); setNumber('10'); clearLogo(); setErr(''); };

  // what sits where, by placement and view
  const onFront = view === 'front'; const showArt = placement === 'Back' ? !onFront : onFront;
  const chest = placement === 'Front chest';

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-14">
      {/* the shirt */}
      <div className="relative">
        <div className="relative mx-auto aspect-[400/440] w-full max-w-[34rem] rounded-lg bg-gradient-to-b from-white to-cement-200 p-4 shadow-lift">
          <div className="absolute right-4 top-4 z-10 inline-flex overflow-hidden rounded border border-ink/15 bg-white text-[13px] font-bold uppercase tracking-wider">
            {(['front', 'back'] as const).map((v) => (
              <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={`px-3.5 py-2 transition-colors ${view === v ? 'bg-ink text-white' : 'hover:bg-cement-100'}`}>{v}</button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.svg key={view} viewBox="0 0 400 440" role="img" aria-label={`Preview of a ${color} T-shirt, ${view}`} className="h-full w-full"
              initial={{ opacity: 0, rotateY: view === 'front' ? -40 : 40, scale: 0.96 }} animate={{ opacity: 1, rotateY: 0, scale: 1 }} exit={{ opacity: 0, rotateY: view === 'front' ? 40 : -40, scale: 0.96 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
              <defs>
                <linearGradient id="tee-shade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".34" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".24" /></linearGradient>
                <clipPath id="tee-clip"><path d={body} /></clipPath>
              </defs>
              <ellipse cx="200" cy="414" rx="118" ry="9" fill="#0d0f12" opacity=".14" />
              <motion.path d={body} animate={{ fill: shirt }} initial={false} transition={{ duration: 0.45 }} stroke="rgba(0,0,0,.18)" strokeWidth="2" />
              <path d={body} fill="url(#tee-shade)" />
              {/* seams and collar rib */}
              <g clipPath="url(#tee-clip)" fill="none" stroke="rgba(0,0,0,.16)" strokeWidth="2">
                <path d="M110 164 Q116 120 140 44" /><path d="M290 164 Q284 120 260 44" /><path d="M110 396 L290 396" />
              </g>
              <path d={`M140 44 Q200 ${onFront ? 104 : 70} 260 44`} fill="none" stroke="rgba(0,0,0,.34)" strokeWidth="9" strokeLinecap="round" />
              <path d={`M140 44 Q200 ${onFront ? 104 : 70} 260 44`} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="3" strokeLinecap="round" />

              {/* artwork */}
              {showArt && placement === 'Front centre' && (<g>
                {logoUrl && <image href={logoUrl} x="150" y="116" width="100" height="100" preserveAspectRatio="xMidYMid meet" />}
                {clean && <text x="200" y={logoUrl ? 252 : 210} textAnchor="middle" fill={fill} fontSize={fit(clean, 150, 40)} fontWeight="800" style={{ fontFamily: 'var(--ff-impact)' }}>{clean}</text>}
                {num && <text x="200" y={logoUrl ? 318 : 292} textAnchor="middle" fill={fill} fontSize="62" fontWeight="800" style={{ fontFamily: 'var(--ff-impact)' }}>{num}</text>}
              </g>)}
              {showArt && chest && (<g>
                {logoUrl && <image href={logoUrl} x="222" y="124" width="50" height="50" preserveAspectRatio="xMidYMid meet" />}
                {!logoUrl && clean && <text x="247" y="152" textAnchor="middle" fill={fill} fontSize={fit(clean, 62, 20)} fontWeight="800" style={{ fontFamily: 'var(--ff-impact)' }}>{clean}</text>}
              </g>)}
              {showArt && placement === 'Back' && (<g>
                {logoUrl && <image href={logoUrl} x="170" y="96" width="60" height="60" preserveAspectRatio="xMidYMid meet" />}
                {clean && <text x="200" y={logoUrl ? 190 : 150} textAnchor="middle" fill={fill} fontSize={fit(clean, 160, 38)} fontWeight="800" style={{ fontFamily: 'var(--ff-impact)' }}>{clean}</text>}
                {num && <text x="200" y="302" textAnchor="middle" fill={fill} fontSize="132" fontWeight="800" style={{ fontFamily: 'var(--ff-impact)' }}>{num}</text>}
              </g>)}
            </motion.svg>
          </AnimatePresence>
          {!showArt && <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center text-[13px] font-semibold uppercase tracking-wider text-ink-500">Switch to {placement === 'Back' ? 'back' : 'front'} to see your print</p>}
        </div>
        <p className="mx-auto mt-4 max-w-[34rem] text-[14px] leading-relaxed text-ink-500">A guide to placement and colour. Final artwork, sizes and fabric are confirmed in your quotation and design preview.</p>
      </div>

      {/* the controls */}
      <div className="flex flex-col gap-7">
        <fieldset>
          <legend className="label !mb-3">Shirt colour: <span className="font-normal text-ink-600">{color}</span></legend>
          <div className="flex flex-wrap gap-2.5">
            {SHIRTS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={c === color} aria-label={c} title={c}
                className={`h-10 w-10 rounded-full border-2 transition ${c === color ? 'scale-110 border-brand-500 shadow-red' : 'border-cement-300 hover:scale-105'}`}
                style={{ background: `linear-gradient(145deg, rgba(255,255,255,.35), transparent 60%), ${swatch(c)}` }} />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label !mb-3">Where does the print go?</legend>
          <div className="flex flex-wrap gap-2">
            {PLACEMENTS.map((p) => (
              <button key={p} type="button" onClick={() => setPlacement(p)} aria-pressed={p === placement}
                className={`rounded border-[1.5px] px-4 py-2.5 text-[14px] font-bold uppercase tracking-wider transition ${p === placement ? 'border-ink bg-ink text-white' : 'border-ink/25 bg-white hover:border-ink'}`}>{p}</button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
          <div><label className="label" htmlFor="d-text">Team or brand name</label><input id="d-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={18} className="field" autoComplete="off" placeholder="e.g. TIRUPPUR TIGERS" /></div>
          <div><label className="label" htmlFor="d-num">Number</label><input id="d-num" value={number} onChange={(e) => setNumber(e.target.value)} inputMode="numeric" maxLength={3} className="field" autoComplete="off" placeholder="10" /></div>
        </div>

        <fieldset>
          <legend className="label !mb-3">Print colour</legend>
          <div className="flex flex-wrap gap-2">
            {INKS.map((c) => (
              <button key={c} type="button" onClick={() => setInk(c)} aria-pressed={c === ink}
                className={`inline-flex items-center gap-2 rounded border-[1.5px] px-3.5 py-2 text-[14px] font-bold uppercase tracking-wider transition ${c === ink ? 'border-ink bg-ink text-white' : 'border-ink/25 bg-white hover:border-ink'}`}>
                {c !== 'Auto' && <span aria-hidden className="h-3.5 w-3.5 rounded-full border border-black/20" style={{ background: swatch(c) }} />}{c}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="label !mb-3">Your logo (optional)</p>
          {logo ? (
            <div className="flex items-center gap-3 rounded border border-ink/15 bg-white p-2.5">
              <img src={logoUrl ?? ''} alt="" className="h-12 w-12 rounded bg-cement-100 object-contain" />
              <span className="min-w-0 flex-1 truncate text-[15px]">{logo.name}</span>
              <button type="button" onClick={clearLogo} aria-label="Remove logo" className="grid h-9 w-9 place-items-center rounded hover:bg-cement-100"><X size={17} /></button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2.5 rounded border-[1.5px] border-dashed border-ink/35 bg-white px-4 py-5 text-[15px] font-semibold transition-colors hover:border-ink hover:bg-cement-100"><ImagePlus size={20} aria-hidden /> Add a PNG, JPG or WebP</button>
          )}
          <input ref={fileRef} type="file" accept={LOGO_TYPES.join(',')} className="sr-only" aria-label="Upload your logo" onChange={(e) => onFile(e.target.files?.[0])} />
          {err && <p role="alert" className="mt-2 text-[14px] text-brand-700">{err}</p>}
        </div>

        <div className="mt-1 flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary gap-3" onClick={() => onUse({ color, placement, text: clean, number: num, textColor: ink === 'Auto' ? (autoInk(shirt) === '#ffffff' ? 'White' : 'Black') : ink, logo })}>Use this design in my enquiry <ArrowDown size={16} aria-hidden /></button>
          <button type="button" className="btn btn-ghost gap-2" onClick={reset}><RotateCcw size={15} aria-hidden /> Reset</button>
        </div>
      </div>
    </div>
  );
}
