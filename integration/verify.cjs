const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const asar=require('@electron/asar'),crypto=require('node:crypto')
const source=process.argv[2]||'../../resources/app.asar'
const base=fs.existsSync('original/resources/app.asar')?'original/resources/app.asar':'../../resources/app.asar'
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const digest=hash(asar.getRawHeader(source).headerString)
assert.deepEqual(asar.listPackage(source),asar.listPackage(base))
const changed=[]
let n=0
for(const p of asar.listPackage(source)){
  const name=p.slice(1),meta=asar.statFile(source,name)
  if(meta.files)continue
  const blob=asar.extractFile(source,name)
  if(meta.integrity)assert.equal(hash(blob),meta.integrity.hash)
  if(!blob.equals(asar.extractFile(base,name)))changed.push(name.split(path.sep).join('/'))
  n++
}
assert.deepEqual(changed.sort(),['dist/main/main.js','dist/preload/findbar-preload.js','dist/preload/preload.js'])
if(!process.argv[2]){
  const original=fs.readFileSync('original/Thymer.exe'),now=fs.readFileSync('../../Thymer.exe')
  const before=hash(asar.getRawHeader(base).headerString)
  const offset=original.indexOf(before)
  assert.equal(now.indexOf(digest),offset)
  original.copy(now,offset,offset,offset+64)
  const checksum=original.readUInt32LE(60)+24+64
  original.copy(now,checksum,checksum,checksum+4)
  assert(original.equals(now))
}
console.log({n,changed,digest})

