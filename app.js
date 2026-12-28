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

function direction(a, views, span) {
  const theta = a*span*Math.PI/(180*views)
  // A tiny cos(π/2) error can send half-bin ties to different detectors.
  return [a*span === 90*views ? 0 : Math.cos(theta), Math.sin(theta)]
}

function rmse(pixels, image) {
  return Math.sqrt(pixels.reduce((sum,p,k)=>sum+(p-image[k])**2,0)/pixels.length)
}

// Unit-spaced Ram-Lak filter, with zero outside each projection.
function filteredBackproject(data, width, n, span) {
  const views = data.length/width
  const step = span*Math.PI/(180*views)
  const pixels = new Float64Array(n*n)
  const filtered = new Float64Array(width)
  const kernel = new Float64Array(width)
  kernel[0] = .25
  for (let d=1; d<width; d+=2) kernel[d] = -1/(Math.PI*d)**2
  for (let a=0; a<views; a++) {
    const row = data.subarray(a*width,(a+1)*width)
    for (let i=0; i<width; i++) {
      let sum = 0
      for (let j=0; j<width; j++) sum += row[j]*kernel[Math.abs(i-j)]
      filtered[i] = sum
    }
    // Linearly interpolate between detector centers, then integrate over angles.
    const [c,s] = direction(a,views,span)
    for (let k=0; k<pixels.length; k++) {
      const x = k%n-(n-1)/2, y = Math.floor(k/n)-(n-1)/2
      const t = x*c+y*s+(width-1)/2
      const i = Math.floor(t), f = t-i
      pixels[k] += step*((1-f)*filtered[i]+f*filtered[i+1])
    }
  }
  return pixels
}

// Reuse a seeded Gaussian sample across both methods and pass counts.
function addNoise(data, percent, seed) {
  const sigma = data.reduce((peak,v)=>Math.max(peak,v),0)*percent/100
  if (!sigma) return
  function uniform() {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0
    return (seed+.5)/4294967296
  }
  // Box-Muller gives two independent standard normal draws per pair.
  for (let i=0; i<data.length; i+=2) {
    const radius = sigma*Math.sqrt(-2*Math.log(uniform()))
    const angle = 2*Math.PI*uniform()
    data[i] += radius*Math.cos(angle)
    if (i+1<data.length) data[i+1] += radius*Math.sin(angle)
  }
}

// Store one detector index per pixel per view, avoiding a dense system matrix.
function reconstruct(image, n, views, span, iterations, noisePercent=0, seed=1) {
  const width = Math.ceil(n*Math.SQRT2)+1
  const data = new Float64Array(width*views)
  const count = new Uint32Array(data.length)
  const detector = new Uint32Array(image.length*views)
  for (let a=0; a<views; a++) {
    const [c,s] = direction(a,views,span)
    for (let k=0; k<image.length; k++) {
      const x = k%n-(n-1)/2, y = Math.floor(k/n)-(n-1)/2
      const bin = a*width+Math.round(x*c+y*s+(width-1)/2)
      detector[a*image.length+k] = bin
      data[bin] += image[k]
      count[bin]++
    }
  }
  if (noisePercent) addNoise(data,noisePercent,seed)
  const pixels = new Float64Array(image.length)
  const passErrors = []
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
    passErrors.push(rmse(pixels,image))
  }
  const error = passErrors.length ? passErrors[passErrors.length-1] : rmse(pixels,image)
  return {pixels,data,width,rmse:error,passErrors}
}

function stamp(image,n,x,y,ink) {
  for (let k=0;k<image.length;k++) {
    if ((k%n+.5-x)**2+(Math.floor(k/n)+.5-y)**2<16) image[k]=ink
  }
}

if (typeof module !== 'undefined') module.exports = {stamp,phantom,reconstruct,filteredBackproject,rmse}
else {
  const $ = id => document.getElementById(id)
  const n = 96, source = $('source')
  let image = phantom(n), ink = 1, scheduled = false
  let seed = 1
  function paint(canvas, values, width, scale=1) {
    canvas.width = width
    canvas.height = values.length/width
    canvas.style.aspectRatio = '1'
    const ctx = canvas.getContext('2d')
    const frame = ctx.createImageData(width, canvas.height)
    values.forEach((v,k)=>{
      const t = Math.max(0,Math.min(1,v/scale))
      frame.data.set([8+247*t*t,14+239*t,22+215*Math.sqrt(t),255],4*k)
    })
    ctx.putImageData(frame,0,0)
  }
  function showErrors(errors) {
    const low = Math.min(...errors), high = Math.max(...errors)
    const best = errors.indexOf(low)+1
    $('best').textContent = low===high && errors.length>1
      ? 'All passes tied at '+low.toFixed(4)
      : 'Lowest RMSE so far · '+low.toFixed(4)+' on pass '+best
    const list = $('history')
    list.textContent = ''
    errors.forEach((error,i)=>{
      const row = document.createElement('li')
      const bar = document.createElement('i')
      bar.setAttribute('aria-hidden','true')
      bar.style.width = (high ? 100*error/high : 0)+'%'
      if (error===low) row.className = 'lowest'
      row.append('Pass '+(i+1),bar,error.toFixed(4))
      list.append(row)
    })
  }
  function render() {
    scheduled = false
    const [views,span,steps] = ['views','angle','steps'].map(id=>+$(id).value)
    $('v').value = views
    $('a').value = span+'°'
    $('i').value = steps
    const noise = +$('noise').value
    $('level').value = noise+'%'
    $('noise').setAttribute('aria-valuetext',noise+' percent of peak projection')
    $('resample').disabled = noise===0
    $('sample').textContent = noise ? 'Sample '+seed : 'Noise off'
    const r = reconstruct(image,n,views,span,steps,noise,seed)
    const filtered = filteredBackproject(r.data,r.width,n,span)
    paint(source,image,n)
    paint($('scan'),r.data,r.width,Math.max(1,...r.data))
    paint($('result'),r.pixels,n)
    paint($('filtered'),filtered,n)
    $('filteredError').textContent = 'RMSE '+rmse(filtered,image).toFixed(4)
    $('error').textContent = 'RMSE '+r.rmse.toFixed(4)
    showErrors(r.passErrors)
  }
  function update() {
    if (!scheduled) requestAnimationFrame(render)
    scheduled = true
  }
  document.querySelectorAll('nav input').forEach(el=>el.oninput=update)
  source.onpointerdown = e => { source.setPointerCapture(e.pointerId); draw(e) }
  source.onpointermove = e => { if (source.hasPointerCapture(e.pointerId)) draw(e) }
  function draw(e) {
    const b = source.getBoundingClientRect()
    const x = (e.clientX-b.left)*n/b.width, y = (e.clientY-b.top)*n/b.height
    stamp(image,n,x,y,ink)
    update()
  }
  function positionBrush() {
    for (const axis of ['col','row']) {
      $(axis+'Value').value = $(axis).value
      $('cursor').style[axis==='col'?'left':'top'] = 100*($(axis).value-.5)/n+'%'
    }
  }
  $('col').oninput = $('row').oninput = positionBrush
  positionBrush()
  $('stamp').onclick = () => {
    stamp(image,n,$('col').value-.5,$('row').value-.5,ink)
    update()
  }
  $('brush').onclick = () => {
    ink=1-ink
    $('brush').textContent='Brush · '+(ink?'Add':'Erase')
    $('stamp').textContent=ink?'Add here':'Erase here'
  }
  $('resample').onclick = () => { seed++; update() }
  $('reset').onclick = () => { image=phantom(n); seed=1; update() }
  $('clear').onclick = () => { image.fill(0); update() }
  function save(id,name) {
    if (scheduled) render()
    const link = document.createElement('a')
    link.download=name
    link.href=$(id).toDataURL()
    link.click()
  }
  $('save').onclick = () => save('result','slice.png')
  $('saveFiltered').onclick = () => save('filtered','slice-filtered.png')
  render()
}
