import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { authUrl, safeDestination } from '../src/services/navigation'

const base = process.env.SKILLBOOK_TEST_API!
async function register(request: APIRequestContext, role: string) {
  const response = await request.post(`${base}/auth/register`, { data: {
    email: `${crypto.randomUUID()}@example.org`, name: `Journey ${role}`, password: 'Example123!', role,
  } })
  expect(response.status()).toBe(201)
  return (await response.json()).data
}
async function login(page: Page, email: string) {
  await expect(page.getByRole('heading', { name: 'Welcome Back', exact: true })).toBeVisible()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
}
async function approve(request:APIRequestContext,student:any,tutor:any) {
  const response=await request.post(`${base}/requests`,{headers:{Authorization:`Bearer ${student.token}`},data:{tutorId:tutor.user.id,subject:'English',reason:'Practise conversation'}})
  expect(response.ok()).toBeTruthy()
  const id=(await response.json()).data.id
  expect((await request.post(`${base}/requests/${id}/actions`,{headers:{Authorization:`Bearer ${tutor.token}`},data:{action:'accept'}})).ok()).toBeTruthy()
}
test('return destinations reject external URLs and auth loops', () => {
  for (const path of ['https://evil.example','//evil.example','/\\evil.example','/login?returnTo=/inbox','/\nevil']) expect(safeDestination(path)).toBe('/')
  expect(safeDestination('/inbox?to=123')).toBe('/inbox?to=123')
  expect(authUrl('/tutors/123?slot=456')).toContain('returnTo=')
})

test('guest contact resumes after login and the composer fits desktop and mobile', async ({ browser, request }) => {
  const tutor = await register(request,'TUTOR'), student = await register(request,'STUDENT')
  await request.put(`${base}/tutors/profile`, { headers:{Authorization:`Bearer ${tutor.token}`},data:{bio:'Science tutoring',hourlyRate:40} })
  const page = await browser.newPage()
  await page.goto(`/tutors/${tutor.user.id}`)
  await expect(page.getByRole('heading',{name:'Journey TUTOR',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Request a Conversation',exact:true}).click()
  await page.getByLabel('Subject or skill').fill('English')
  await page.getByLabel('What brings you here?').fill('Build confidence speaking English')
  await page.getByRole('button',{name:'Submit request'}).click()
  await expect(page).toHaveURL(/login\?returnTo=/)
  await login(page,student.user.email)
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByLabel('What brings you here?')).toHaveValue('Build confidence speaking English')
  await page.getByRole('button',{name:'Submit request'}).click()
  await expect(page.getByRole('heading',{name:'Waiting for teacher approval'})).toBeVisible()
  await expect(page.getByLabel('Your message')).toHaveCount(0)
  const teacher=await browser.newPage()
  await teacher.goto(authUrl('/inbox?tab=requests'));await login(teacher,tutor.user.email)
  await teacher.getByRole('button',{name:/Journey STUDENT/}).click()
  await teacher.screenshot({path:'../docs/screenshots/teacher-requests-desktop.png'})
  await page.setViewportSize({width:390,height:844})
  await expect(page.getByRole('searchbox',{name:'Search conversations'})).toBeHidden()
  await expect(page.getByRole('heading',{name:'Waiting for teacher approval'})).toBeVisible()
  await page.screenshot({path:'../docs/screenshots/student-pending-mobile.png'})
  await teacher.getByRole('button',{name:'Accept request',exact:true}).click()
  await expect(teacher.getByLabel('Your message')).toBeVisible()
  await expect(page.getByLabel('Your message')).toBeVisible()
  await expect(page.getByRole('button',{name:'Video call',exact:true})).toHaveCount(0)
  await page.getByLabel('Your message').fill('Guest intent preserved')
  await page.getByLabel('Your message').press('Enter')
  await expect(page.locator('.chat-bubble').getByText('Guest intent preserved')).toBeVisible()
  await teacher.getByLabel('Your message').fill('Welcome! Let’s start with your learning goals.')
  await teacher.getByLabel('Your message').press('Enter')
  await expect(page.getByText('Welcome! Let’s start with your learning goals.')).toBeVisible()
  await teacher.screenshot({path:'../docs/screenshots/conversation-desktop.png'})
  await page.reload()
  await expect(page.locator('.chat-bubble').getByText('Guest intent preserved')).toBeVisible()
  for (const viewport of [{width:1280,height:800},{width:390,height:640}]) {
    await page.setViewportSize(viewport)
    const composer=await page.getByRole('button',{name:'Send message'}).boundingBox()
    expect(composer!.y + composer!.height).toBeLessThanOrEqual(viewport.height)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    expect(await page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(viewport.height)
    await page.screenshot({path:`../docs/screenshots/conversation-${viewport.width<700?'mobile':'student-desktop'}.png`})
  }
  await page.getByRole('button',{name:'← Requests',exact:true}).click()
  await expect(page.getByRole('searchbox',{name:'Search conversations'})).toBeVisible()
  await page.close()
  await teacher.close()
})

test('a guest-selected lesson slot survives the registration link and password login',async({browser,request})=>{
  const tutor=await register(request,'TUTOR'),student=await register(request,'STUDENT')
  const headers={Authorization:`Bearer ${tutor.token}`}
  await request.put(`${base}/tutors/profile`,{headers,data:{hourlyRate:30}})
  const start=new Date(Date.now()+172800000)
  await request.post(`${base}/tutors/availability/slots`,{headers,data:{startAt:start.toISOString(),endAt:new Date(start.getTime()+3600000).toISOString()}})
  const page=await browser.newPage()
  await page.goto(`/tutors/${tutor.user.id}`)
  await page.getByRole('button',{name:'Sign in to book'}).click()
  await page.getByRole('link',{name:'Sign up',exact:true}).click()
  await expect(page).toHaveURL(/register\?returnTo=/)
  await page.getByRole('link',{name:'Sign in',exact:true}).click()
  await login(page,student.user.email)
  await expect(page.getByRole('region',{name:'Review booking'})).toBeVisible()
  await page.close()
})

for (const video of [false,true]) test(`${video?'video':'audio'} call connects two authenticated browser sessions`, async ({ browser,request }) => {
  test.setTimeout(90000)
  const tutor=await register(request,'TUTOR'),student=await register(request,'STUDENT')
  await approve(request,student,tutor)
  await request.post(`${base}/inbox/${tutor.user.id}`,{headers:{Authorization:`Bearer ${student.token}`},data:{body:'Hello before calling'}})
  const a=await browser.newContext({permissions:['camera','microphone']}),b=await browser.newContext({permissions:['camera','microphone']})
  const caller=await a.newPage(),recipient=await b.newPage()
  for(const [page,account,peer] of [[caller,tutor,student],[recipient,student,tutor]] as const) {
    await page.goto(authUrl(`/inbox?to=${peer.user.id}`))
    await login(page,account.user.email)
    await expect(page.getByLabel('Your message')).toBeVisible()
  }
  await expect(caller.locator('.chat-heading')).toContainText('Online',{timeout:20000})
  await caller.getByRole('button',{name:video?'Video call':'Audio call',exact:true}).click()
  await expect(recipient.getByRole('button',{name:`Accept ${video?'video':'audio'} call`})).toBeVisible()
  await recipient.getByRole('button',{name:`Accept ${video?'video':'audio'} call`}).click()
  for(const page of [caller,recipient]) await expect(page.getByRole('dialog')).toContainText('CONNECTED',{timeout:30000})
  if(video) {
    await caller.screenshot({path:'../docs/screenshots/video-call-desktop.png'})
    await expect.poll(()=>recipient.getByLabel('Remote participant').evaluate((el:HTMLVideoElement)=>el.videoWidth)).toBeGreaterThan(0)
    await caller.getByRole('button',{name:'Disable camera'}).click()
    await expect(caller.getByRole('button',{name:'Enable camera'})).toBeVisible()
    await caller.getByRole('button',{name:'Enable camera'}).click()
    const microphone=caller.getByRole('combobox',{name:'Microphone',exact:true})
    const microphoneId=await microphone.locator('option').nth(1).getAttribute('value')
    await microphone.selectOption(microphoneId!)
    const camera=caller.getByRole('combobox',{name:'Camera',exact:true})
    const cameraId=await camera.locator('option').nth(1).getAttribute('value')
    await camera.selectOption(cameraId!)
    // A synthetic display stream exercises track replacement and cleanup without
    // relying on an OS screen-picker in headless CI.
    await caller.evaluate(()=>{
      navigator.mediaDevices.getDisplayMedia=async()=>{
        const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360
        canvas.getContext('2d')!.fillRect(0,0,640,360)
        return canvas.captureStream(10)
      }
    })
    await caller.getByRole('button',{name:'Share screen',exact:true}).click()
    await expect(caller.getByRole('button',{name:'Stop sharing',exact:true})).toBeVisible()
    await caller.getByRole('button',{name:'Stop sharing',exact:true}).click()
    await expect(caller.getByRole('button',{name:'Share screen',exact:true})).toBeVisible()
  }
  await caller.getByRole('button',{name:'Mute',exact:true}).click()
  await expect(caller.getByRole('button',{name:'Unmute',exact:true})).toBeVisible()
  await caller.getByRole('button',{name:'End call'}).click()
  await expect(recipient.getByRole('dialog')).toContainText('ENDED')
  await expect.poll(()=>caller.getByLabel('Your camera preview').evaluate((el:HTMLVideoElement)=>
    (el.srcObject as MediaStream | null)?.getTracks().filter(t=>t.readyState==='live').length ?? 0)).toBe(0)
  await Promise.all([a.close(),b.close()])
})

test('caller cancellation while recipient grants permission stops all late media tracks',async({browser,request})=>{
  const tutor=await register(request,'TUTOR'),student=await register(request,'STUDENT')
  await approve(request,student,tutor)
  await request.post(`${base}/inbox/${tutor.user.id}`,{headers:{Authorization:`Bearer ${student.token}`},data:{body:'Hello'}})
  const caller=await browser.newPage(),recipient=await browser.newPage()
  for(const [page,account,peer] of [[caller,tutor,student],[recipient,student,tutor]] as const){
    await page.goto(authUrl(`/inbox?to=${peer.user.id}`));await login(page,account.user.email)
    await expect(page.getByLabel('Your message')).toBeVisible()
  }
  await expect(caller.locator('.chat-heading')).toContainText('Online',{timeout:20000})
  await recipient.evaluate(()=>{
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia=constraints=>new Promise(resolve=>{
      (window as any).grantMedia=async()=>{
        const stream=await original(constraints)
        ;(window as any).lateMedia=stream
        resolve(stream)
      }
    })
  })
  await caller.getByRole('button',{name:'Video call',exact:true}).click()
  await recipient.getByRole('button',{name:'Accept video call'}).click()
  await caller.getByRole('button',{name:'End call'}).click()
  await expect(recipient.getByRole('dialog')).toContainText('ENDED')
  await recipient.evaluate(()=> (window as any).grantMedia())
  await expect.poll(()=>recipient.evaluate(()=>((window as any).lateMedia as MediaStream).getTracks().filter(t=>t.readyState==='live').length)).toBe(0)
  await Promise.all([caller.close(),recipient.close()])
})

test('incoming call rejection and denied microphone permissions are visible',async({browser,request})=>{
  const tutor=await register(request,'TUTOR'),student=await register(request,'STUDENT')
  await approve(request,student,tutor)
  await request.post(`${base}/inbox/${tutor.user.id}`,{headers:{Authorization:`Bearer ${student.token}`},data:{body:'Hello'}})
  const caller=await browser.newPage(),recipient=await browser.newPage()
  for(const [page,account,peer] of [[caller,tutor,student],[recipient,student,tutor]] as const) {
    await page.goto(authUrl(`/inbox?to=${peer.user.id}`));await login(page,account.user.email)
    await expect(page.getByLabel('Your message')).toBeVisible()
  }
  await expect(caller.locator('.chat-heading')).toContainText('Online',{timeout:20000})
  await caller.getByRole('button',{name:'Audio call',exact:true}).click()
  await recipient.getByRole('button',{name:'Reject',exact:true}).click()
  await expect(caller.getByRole('dialog')).toContainText('REJECTED')
  await caller.getByRole('button',{name:'Close',exact:true}).click()
  await caller.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Permission denied','NotAllowedError')}})
  await caller.getByRole('button',{name:'Audio call',exact:true}).click()
  await expect(caller.getByRole('alert')).toContainText('Permission denied')
  await Promise.all([caller.close(),recipient.close()])
})
