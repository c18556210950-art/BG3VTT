import {relics,relicTitle} from './scene/relics.js'
import {deepScene} from './scene/deep.js'
import {createRoom} from './engine.js'
import {waveEcho} from './scene/wave-echo.js'

export function readRoomCatalog(data){
  const catalog=data?.version===2?data:{version:2,rooms:[{id:'training',title:'战术训练场',saved:data}]}
  const rooms=[...catalog.rooms]
  for(const [id,title] of [['relics',relicTitle],['wave-echo','回声洞'],['gracklstugh','格拉克斯图格 · 刃城 3D'],['whorlstone','涡石隧道 · Whorlstone 4.2']]){
    if(!rooms.some(entry=>entry.id===id))rooms.push({id,title,saved:null})
  }
  return {...catalog,active:catalog.active||'wave-echo',rooms}

}

export function withRoomSave(catalog,saved){
  return {...catalog,rooms:catalog.rooms.map(entry=>entry.id===catalog.active?{...entry,saved}:entry)}
}

export function buildRoom(entry,{send,persist}={}){
  if(!entry)throw Error('找不到房间')
  return createRoom({send,persist,saved:entry.saved,scene:entry.id==='relics'?relics():entry.id==='wave-echo'?waveEcho():['gracklstugh','whorlstone'].includes(entry.id)?deepScene(entry.id,entry.title):entry.scene})
}

export function importScene(scene,filename,id){
  if(!scene||typeof scene!=='object')throw Error('请选择 Scene v1 JSON 文件')
  const title=scene.title||filename.replace(/\.json$/i,'')||'房间'
  const entry={id,title,scene:{...scene,title},saved:null}
  buildRoom(entry).close()
  return entry
}
