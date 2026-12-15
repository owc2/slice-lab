'use strict'

function phantom(n) {
  return Float64Array.from({length:n*n}, (_, k) => {
    const x = (k%n+.5)/n-.5, y = (Math.floor(k/n)+.5)/n-.5
    if ((x/.33)**2+(y/.43)**2 > 1) return 0
    if ((x/.31)**2+(y/.41)**2 > 1) return 1
    if ((x+.12)**2+(y+.13)**2 < .006) return .9
    if ((x-.1)**2+(y-.18)**2 < .002) return .72
    return ((x-.1)/.09)**2+((y+.06)/.17)**2 < 1 ? .05 : .38
  })
}

// Store one detector index per pixel per view, avoiding a dense system matrix.
function reconstruct(image, n, views, span, iterations) {
  const width = Math.ceil(n*Math.SQRT2)+1
  const data = new Float64Array(width*views)
  const count = new Uint32Array(data.length)
  const detector = new Uint32Array(image.length*views)
  for (let a=0; a<views; a++) {
    const theta = a*span*Math.PI/(180*views)
    // A tiny cos(π/2) error can send half-bin ties to different detectors.
    const c = a*span === 90*views ? 0 : Math.cos(theta)
    const s = Math.sin(theta)
    for (let k=0; k<image.length; k++) {
      const x = k%n-(n-1)/2, y = Math.floor(k/n)-(n-1)/2
      const bin = a*width+Math.round(x*c+y*s+(width-1)/2)
      detector[a*image.length+k] = bin
      data[bin] += image[k]
      count[bin]++
    }
  }
  const pixels = new Float64Array(image.length)
  const residual = new Float64Array(width)
  // Parallel rays in a single view have disjoint pixel supports.
  for (let pass=0; pass<iterations; pass++) {
    for (let a=0; a<views; a++) {
      const start = a*width
      residual.set(data.subarray(start,start+width))
      const offset = a*image.length
      for (let k=0; k<pixels.length; k++) residual[detector[offset+k]-start] -= pixels[k]
      for (let k=0; k<pixels.length; k++) {
        const bin = detector[offset+k]
        pixels[k] = Math.max(0,pixels[k]+.8*residual[bin-start]/count[bin])
      }
    }
  }
  const mse = pixels.reduce((sum,p,k)=>sum+(p-image[k])**2,0)/pixels.length
  return {pixels,data,width,rmse:Math.sqrt(mse)}
}

if (typeof module !== 'undefined') module.exports = {phantom,reconstruct}
else {
  const $ = id => document.getElementById(id)
  const n = 96, source = $('source')
  let image = phantom(n), ink = 1, scheduled = false
  function paint(canvas, values, width, scale=1) {
    canvas.width = width
    canvas.height = values.length/width
    canvas.style.aspectRatio = '1'
    const ctx = canvas.getContext('2d')
    const frame = ctx.createImageData(width, canvas.height)
    values.forEach((v,k)=>{
      const t = Math.min(1,v/scale)
      frame.data.set([8+247*t*t,14+239*t,22+215*Math.sqrt(t),255],4*k)
    })
    ctx.putImageData(frame,0,0)
  }
  function render() {
    scheduled = false
    const [views,span,steps] = ['views','angle','steps'].map(id=>+$(id).value)
    $('v').value = views
    $('a').value = span+'°'
    $('i').value = steps
    const r = reconstruct(image,n,views,span,steps)
    paint(source,image,n)
    paint($('scan'),r.data,r.width,Math.max(1,...r.data))
    paint($('result'),r.pixels,n)
    $('error').textContent = 'RMSE '+r.rmse.toFixed(4)
  }
  function update() {
    if (!scheduled) requestAnimationFrame(render)
    scheduled = true
  }
  document.querySelectorAll('input').forEach(el=>el.oninput=update)
  source.onpointerdown = e => { source.setPointerCapture(e.pointerId); draw(e) }
  source.onpointermove = e => { if (source.hasPointerCapture(e.pointerId)) draw(e) }
  function draw(e) {
    const b = source.getBoundingClientRect()
    const x = (e.clientX-b.left)*n/b.width, y = (e.clientY-b.top)*n/b.height
    for (let k=0;k<image.length;k++) {
      if ((k%n+.5-x)**2+(Math.floor(k/n)+.5-y)**2<16) image[k]=ink
    }
    update()
  }
  $('brush').onclick = () => { ink=1-ink; $('brush').textContent='Brush · '+(ink?'Add':'Erase') }
  $('reset').onclick = () => { image=phantom(n); update() }
  $('clear').onclick = () => { image.fill(0); update() }
  $('save').onclick = () => {
    const link = document.createElement('a')
    link.download='slice.png'
    link.href=$('result').toDataURL()
    link.click()
  }
  render()
}
