const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process'),assert=require('assert/strict')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'thymer-i18n-test-'))
try {
 for(const name of ['plugin','registry','locales']) fs.cpSync(path.resolve(name),path.join(root,name),{recursive:true})
 const configPath=path.join(root,'plugin/locale.json'),config=JSON.parse(fs.readFileSync(configPath))
 config.names.fr='Français';config.fr={'Interface language':'Langue'};fs.writeFileSync(configPath,JSON.stringify(config))
 const dir=path.join(root,'locales/fr');fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'editor.json'),JSON.stringify({Theme:'Thème'}));fs.writeFileSync(path.join(dir,'desktop.json'),'{}');fs.writeFileSync(path.join(dir,'rules.json'),JSON.stringify({contexts:{},omit:{},plurals:{}}))
 cp.execFileSync(process.execPath,[path.join(root,'plugin/build.cjs')]);const line=fs.readFileSync(path.join(root,'plugin/plugin.js'),'utf8').split('\n')[0];const data=JSON.parse(line.slice('const thymerI18nData = '.length,-1))
 assert.equal(data.catalogs.fr.editor.Theme,'Thème');assert.equal(data.catalogs.fr.extra['Interface language'],'Langue');console.log('Additional locale build passed')
} finally {fs.rmSync(root,{recursive:true,force:true})}
