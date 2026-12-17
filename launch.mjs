import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {localRelay} from './server/relay.mjs'
const root=fileURLToPath(new URL('./dist/',import.meta.url))
const types={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.glb':'model/gltf-binary'}
const {server}=localRelay()
const website=createServer(async(req,res)=>{
 try{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
  const file=resolve(root,name==='/'?'index.html':'.'+name)
  if(!file.startsWith(root)||!['GET','HEAD'].includes(req.method))throw Error()
  const content=await readFile(file)
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':content.byteLength,'X-Content-Type-Options':'nosniff'})
  res.end(req.method==='HEAD'?undefined:content)
 }catch{res.writeHead(404);res.end()}
})
website.listen(5173,process.env.GAME_HOST||'127.0.0.1',()=>console.log('http://127.0.0.1:5173/ • WebSocket 9011'))
