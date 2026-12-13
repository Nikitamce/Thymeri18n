const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const crypto=require('node:crypto'),vm=require('node:vm')
const root=path.resolve(__dirname,'../..'), repo=path.resolve(__dirname,'..')
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const paths=['resources/app.asar','Thymer.exe']
const read=(p)=>fs.readFileSync(p)
const dir=name=>path.join(__dirname,name)
const load=name=>JSON.parse(read(name))
function packCatalogs(){
  const cfg=load(dir('locale.json')),registry=load(path.join(repo,'registry/strings.json'))
  const data={defaultLocale:cfg.defaultLocale,names:cfg.names,roles:cfg.roles,catalogs:{}}
  for(const locale of Object.keys(cfg.names)){
    if(locale===cfg.defaultLocale)continue
    const base=path.join(repo,'locales',locale)
    const rules=load(path.join(base,'rules.json'))
    const pack=data.catalogs[locale]={extra:cfg[locale],editor:load(path.join(base,'editor.json')),desktop:load(path.join(base,'desktop.json')),templates:{desktop:{},editor:{}}}
    for(const {key,id,area} of registry){
      assert(Object.hasOwn(pack[area],key))
      if(key.includes('${'))pack.templates[area][key]={omit:rules.omit[id],plurals:rules.plurals[id]}
    }
  }
  return data
}
function unpack(buf){
  const n=buf.readUInt32LE(12),start=8+buf.readUInt32LE(4),header=buf.subarray(16,16+n)
  const tree=JSON.parse(header),files=new Map()
  function walk(node,base){
    for(const [name,info] of Object.entries(node.files)){
      if(info.files)walk(info,base+name+'/')
      else{
        assert(!info.unpacked&&!info.link)
        const offset=start+Number(info.offset)
        const content=buf.subarray(offset,offset+info.size)
        assert.equal(content.length,info.size)
        if(info.integrity)assert.equal(hash(content),info.integrity.hash,base+name)
        files.set(base+name,{content,info})
      }
    }
  }
  walk(tree,'')
  return {tree,files,digest:hash(header)}
}
function patch(buf){
  const {tree,files}=unpack(buf)
  const data=packCatalogs()
  function change(file,fn){
    const item=files.get(file)
    const text=fn(item.content.toString())
    new vm.Script(text,{filename:file})
    item.content=Buffer.from(text)
    const content=item.content,sha=hash(content)
    assert(content.length<4194304)
    Object.assign(item.info,{size:content.length,integrity:{algorithm:'SHA256',hash:sha,blockSize:4194304,blocks:[sha]}})
  }
  const lookup=require('./runtime.cjs').toString()
  const init='\nconst thymerLocaleHost=('+require('./host.cjs').toString()+')(a,jt,'+JSON.stringify(data)+',('+lookup+'),()=>a.Menu.setApplicationMenu(cr()));\n'
  change('dist/main/main.js',src=>{
    assert(src.includes('a.Menu.buildFromTemplate(t)')&&src.includes('Dr();or();Or();a.app.whenReady()'))
    return src.replace('a.Menu.buildFromTemplate(t)','a.Menu.buildFromTemplate(thymerLocaleHost.menu(t))')
      .replaceAll('a.dialog.showMessageBox(','thymerLocaleHost.message(')
      .replaceAll('a.dialog.showOpenDialog(','thymerLocaleHost.open(')
      .replace('Dr();or();Or();a.app.whenReady()',s=>init+s)
  })
  for(const name of ['preload','findbar-preload']){
    change('dist/preload/'+name+'.js',src=>src+'\n;if(process.isMainFrame!==false){('+require('./renderer.cjs').toString()+')(require("electron").ipcRenderer,('+lookup+'),window).catch(err=>console.error("Thymer i18n",err))}\n')
  }
  let offset=0
  const blocks=[]
  for(const {info,content} of files.values()){
    info.offset=String(offset)
    blocks.push(content)
    offset+=content.length
  }
  const json=Buffer.from(JSON.stringify(tree))
  const payload=(json.length+7)&~3
  const prefix=Buffer.alloc(payload+12)
  prefix.writeUInt32LE(4)
  prefix.writeUInt32LE(payload+4,4)
  prefix.writeUInt32LE(payload,8)
  prefix.writeUInt32LE(json.length,12)
  json.copy(prefix,16)
  return Buffer.concat([prefix,...blocks])
}
function updateIntegrity(original,before,after){
  const buf=Buffer.from(original)
  const offset=buf.indexOf(before)
  assert(offset>0 && buf.lastIndexOf(before)===offset)
  assert(buf.toString('ascii',offset-70,offset).includes('app.asar'))
  buf.write(after,offset,64,'ascii')
  const pe=buf.readUInt32LE(60)
  assert.equal(buf.readUInt32LE(pe),0x4550)
  const optional=pe+24
  const cert=optional+(buf.readUInt16LE(optional)===0x20b?112:96)+32
  assert.equal(buf.readUInt32LE(cert),0,'Signed executable, abort')
  if(buf.readUInt32LE(optional+64)){
    buf.writeUInt32LE(0,optional+64)
    let sum=0
    for(let i=0;i<buf.length;i+=2){
      sum+=buf[i]+((buf[i+1]||0)<<8)
      sum=(sum&65535)+(sum>>>16)
    }
    buf.writeUInt32LE(((sum&65535)+(sum>>>16))+buf.length,optional+64)
  }
  return buf
}
function verify([asar,exe]){
  const result=unpack(asar)
  assert(exe.includes(result.digest))
  return result
}
function getPair(base){return paths.map(f=>read(path.join(base,f)))}
function writePair(base,files){
  fs.mkdirSync(path.join(base,'resources'),{recursive:true})
  paths.forEach((f,i)=>fs.writeFileSync(path.join(base,f),files[i],{flag:'wx'}))
}
function run(action){
  const current=getPair(root)
  const backup=dir('original')
  const inputs=fs.existsSync(backup)?getPair(backup):current
  const old=verify(inputs)
  assert.equal(old.digest,'d5bc05af3af1d34d2961308d524cc346beac3a30054f5fd31be50486655f58b2','Unexpected Thymer release')
  const prior=dir('installed.json')
  const known=fs.existsSync(prior)?load(prior):[]
  const actual=current.map(hash)
  assert([inputs.map(hash),known].some(pair=>pair.length===2&&pair.every((h,i)=>h===actual[i])),'Installation changed')
  if(action==='verify'){
    const check=verify(current)
    console.log({files:check.files.size,header:check.digest,localized:check.digest!==old.digest})
    return
  }
  assert(['install','restore','check'].includes(action))
  let target=inputs
  if(action!=='restore'){
    const asar=patch(inputs[0])
    target=[asar,updateIntegrity(inputs[1],old.digest,unpack(asar).digest)]
  }
  const check=verify(target)
  assert.equal(check.files.size,old.files.size)
  console.log({files:check.files.size,header:check.digest})
  if(action==='check')return
  const running=require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','@(Get-Process -Name Thymer -ErrorAction SilentlyContinue).Count; exit 0'],{windowsHide:true}).toString().trim()
  assert.equal(running,'0','Close Thymer first')
  if(!fs.existsSync(backup))writePair(backup,inputs)
  assert.deepEqual(getPair(backup).map(hash),inputs.map(hash))
  const dests=paths.map(f=>path.join(root,f))
  const staged=dests.map(f=>f+'.i18n-'+crypto.randomUUID())
  let moved=0
  try{
    staged.forEach((f,i)=>fs.writeFileSync(f,target[i],{flag:'wx'}))
    assert.deepEqual(staged.map(f=>hash(read(f))),target.map(hash))
    for(const [i,dest] of dests.entries()){
      fs.renameSync(staged[i],dest)
      moved++
    }
    assert.deepEqual(getPair(root).map(hash),target.map(hash))
    if(action==='install')fs.writeFileSync(prior,JSON.stringify(target.map(hash)))
  }catch(err){
    for(let i=0;i<moved;i++)fs.writeFileSync(dests[i],current[i])
    throw err
  }finally{for(const f of staged)if(fs.existsSync(f))fs.unlinkSync(f)}
}
module.exports={packCatalogs,patch,unpack}
if(require.main===module)run(process.argv[2]||'check')


