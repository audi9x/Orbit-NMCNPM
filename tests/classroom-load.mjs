import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import { io } from 'socket.io-client'
import { rosterClient } from './roster-client.mjs'

// Run only against verify.mjs's disposable server and its own generated teacher.
export async function classroomLoad(env) {
  const {login,open,proof,teacherCall,publicCall,json} = rosterClient(env)
  const owner = await login()
  const {sid,code,view} = await open(owner,null)
  const path = '/sessions/'+sid
  const teacher = (p,b) => teacherCall(p,b,owner).then(json)
  const snapshot = cookie => publicCall(path+'/views/guest',undefined,cookie).then(json)
  const times = {join:[],snapshot:[],guestDOM:[],projectorDOM:[],submit:[]}
  async function timed(series, fn) {
    const at = performance.now()
    const result = await fn()
    series.push(performance.now()-at)
    return result
  }
  const joinStart = performance.now()
  const cookies = await Promise.all(Array.from({length:50},()=>timed(times.join,async()=>proof(await publicCall('/join',{code})))))
  const joinMs = Math.round(performance.now()-joinStart)
  const sockets = [], errors = []
  const browser = await chromium.launch({channel:'chrome', ...(env.CHROME_PATH?{executablePath:env.CHROME_PATH}:{}),headless:true})
  try {
    await Promise.all(cookies.slice(1).map(async cookie=>{
      const sock = io(env.CLASS_ORIGIN,{transports:['websocket'],extraHeaders:{Origin:env.CLASS_ORIGIN,Cookie:cookie},reconnection:false})
      sockets.push(sock)
      sock.on('connect_error',e=>errors.push(e.name))
      sock.on('view.changed',()=>{void snapshot(cookie).catch(e=>errors.push(e.name))})
      assert.ok((await sock.timeout(10000).emitWithAck('subscribe',{sid,role:'guest'})).ok)
    }))
    async function pageAt(origin,cookie,url,viewport) {
      const page = await browser.newPage({viewport})
      if (cookie) {
        const at = cookie.indexOf('=')
        await page.context().addCookies([{name:cookie.slice(0,at),value:cookie.slice(at+1),url:origin}])
      }
      page.on('pageerror',e=>errors.push(e.name))
      await page.goto(url)
      return page
    }
    const {url} = await teacher(path+'/projector-tickets',{})
    const [p,g,s] = await Promise.all([
      pageAt(env.TEACHER_ORIGIN,owner,env.TEACHER_ORIGIN+'/?s='+sid,{width:1366,height:768}),
      pageAt(env.CLASS_ORIGIN,cookies[0],env.CLASS_ORIGIN+'/guest/?s='+sid,{width:390,height:844}),
      pageAt(env.CLASS_ORIGIN,null,url,{width:1280,height:720})
    ])
    await Promise.all([p.locator('.uf-host-name').waitFor(),g.locator('.lesson-surface .slide').waitFor(),s.locator('.project-paper .slide').waitFor()])
    const initial = await Promise.all(cookies.map(snapshot))
    assert.ok(initial.every(v=>v.currentSlideId===view.currentSlideId))
    for (let batch=0;batch<2;batch++) await Promise.all(cookies.map(c=>timed(times.snapshot,()=>snapshot(c))))
    let version = view.controlVersion
    const observeDOM = (page,selector,title) => page.waitForFunction(({selector,title})=>
      document.querySelector(selector)?.textContent===title,{selector,title},{polling:'raf',timeout:10000})
    for (let i=0;i<100;i++) {
      const target=view.outline[(i+1)%2]
      const start=performance.now()
      const ack=teacher(path+'/commands',{kind:'slide.select',data:{slideId:target.slideId},expectedControlVersion:version,requestId:randomUUID()})
      const observe = async (page,selector,series) => {
        const result = await observeDOM(page,selector,target.title)
        series.push(performance.now()-start)
        await result.dispose()
      }
      const [result] = await Promise.all([ack,observe(g,'.lesson-surface .slide h2',times.guestDOM),observe(s,'.project-paper .slide h2',times.projectorDOM)])
      version=result.controlVersion
    }
    const q={id:randomUUID(),stem:'Chọn số hai.',options:['Một','Hai','Ba','Bốn'],correct:1,explanation:'Hai đứng sau một.',points:1,sources:[view.outline[0].slideId]}
    const definition={id:randomUUID(),requestId:randomUUID(),expectedVersion:0,title:'Đo tải lớp học',approve:true,questions:[q],seconds:0}
    const quiz='/quiz/sessions/'+sid
    const report=()=>teacher(quiz+'/report')
    const before=await report()
    await teacher('/quiz/library/'+before.session.rid,definition)
    const command=(body)=>teacher(quiz+'/commands?role=presenter',{...body,requestId:randomUUID()})
    const {id:run}=await command({kind:'open',qid:definition.id,version:1,controlVersion:before.controlVersion})
    const guestCmd=(c,b)=>publicCall(quiz+'/commands?role=guest',b,c).then(json)
    await Promise.all(cookies.map(c=>guestCmd(c,{kind:'begin',run,requestId:randomUUID()})))
    const submitStart=performance.now()
    const receipts=await Promise.all(cookies.map(c=>timed(times.submit,async()=>{
      const body={kind:'submit',run,requestId:randomUUID(),answers:[{question:q.id,choice:1}]}
      const [one,replay]=await Promise.all([guestCmd(c,body),guestCmd(c,body)])
      assert.deepEqual(replay,one)
      return one.id
    })))
    const submitMs=Math.round(performance.now()-submitStart)
    await command({kind:'close',run,controlVersion:(await report()).controlVersion})
    assert.equal(new Set(receipts).size,50)
    assert.equal((await report()).rounds[0].stats.submitted,50)
    const races=[]
    for(let batch=0;batch<2;batch++){
      const next={...definition,id:randomUUID(),requestId:randomUUID()}
      await teacher('/quiz/library/'+before.session.rid,next)
      const {id}=await command({kind:'open',qid:next.id,version:1,controlVersion:(await report()).controlVersion})
      const closeVersion=(await report()).controlVersion
      const submitting=cookies.map(async(cookie,i)=>{
        // Stagger the two ends of the same classroom across the close transaction.
        if(i>=25)await new Promise(done=>setTimeout(done,75))
        const body={kind:'submit',run:id,requestId:randomUUID(),answers:[{question:q.id,choice:1}]}
        const send=()=>publicCall(quiz+'/commands?role=guest',body,cookie)
        const [first,retry]=await Promise.all([send(),send()])
        assert.ok([200,409].includes(first.status))
        assert.equal(first.status,retry.status)
        if(first.status===409)return null
        const receipt=await json(first)
        assert.deepEqual(await json(retry),receipt)
        return receipt.id
      })
      await command({kind:'close',run:id,controlVersion:closeVersion})
      const accepted=(await Promise.all(submitting)).filter(Boolean)
      assert.equal(new Set(accepted).size,accepted.length)
      const final=(await report()).rounds.find(r=>r.id===id)
      assert.equal(final.stats.submitted,accepted.length)
      assert.equal(final.counts[0].reduce((n,k)=>n+k,0),accepted.length)
      races.push({accepted:accepted.length,closed:50-accepted.length})
    }
    for(const socket of sockets.slice(0,20)){
      socket.disconnect().connect()
      const reply=await socket.timeout(5000).emitWithAck('subscribe',{sid,role:'guest'})
      assert.ok(reply.ok && reply.snapshot.currentSlideId===view.currentSlideId)
    }
    assert.deepEqual(errors,[])
    const p95=Object.fromEntries(Object.entries(times).map(([k,v])=>[k,Math.round(v.sort((a,b)=>a-b)[Math.ceil(v.length*.95)-1])]))
    console.log('CLASSROOM_LOAD '+JSON.stringify({guests:50,transitions:100,reads:100,submissions:50,replays:50,races,reconnects:20,joinMs,submitMs,p95,chrome:browser.version(),errors:errors.length}))
    assert.ok(joinMs<=10000&&submitMs<=10000 && p95.snapshot<=500 && p95.guestDOM<=750 && p95.projectorDOM<=750,'SRS classroom timing targets')
  } finally {
    for(const s of sockets)s.close()
    await browser.close()
  }
}
