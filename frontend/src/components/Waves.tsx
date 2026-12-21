import { useEffect, useRef } from 'react'
// Two depth-sorted sheets of luminous threads, sampled in screen space.
export function Waves() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext('2d')!
    function paint() {
      const w = el.clientWidth,
        h = el.clientHeight,
        d = Math.min(devicePixelRatio, 2)
      el.width = w * d
      el.height = h * d
      ctx.scale(d, d)
      let seed = 45
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < w * 0.6; i++) {
        const x = rand() * w,
          y = rand() * h
        ctx.fillStyle = 'rgba(92,148,255,' + rand() ** 3 * 0.84 + ')'
        ctx.beginPath()
        ctx.arc(x, y, rand() ** 4 * 1.3 + 0.25, 0, 7)
        ctx.fill()
      }
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(side === 1 ? w : 0, 0)
        ctx.scale(-side, 1)
        const width = w * 0.52
        for (let j = 0; j < 105; j++) {
          const v = j / 104
          const color =
            side < 0 ? (v < 0.52 ? '78,52,255' : '26,100,255') : v < 0.46 ? '6,99,255' : '0,169,255'
          const amp = 0.077 + 0.35 * Math.pow(Math.cos(v * 6.5), 18) + 0.075 * Math.sin(v * Math.PI)
          const grad = ctx.createLinearGradient(0, 0, width, 0)
          for (const [t, a] of [
            [0, 0.92],
            [0.26, 1],
            [0.49, 0.55],
            [0.7, 0.15],
            [1, 0],
          ])
            grad.addColorStop(t, 'rgba(' + color + ',' + amp * a + ')')
          ctx.strokeStyle = grad
          ctx.lineWidth = rand() * 0.8 + 0.35
          ctx.beginPath()
          for (let x = 0; x < width; x += 2) {
            const t = x / width
            const center =
              side < 0
                ? 0.48 + 0.29 * t - 0.119 * Math.sin(7 * t + 0.45)
                : 0.49 + 0.24 * t - 0.125 * Math.sin(7 * t + 0.1)
            const y =
              h *
              (center +
                (v - 0.5) * (0.272 * Math.cos(t * 6 + v * 1.4) + 0.048) +
                0.035 * Math.sin(12 * t + v * 4 + side))
            ctx.lineTo(x, y)
            if (rand() < 0.086) {
              ctx.fillStyle = 'rgba(' + color + ',' + rand() * (1 - t) ** 1.7 * 1.5 + ')'
              const r = rand() ** 3 * 2 + 0.35
              ctx.fillRect(x, y + (rand() - 0.5) * 86, r, r)
            }
          }
          ctx.stroke()
        }
        ctx.restore()
      }
    }
    const observer = new ResizeObserver(paint)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return <canvas aria-hidden ref={ref} />
}
