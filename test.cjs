const test = require('node:test')
const assert = require('node:assert/strict')
const {stamp,phantom,reconstruct,filteredBackproject,rmse} = require('./app.js')
test('blank image stays blank',()=>assert.equal(reconstruct(new Float64Array(64),8,5,90,2).rmse,0))
test('every view conserves total intensity',()=>{
  const x=phantom(32), r=reconstruct(x,32,23,180,2)
  const sum=a=>a.reduce((s,v)=>s+v,0)
  for(let i=0;i<23;i++) assert.ok(Math.abs(sum(r.data.slice(i*r.width,(i+1)*r.width))-sum(x))<1e-8)
})
test('more views reduce reconstruction error on reference phantom',()=>{
  const scan=v=>reconstruct(phantom(48),48,v,180,6).rmse
  assert.ok(scan(60)<scan(5) && scan(60)<.03)
})
test('orthogonal views measure exact column and row sums',()=>{
  for (const n of [31,32,96]) {
    const image=Float64Array.from({length:n*n},(_,k)=>1+k)
    const {data,width}=reconstruct(image,n,2,180,1)
    const columns=Array(n).fill(0), rows=Array(n).fill(0)
    image.forEach((value,k)=>{
      columns[k%n]+=value
      rows[Math.floor(k/n)]+=value
    })
    assert.deepEqual([...data.slice(0,width)].filter(Boolean),columns)
    assert.deepEqual([...data.slice(width)].filter(Boolean),rows)
  }
})
test('filtered back-projection gives zero for an empty scan',()=>{
  const pixels=filteredBackproject(new Float64Array(13*5),13,8,60)
  assert.deepEqual(pixels,new Float64Array(64))
})
test('a central impulse gives the signed ramp kernel with angular weighting',()=>{
  const data=Float64Array.of(0,0,1,0,0)
  for (const span of [60,180]) {
    const p=filteredBackproject(data,5,3,span)
    const step=span*Math.PI/180
    assert.ok(Math.abs(p[4]-step/4)<1e-12)
    assert.ok(Math.abs(p[3]+step/Math.PI**2)<1e-12)
    assert.equal(p[3],p[5])
  }
})
test('half-bin detector positions interpolate neighboring samples',()=>{
  const p=filteredBackproject(Float64Array.of(0,0,1,0,0),5,2,180)
  const expected=Math.PI*(.25-1/Math.PI**2)/2
  assert.ok(p.every(v=>Math.abs(v-expected)<1e-12))
})
test('both methods use the same unmodified measurements on the demo',()=>{
  const x=phantom(96)
  const scan=reconstruct(x,96,90,180,4)
  const original=scan.data.slice()
  const p=filteredBackproject(scan.data,scan.width,96,180)
  assert.deepEqual(scan.data,original)
  assert.ok(rmse(p,x)<.1)
  assert.ok(scan.rmse<.04)
  const sparse=reconstruct(x,96,28,180,1)
  assert.ok(rmse(filteredBackproject(sparse.data,sparse.width,96,180),x)>rmse(p,x))
})

test('noise is repeatable and independent of iterative passes',()=>{
  const x=phantom(32), original=x.slice()
  const run=(passes,noise,seed)=>reconstruct(x,32,20,180,passes,noise,seed)
  const clean=run(2), noisy=run(2,3,7)
  assert.deepEqual(run(2,0,8),clean)
  assert.notDeepEqual(noisy.data,clean.data)
  assert.deepEqual(noisy.data,run(7,3,7).data)
  assert.notDeepEqual(noisy.data,run(2,3,8).data)
  assert.deepEqual(x,original)
  assert.ok(noisy.pixels.every(Number.isFinite))
  assert.ok(filteredBackproject(noisy.data,noisy.width,32,180).every(Number.isFinite))
})
test('noise standard deviation follows the requested percentage of the clean peak',()=>{
  const x=phantom(64)
  const scan=noise=>reconstruct(x,64,90,180,1,noise,1).data
  const clean=scan(0), low=scan(2), high=scan(4)
  const scale=Math.max(...clean)*.02
  const z=low.map((v,i)=>(v-clean[i])/scale)
  const mean=z.reduce((a,b)=>a+b,0)/z.length
  const rms=Math.sqrt(z.reduce((a,b)=>a+b*b,0)/z.length)
  assert.ok(Math.abs(mean)<.05 && Math.abs(rms-1)<.05)
  assert.ok(high.every((v,i)=>Math.abs(v-clean[i]-2*(low[i]-clean[i]))<1e-10))
  assert.ok(reconstruct(new Float64Array(64),8,5,90,2,5).data.every(v=>v===0))
})

test('each recorded error matches a separate run on the same noisy data',()=>{
  const x=phantom(32)
  const scan=passes=>reconstruct(x,32,26,180,passes,2,17)
  const r=scan(6)
  assert.equal(r.passErrors.length,6)
  r.passErrors.forEach((value,i)=>assert.equal(value,scan(i+1).rmse))
  assert.equal(r.passErrors[5],r.rmse)
})
test('blank images have a flat zero error history',()=>{
  const r=reconstruct(new Float64Array(64),8,5,90,4)
  assert.deepEqual(r.passErrors,[0,0,0,0])
})

test('brush adds and erases the same disk around a pixel center',()=>{
  const image=new Float64Array(16*16)
  stamp(image,16,8.5,8.5,1)
  assert.equal(image[8*16+8],1)
  assert.equal(image[8*16+11],1)
  assert.equal(image[8*16+12],0)
  assert.equal(image[11*16+11],0)
  stamp(image,16,8.5,8.5,0)
  assert.ok(image.every(value=>value===0))
})

test('corner strokes stay inside the image without wrapping rows',()=>{
  const image=new Float64Array(16*16)
  stamp(image,16,.5,15.5,1)
  assert.equal(image[15*16],1)
  assert.equal(image[12*16],1)
  assert.equal(image[14*16+15],0)
  assert.equal(image[0],0)
})
