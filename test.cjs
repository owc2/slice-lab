const test = require('node:test')
const assert = require('node:assert/strict')
const {phantom,reconstruct} = require('./app.js')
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
