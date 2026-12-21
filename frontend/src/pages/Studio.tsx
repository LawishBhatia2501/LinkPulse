import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { Copy, Download, ScanLine } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../components/ui'
import { short, useData, type Item } from '../api'
function download(url: string, format: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = 'linkpulse.' + format
  a.click()
}
async function raster(svg: string, size: number) {
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, size, size)
  return canvas
}
export default function Studio() {
  const [params] = useSearchParams(),
    initial = params.get('code') || ''
  const [code, pick] = useState(initial),
    [custom, write] = useState('https://example.com'),
    [dark, fg] = useState('#08122b'),
    [light, bg] = useState('#ffffff'),
    [width, resize] = useState(512),
    [margin, pad] = useState(4),
    [level, ecc] = useState<'L' | 'M' | 'Q' | 'H'>('H'),
    [logo, brand] = useState(''),
    [result, render] = useState<{ svg: string; png: string; valid: boolean }>(),
    [err, fail] = useState('')
  const { data } = useData<{ items: Item[] }>('/links?size=100')
  const value = code ? short(code) : custom
  useEffect(() => {
    let active = true
    render(undefined)
    fail('')
    const timer = setTimeout(async () => {
      try {
        if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) throw Error()
        let svg = await QRCode.toString(value, {
          type: 'svg',
          width,
          margin,
          errorCorrectionLevel: level,
          color: { dark, light },
        })
        if (logo)
          svg = svg.replace(
            '</svg>',
            '<image href="' + logo + '" x="41%" y="41%" width="18%" height="18%"/></svg>',
          )
        const canvas = await raster(svg, width)
        const valid =
          jsQR(canvas.getContext('2d')!.getImageData(0, 0, width, width).data, width, width)?.data ===
          value
        if (active) render({ svg, png: canvas.toDataURL(), valid })
      } catch {
        if (active) fail('Use a valid HTTP or HTTPS URL that fits in a QR code.')
      }
    }, 180)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [value, width, margin, dark, light, level, logo])
  return (
    <div className="twocol studio">
      <article className="panel stack">
        <h2>Customize</h2>
        <label>
          Link
          <select value={code} onChange={(e) => pick(e.target.value)}>
            <option value="">Custom URL</option>
            {initial && !data?.items.some((l) => l.code === initial) && <option>{initial}</option>}
            {data?.items.map((l) => (
              <option key={l.code} value={l.code}>
                /r/{l.code}
              </option>
            ))}
          </select>
        </label>
        <label>
          URL
          <input value={value} readOnly={!!code} onChange={(e) => write(e.target.value)} />
        </label>
        <div className="twocol">
          <label>
            Foreground
            <input type="color" value={dark} onChange={(e) => fg(e.target.value)} />
            {dark}
          </label>
          <label>
            Background
            <input type="color" value={light} onChange={(e) => bg(e.target.value)} />
            {light}
          </label>
        </div>
        <label>
          Size · {width} px
          <input
            type="range"
            min={192}
            max={1536}
            step={64}
            value={width}
            onChange={(e) => resize(+e.target.value)}
          />
        </label>
        <label>
          Margin · {margin} modules
          <input type="range" min={0} max={12} value={margin} onChange={(e) => pad(+e.target.value)} />
        </label>
        <label>
          Error correction
          <select value={level} onChange={(e) => ecc(e.target.value as typeof level)}>
            {['L', 'M', 'Q', 'H'].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          Center logo · PNG or JPEG, up to 1 MB
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (!f) return
              if (f.size > 1000000 || !['image/png', 'image/jpeg'].includes(f.type))
                return toast.error('Use PNG or JPEG up to 1 MB')
              const reader = new FileReader()
              reader.onload = () => brand(String(reader.result))
              reader.readAsDataURL(f)
            }}
          />
        </label>
        {logo && (
          <Button variant="outline" onClick={() => brand('')}>
            Remove logo
          </Button>
        )}
      </article>
      <article className="panel stack items-center justify-center text-center">
        <h2>Live preview</h2>
        {result ? (
          <>
            <div className="qrCanvas">
              <img src={result.png} alt="QR code preview" />
            </div>
            <p>
              <ScanLine />{' '}
              {result.valid ? 'Scan verified' : 'Scan failed. Increase contrast or remove the logo.'}
            </p>
            <div className="row flex-wrap justify-center">
              <Button onClick={() => download(result.png, 'png')}>
                <Download /> PNG
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  download('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(result.svg), 'svg')
                }
              >
                <Download /> SVG
              </Button>
              {navigator.clipboard && typeof ClipboardItem !== 'undefined' && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      const blob = new Blob(
                        [Uint8Array.from(atob(result.png.split(',')[1]), (c) => c.charCodeAt(0))],
                        { type: 'image/png' },
                      )
                      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
                      toast.success('Image copied')
                    } catch {
                      toast.error('Clipboard unavailable. Download the PNG instead.')
                    }
                  }}
                >
                  <Copy /> Copy
                </Button>
              )}
            </div>
          </>
        ) : (
          <p>{err || 'Generating…'}</p>
        )}
      </article>
    </div>
  )
}
