// Pure lookup shared by the main process and isolated renderer.
module.exports = function createLookup(data, area) {
  const {defaultLocale, names, catalogs} = data
  const cache = new Map()
  function compile(locale) {
    const {editor,desktop,extra,templates} = catalogs[locale]
    const dict = Object.assign(Object.create(null),area === 'desktop' ? desktop : editor,extra)
    const dynamic = new Map()
    for (const [key,rule] of Object.entries(templates[area])) {
      // Only match complete sentences with literal anchors. Never treat a bare value as UI.
      const parts=key.split(/(\$\{\d+\})/g)
      if((parts[0].length<4 && !Object.hasOwn(extra,key)) || parts.length>9 || !dict[key]) continue
      const indices=[]
      const pattern=parts.map((p,i)=>{
        if(i%2===0)return p.replace(/[.*+?^{}()|[\]\\$]/g,'\\$&')
        indices.push(Number(p.slice(2,-1)))
        return rule.omit?.includes(indices.at(-1)) ? '(s|es|st|nd|rd|th| was|s were| is|s are|is|are|)' : '(.{1,160}?)'
      }).join('')
      const bucket=parts[0].slice(0,4)
      if(!dynamic.has(bucket))dynamic.set(bucket,[])
      dynamic.get(bucket).push({re:new RegExp('^'+pattern+'$','u'),indices,rule,key})
    }
    const plural=new Intl.PluralRules(locale)
    return function lookup(text,allowDynamic){
      const k=text.trim()
      if(!k || k.length>2000)return text
      const normalized=k.replace(/\s+/g,' ')
      let v=dict[k]??dict[normalized]
      if(v===undefined && allowDynamic){
        for(const {re,indices,rule,key} of [...dynamic.get(k.slice(0,4))||[],...dynamic.get('')||[]]){
          const match=re.exec(k)
          if(!match)continue
          const args=[]
          indices.forEach((index,i)=>{args[index]=match[i+1]})
          const forms=rule.plurals
          const format=forms?.[plural.select(Number(args[forms?.index]))]??dict[key]
          v=format.replace(/\$\{(\d+)\}/g,(token,index)=>rule.omit?.includes(+index)?'':args[index]??token).trimEnd()
          break
        }
      }
      return v===undefined ? text : text.replace(k,()=>v)
    }
  }
  return (locale,text,dynamic=false)=>{
    if(typeof text!=='string'||locale===defaultLocale||!Object.hasOwn(names,locale))return text
    if(!cache.has(locale))cache.set(locale,compile(locale))
    return cache.get(locale)(text,dynamic)
  }
}
