import { onCleanup, useEffect } from '@hamtry/library'
import { request } from '../state/api.js'
import { workspaceIcon } from './workspace-calendar.js'
import './notification-center.css'

const types={message:'Шинэ мессеж',inquiry:'Чатын хүсэлт',publication:'Зарын төлөв',reminder:'Уулзалтын сануулга',matching:'Танд тохирох шинэ зар'}
export const notificationPopoverMarkup=()=>`<div id="notification-popover" class="notification-popover" popover="auto" role="dialog" aria-label="Мэдэгдэл"><header><h2>Мэдэгдэл</h2><a href="#notifications" data-notification-all>Бүгдийг харах</a></header><p data-notification-status role="status">Одоогоор мэдэгдэл алга.</p><ul class="notification-items" data-notification-feed="popup"></ul><footer><a href="#notifications" data-notification-all>Мэдэгдэл ба тохиргоо →</a></footer></div>`
export const notificationCenterMarkup=()=>`<section class="notification-screen" aria-label="Мэдэгдэл" hidden><header class="notification-page-heading"><h1>Мэдэгдэл</h1><p>Уулзалт, чат болон танд тохирох шинэ зарын мэдээлэл.</p></header>
  <section class="notification-feed-section"><h2>Сүүлийн мэдэгдлүүд</h2><p data-notification-status role="status"></p><ul class="notification-items" data-notification-feed="screen"></ul><button class="notification-login" type="button" hidden>Нэвтрэх</button></section>
  <section class="notification-options"><h2>Мэдэгдлийн тохиргоо</h2><p>Ямар мэдээллийг, ямар сувгаар авахаа өөрөө сонгоорой.</p><div data-center-preferences></div><p data-center-status role="status" aria-live="polite"></p></section>
  <section class="notification-search-settings"><h2>Хайлтын тохиргоо</h2><p>Дүүрэг, төсөв болон хайж буй өрөөгөө тохируулаарай.</p></section>
  <p class="notification-delivery-note">Уулзалт, тохирох зарын сануулга одоогоор хуудас нээлттэй үед ажиллана. Эдгээрийн и-мэйл илгээлт серверт хараахан холбогдоогүй.</p></section>`

export function setupNotificationCenter(root,{listen,user,openChat,onLogin,disconnectPush,canPush,currentPush}) {
  const popup=root.querySelector('.notification-popover'),screen=root.querySelector('.notification-screen')
  const settings=screen.querySelector('[data-center-preferences]'), feedback=screen.querySelector('[data-center-status]')
  let account=null, controller, settingsController, capabilities={}, preferences=[], localSettings={}, localAlerts=[], seenListings=null, searchPreferences, notified=new Set(), refreshing=false, refreshAgain=false
  const isPopupOpen=()=>popup.matches(':popover-open')
  const storeKey=()=>`hamtry-notification-center:${account}`
  const saveLocal=()=>{try{localStorage.setItem(storeKey(),JSON.stringify({settings:localSettings,alerts:localAlerts.slice(0,50),seen:seenListings?[...seenListings].slice(-1000):null,notified:[...notified].slice(-1000)}))}catch{feedback.textContent='Хөтчийн хадгалалт боломжгүй байна.'}}
  const emailReady=()=>Boolean(user.get()?.email && !user.get().email.endsWith('@phone.hamtry.invalid') && user.get().emailVerified)
  const localPref=key=>({inApp:localSettings[key]?.inApp!==false,push:localSettings[key]?.push===true,email:false})
  const updateCount=count=>{
    for(const badge of root.querySelectorAll('[data-notification-count]')){badge.textContent=count>99?'99+':String(count);badge.hidden=!count}
    for(const bell of root.querySelectorAll('[data-notifications]'))bell.setAttribute('aria-label',count?`Мэдэгдэл · ${count} уншаагүй`:'Мэдэгдэл')
  }
  const notify=item=>{
    if(notified.has(item.id) || !localPref(item.kind).push || !window.Notification || Notification.permission!=='granted')return
    notified.add(item.id)
    try{const notification=new Notification(item.title,{body:item.body || '',tag:item.id});notification.onclick=()=>{window.focus();location.hash='notifications';notification.close()}}catch{ /* Хөтөч нээлттэй хуудасны мэдэгдлийг дэмжихгүй байж болно. */ }
  }
  const addLocal=item=>{
    if(localAlerts.some(alert=>alert.id===item.id))return
    if(localPref(item.kind).inApp)localAlerts.unshift({...item,readAt:null})
    localAlerts=localAlerts.slice(0,50)
    notify(item);saveLocal()
  }
  const renderFeed=(items,unread)=>{
    const combined=[...items,...localAlerts].sort((a,b)=>b.createdAt-a.createdAt)
    updateCount(unread+localAlerts.filter(item=>!item.readAt).length)
    for(const list of root.querySelectorAll('[data-notification-feed]')){
      const displayed=list.dataset.notificationFeed==='popup'?combined.slice(0,6):combined
      const parent=list.closest('.notification-screen,.notification-popover')
      parent.querySelector('[data-notification-status]').textContent=!account?'Нэвтэрч мэдэгдлээ хараарай.':displayed.length?'':'Шинэ мэдэгдэл алга. Уулзалт, чат болон тохирох зарын мэдээлэл энд харагдана.'
      list.replaceChildren(...displayed.map(item=>{
        const row=document.createElement('li'), button=document.createElement('button');button.type='button';button.className='notification-row';button.classList.toggle('notification-unread',!item.readAt)
        const symbol=document.createElement('span');symbol.className='notification-row-icon';symbol.innerHTML=workspaceIcon(item.kind==='reminder'?'calendar':item.kind==='matching'?'image':'bell')
        const copy=document.createElement('span');copy.className='notification-row-copy'
        const title=document.createElement('strong');title.textContent=item.local?item.title:types[item.kind] || 'Мэдэгдэл'
        const body=document.createElement('span');body.textContent=item.local?item.body || '':item.title || ''
        const date=document.createElement('small');const stamp=new Date(item.createdAt);date.textContent=`${stamp.getMonth()+1}-р сарын ${stamp.getDate()}`
        copy.append(title,body,date);button.append(symbol,copy)
        button.addEventListener('click',async()=>{
          const owner=account
          try{
            if(item.local){item.readAt=Date.now();saveLocal()}
            else await request(`/api/v1/me/notifications/${encodeURIComponent(item.id)}/read`,{method:'PUT'})
            if(owner!==account)return
            if(isPopupOpen())popup.hidePopover()
            if(item.chatId)openChat(item.chatId)
            else if(item.listingId)location.hash=`listing/${encodeURIComponent(item.listingId)}`
            void refresh()
          }catch(error){feedback.textContent=error.message}
        })
        row.append(button);return row
      }))
    }
  }
  const refresh=async()=>{
    if(!account || document.hidden)return
    if(refreshing){refreshAgain=true;return}
    refreshing=true;controller?.abort();controller=new AbortController();const {signal}=controller
    try{
      const [{data},meetings]=await Promise.all([request('/api/v1/me/notifications',{signal}),request('/api/v1/chats/meetings',{signal}).catch(()=>({data:[]}))])
      if(signal.aborted)return
      for(const meeting of meetings.data){
        const until=meeting.starts_at-Date.now()
        if(until>0 && until<=3600000)addLocal({local:true,id:`reminder:${meeting.id}`,kind:'reminder',createdAt:meeting.starts_at-3600000,chatId:meeting.chat_id,title:until>55*60000?'Уулзалт 1 цагийн дараа':`Уулзалт ${Math.ceil(until/60000)} минутын дараа`,body:meeting.listing_title})
      }
      if(searchPreferences?.notifications){
        const {data:listings}=await request(`/api/v1/listings?kind=${encodeURIComponent(searchPreferences.lookingFor)}&limit=100`,{signal})
        if(signal.aborted)return
        if(seenListings)for(const listing of listings){
          if(seenListings.has(listing.id))continue
          const matches=(!searchPreferences.districts.length || searchPreferences.districts.includes(listing.district)) && listing.price>=searchPreferences.minPrice && listing.price<=searchPreferences.maxPrice
          if(matches)addLocal({local:true,id:`matching:${listing.id}`,kind:'matching',createdAt:Date.now(),listingId:listing.id,title:'Танд тохирох шинэ зар',body:listing.title})
        }
        seenListings=new Set([...(seenListings || []),...listings.map(item=>item.id)]);saveLocal()
      }
      renderFeed(data.items,data.unread)
    }catch(error){if(!signal.aborted)for(const status of root.querySelectorAll('[data-notification-status]'))status.textContent=error.message}
    finally{refreshing=false;if(refreshAgain){refreshAgain=false;void refresh()}}
  }
  const ensurePush=async owner=>{
    if(!canPush() || !capabilities.pushKey)throw Error('Хөтчийн push үйлчилгээ хараахан тохируулагдаагүй байна.')
    if(await Notification.requestPermission()!=='granted')throw Error('Хөтчийн мэдэгдлийн зөвшөөрөл хэрэгтэй.')
    if(owner!==account)throw Error('Бүртгэл өөрчлөгдсөн байна.')
    const registration=await navigator.serviceWorker.getRegistration()
    if(!registration?.active)throw Error('Үйлчилгээний worker идэвхгүй байна. Хуудсаа дахин ачаална уу.')
    let sub=await currentPush()
    if(!sub){sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:capabilities.pushKey});try{await request('/api/v1/me/push-device',{method:'PUT',body:{endpoint:sub.endpoint,keys:sub.toJSON().keys}})}catch(error){await sub.unsubscribe();throw error}}
  }
  const renderSettings=()=>{
    const definitions=[
      ['reminder','Уулзалтын сануулга','Баталгаажсан уулзалтаас 1 цагийн өмнө сануулах.'],
      ['matching','Танд тохирох шинэ зар','Хайлтын тохиргоонд тохирсон зар шинээр нийтлэгдэхэд.'],
      ['message','Шинэ мессеж','Чатаар ирсэн шинэ мессежийн мэдээлэл.'],
      ['inquiry','Холбогдох хүсэлт','Шинээр ирсэн холбогдох хүсэлтийн мэдээлэл.'],
      ['publication','Зарын мэдээлэл','Өөрийн зар нийтлэгдсэн болон төлөвийн мэдээлэл.'],
    ]
    settings.replaceChildren(...definitions.map(([kind,title,description])=>{
      const live=['message','inquiry','publication'].includes(kind), value=live?preferences.find(item=>item.kind===kind) || localPref(kind):localPref(kind)
      const row=document.createElement('section');row.className='notification-setting-row'
      const heading=document.createElement('h3');heading.textContent=title
      const detail=document.createElement('p');detail.textContent=description
      const summary=document.createElement('p');summary.className='notification-setting-summary';summary.textContent=[value.inApp && 'Апп дотор',value.push && 'Веб мэдэгдэл',value.email && 'И-мэйл'].filter(Boolean).join(' · ') || 'Унтраалттай'
      const edit=document.createElement('button');edit.type='button';edit.className='notification-edit';edit.textContent='Засах';edit.setAttribute('aria-expanded','false');edit.disabled=!account
      const form=document.createElement('form');form.className='notification-channel-form';form.hidden=true
      for(const [key,label] of [['inApp','Апп дотор'],['push','Веб мэдэгдэл'],['email','И-мэйл']]){
        const field=document.createElement('label'), input=document.createElement('input');input.type='checkbox';input.name=key;input.defaultChecked=Boolean(value[key]);input.checked=Boolean(value[key]);input.setAttribute('role','switch')
        input.disabled=key==='email' && (!live || !emailReady() || !capabilities.emailAvailable) || key==='push' && (live?(!canPush() || !capabilities.pushKey):!window.Notification)
        field.append(input,label);form.append(field)
      }
      const note=document.createElement('p');note.className='notification-channel-note';note.textContent=!live?'Веб сануулга хуудас нээлттэй үед ажиллана. И-мэйл илгээлт хараахан холбогдоогүй.':!capabilities.emailAvailable?'И-мэйл илгээх үйлчилгээ хараахан тохируулагдаагүй байна.':''
      const email=document.createElement('a');email.href='#security';email.textContent=emailReady()?`И-мэйл: ${user.get().email}`:'И-мэйл нэмэх, баталгаажуулах';email.className='notification-email-link'
      const actions=document.createElement('div'), save=document.createElement('button'), cancel=document.createElement('button');actions.className='notification-channel-actions';save.type='submit';save.textContent='Хадгалах';cancel.type='button';cancel.textContent='Болих';actions.append(cancel,save);form.append(note,email,actions)
      edit.addEventListener('click',()=>{form.hidden=!form.hidden;edit.setAttribute('aria-expanded',String(!form.hidden))})
      cancel.addEventListener('click',()=>{form.reset();form.hidden=true;edit.setAttribute('aria-expanded','false')})
      form.addEventListener('submit',async event=>{
        event.preventDefault();const owner=account;save.disabled=cancel.disabled=true;feedback.textContent=''
        const next={inApp:form.elements.inApp.checked,push:form.elements.push.checked,email:form.elements.email.checked}
        try{
          if(next.push && !value.push){if(live)await ensurePush(owner);else if(await Notification.requestPermission()!=='granted')throw Error('Хөтчийн мэдэгдлийн зөвшөөрөл хэрэгтэй.')}
          if(owner!==account)return
          if(live){await request(`/api/v1/me/notification-preferences/${kind}`,{method:'PUT',body:next});const index=preferences.findIndex(item=>item.kind===kind);if(index<0)preferences.push({kind,...next});else preferences[index]={kind,...next}}
          else{localSettings[kind]=next;saveLocal()}
          if(owner!==account)return
          feedback.textContent='Тохиргоо хадгалагдлаа.';renderSettings();void refresh()
        }catch(error){if(owner===account)feedback.textContent=error.message}
        finally{save.disabled=cancel.disabled=false}
      })
      row.append(heading,detail,summary,edit,form);return row
    }))
  }
  const loadSettings=async()=>{
    settingsController?.abort();if(!account){renderSettings();return}
    settingsController=new AbortController();const {signal}=settingsController
    try{const [{data},search]=await Promise.all([request('/api/v1/me/notification-preferences',{signal}),request('/api/v1/me/search-preferences',{signal})]);if(signal.aborted)return;capabilities=data;preferences=data.categories;searchPreferences=search.data;renderSettings();void refresh()}
    catch(error){if(!signal.aborted)feedback.textContent=error.message}
  }
  listen(screen.querySelector('.notification-login'),'click',onLogin)
  for(const button of root.querySelectorAll('[data-notifications]'))listen(button,'click',()=>{
    if(!account){onLogin();return}
    button.closest('[popover]')?.hidePopover()
    if(isPopupOpen())popup.hidePopover();else popup.showPopover()
    void refresh()
  })
  for(const link of popup.querySelectorAll('[data-notification-all]'))listen(link,'click',()=>{if(isPopupOpen())popup.hidePopover()})
  listen(root,'hamtry-notifications-changed',()=>void refresh())
  listen(root,'hamtry-meetings-changed',()=>void refresh())
  listen(root,'hamtry-search-preferences-changed',()=>{seenListings=null;saveLocal();void loadSettings()})
  listen(document,'visibilitychange',()=>void refresh())
  useEffect(()=>{
    const next=user.get()?.id
    if(account===next)return
    account=next;controller?.abort();settingsController?.abort();capabilities={};preferences=[];searchPreferences=null;localSettings={};localAlerts=[];seenListings=null;notified=new Set()
    if(isPopupOpen())popup.hidePopover()
    try{const saved=JSON.parse(localStorage.getItem(storeKey())||'{}');localSettings=saved.settings || {};localAlerts=Array.isArray(saved.alerts)?saved.alerts.filter(item=>item.local && Number.isFinite(item.createdAt) && ['reminder','matching'].includes(item.kind)).slice(0,50):[];seenListings=Array.isArray(saved.seen)?new Set(saved.seen):null;notified=new Set(Array.isArray(saved.notified)?saved.notified:[])}catch{ /* Бүртгэл тус бүрийн хөтчийн тохиргоог шинээр эхлүүлнэ. */ }
    screen.querySelector('.notification-login').hidden=Boolean(account);feedback.textContent='';renderFeed([],0);renderSettings();if(account)void loadSettings()
  })
  useEffect(()=>{const route=root.state.route.get();if(route.page==='notifications'){if(isPopupOpen())popup.hidePopover();void loadSettings();void refresh()}})
  const timer=setInterval(refresh,60000)
  onCleanup(()=>{clearInterval(timer);controller?.abort();settingsController?.abort();if(isPopupOpen())popup.hidePopover()})
  return disconnectPush
}
