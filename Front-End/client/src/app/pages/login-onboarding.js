import { setupSecurityScreen } from './security-screen.js'
import { setupProfileScreen } from './profile-screen.js'
import { listen, onCleanup, useEffect } from '@hamtry/library'
import { request } from '../state/api.js'
import { districtIllustration } from '../components/search-controls.js'
import { districts } from '../data/search-options.js'
import './login-onboarding.css'

export function setupLoginOnboarding(root, state, loadAccount) {
  const dialog = root.querySelector('.profile-dialog')
  const email = root.querySelector('.account-form')
  const current = root.querySelector('.account-current')
  setupProfileScreen(root, state)
  setupSecurityScreen(root, state)
  const section = root.querySelector('.account-section')
  const entry = document.createElement('div')
  entry.className = 'login-entry'
  const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
  const phoneIcon = icon('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>')
  const emailIcon = icon('<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>')
  const eyeIcon = show => icon(show ? '<path d="m3 3 18 18M10 10a3 3 0 0 0 4 4M6 6c-2 2-4 6-4 6s4 7 10 7c2 0 4-1 5-2M10 5h2c6 0 10 7 10 7l-2 3"/>' : '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>')
  entry.innerHTML = `<div class="login-tabs" role="tablist" aria-label="Нэвтрэх арга">
    <button id="phone-tab" role="tab" aria-selected="true" aria-controls="phone-panel" tabindex="0">${phoneIcon}Утасны дугаар</button>
    <button id="email-tab" role="tab" aria-selected="false" aria-controls="email-panel" tabindex="-1">${emailIcon}Email</button>
    </div><form id="phone-panel" role="tabpanel" aria-labelledby="phone-tab" class="phone-login">
    <div class="phone-step"><label class="floating-field"><input name="phone" inputmode="tel" autocomplete="tel-national" maxlength="80" placeholder=" " required><span>Утасны дугаар</span></label></div>
    <div class="otp-step" hidden><div class="otp-boxes" role="group" aria-label="Баталгаажуулах код">
    ${Array.from({length:6},(_,i)=>`<input inputmode="numeric" maxlength="1" aria-label="Кодын ${i+1}-р орон" autocomplete="${i===0?'one-time-code':'off'}">`).join('')}</div>
    <button type="button" class="phone-back">Дугаар өөрчлөх</button></div>
    <p class="phone-feedback" role="status"></p><button type="submit">Үргэлжлүүлэх</button>
    <small class="local-phone-note">${import.meta.env.DEV ? 'Туршилтын бүртгэл · Өрөө 12345678 · Хамтрагч 87654321' : ''}</small></form>`
  section.prepend(entry)
  email.id = 'email-panel'; email.setAttribute('role','tabpanel'); email.setAttribute('aria-labelledby','email-tab')
  const tabs = [...entry.querySelectorAll('[role=tab]')]
  const phone = entry.querySelector('form')
  let selected = 0
  const select = index => {
    selected = index
    tabs.forEach((tab,i) => { tab.setAttribute('aria-selected',String(i===index)); tab.tabIndex=i===index?0:-1 })
    phone.hidden = index !== 0; email.hidden = index !== 1 || Boolean(state.user.get())
    const panel=index===0?phone:email
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      panel.animate([{opacity:.5,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:160})
  }
  select(0)
  tabs.forEach((tab,i) => listen(tab,'click',()=>select(i)))
  listen(entry.querySelector('[role=tablist]'),'keydown',event=>{
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return
    event.preventDefault()
    select(event.key==='Home'?0:event.key==='End'?1:1-selected); tabs[selected].focus()
  })
  for (const name of ['email','password']) {
    const input = email.querySelector(`[name="${name}"]`), label = input.closest('label')
    const text = [...label.childNodes].find(node=>node.nodeType===3)
    const span = document.createElement('span'); span.textContent=text?.textContent.trim() || name
    text?.remove(); input.placeholder=' '; label.classList.add('floating-field'); label.append(span)
    if(name==='password'){
      const toggle=document.createElement('button'); toggle.type='button'; toggle.className='password-toggle'
      toggle.innerHTML=eyeIcon(false); toggle.setAttribute('aria-label','Нууц үг харуулах')
      label.append(toggle)
      listen(toggle,'click',()=>{const show=input.type==='password';input.type=show?'text':'password';toggle.innerHTML=eyeIcon(show);toggle.setAttribute('aria-label',show?'Нууц үг нуух':'Нууц үг харуулах');toggle.setAttribute('aria-pressed',String(show))})
    }
  }
  email.querySelector('.account-mode').hidden=true
  const dev = import.meta.env.DEV && ['localhost','127.0.0.1'].includes(location.hostname)
  const numberStep=phone.querySelector('.phone-step'), otpStep=phone.querySelector('.otp-step')
  const digits=[...phone.querySelectorAll('.otp-boxes input')]
  const feedback=phone.querySelector('[role=status]'), submit=phone.querySelector('[type=submit]')
  let otp=false
  submit.disabled=!dev
  listen(phone.querySelector('.phone-back'),'click',()=>{
    otp=false;numberStep.hidden=false;otpStep.hidden=true;feedback.textContent=''
    digits.forEach(input=>input.value='');phone.elements.phone.focus()
  })
  digits.forEach((input,index)=>{
    listen(input,'input',()=>{
      input.value=input.value.replace(/\D/g,'').slice(-1)
      if(input.value && index<5)digits[index+1].focus()
    })
    listen(input,'keydown',event=>{
      if(event.key==='Backspace' && !input.value && index>0)digits[index-1].focus()
      if(event.key==='ArrowLeft' && index>0){event.preventDefault();digits[index-1].focus()}
      if(event.key==='ArrowRight' && index<5){event.preventDefault();digits[index+1].focus()}
    })
    listen(input,'paste',event=>{
      const value=event.clipboardData.getData('text').replace(/\D/g,'').slice(0,6)
      if(!value)return
      event.preventDefault()
      digits.forEach((digit,i)=>digit.value=value[i]||'');digits[Math.min(value.length,5)].focus()
    })
  })
  listen(phone,'submit',async event=>{
    event.preventDefault()
    if(!otp){
      otp=true;numberStep.hidden=true;otpStep.hidden=false;feedback.textContent='';digits[0].focus();return
    }
    const code=digits.map(input=>input.value).join('')
    if(code.length!==6){feedback.textContent='Зургаан оронтой кодоо оруулна уу.';return}
    submit.disabled=true;phone.setAttribute('aria-busy','true');feedback.textContent='Нэвтэрч байна…'
    try{
      const number=phone.elements.phone.value.trim()
      await request('/api/dev/verify',{method:'POST',body:{phone:number,code}})
      await loadAccount();phone.reset();otp=false;numberStep.hidden=false;otpStep.hidden=true;dialog.close()
      await openPreferences(true,number==='87654321'?'roommates':number==='12345678'?'rooms':null)
    }catch(error){feedback.textContent=error.message}
    finally{submit.disabled=false;phone.removeAttribute('aria-busy')}
  })
  const onboarding=document.createElement('hamtry-dialog')
  onboarding.className='onboarding-dialog'; onboarding.setAttribute('heading','Та юу хайж байна вэ?')
  onboarding.innerHTML=`<form class="onboarding-form">
    <div class="looking-choices"><label><input type="radio" name="lookingFor" value="rooms" required>${icon('<path d="m3 10 9-7 9 7v11H3Z"/><path d="M9 21v-8h6v8"/>')}<span>Өрөө</span></label><label><input type="radio" name="lookingFor" value="roommates">${icon('<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2"/>')}<span>Өрөөний хамтрагч</span></label></div>
    <div class="room-preferences" hidden><fieldset><legend>Хаана:</legend><div class="onboarding-districts">${districts.map(name=>`<label><input type="checkbox" name="district" value="${name}">${districtIllustration(name)}<span>${name}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Сарын түрээс</legend><output></output>
    <label class="rent-slider"><span class="sr-only">Сарын түрээсийн дээд хэмжээ</span><input type="range" name="maxPrice" min="0" max="3000000" step="50000" value="3000000"></label></fieldset>
    <label class="matching-optin"><span class="matching-copy">${icon('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>')}<span>Шинэ зарын мэдэгдэл</span></span><input type="checkbox" name="notifications" role="switch"><span class="matching-switch" aria-hidden="true"></span></label></div>
    <p role="status"></p><div class="onboarding-actions"><button type="button" data-skip>Алгасах</button><button type="submit">Хадгалах</button></div></form>`
  root.append(onboarding)
  const form=onboarding.querySelector('form'), fields=form.elements
  const sync=()=>{
    form.querySelector('.room-preferences').hidden=fields.lookingFor.value!=='rooms'
    form.querySelector('output').textContent=`${Number(fields.maxPrice.value).toLocaleString('mn-MN')} ₮ хүртэл`
  }
  listen(form,'change',sync);listen(form,'input',sync)
  const openPreferences=async (onlyNew, initialChoice=null)=>{
    const {data}=await request('/api/v1/me/search-preferences')
    if(onlyNew && data) return
    form.reset()
    if(initialChoice) fields.lookingFor.value=initialChoice
    if(data){
      fields.lookingFor.value=data.lookingFor;fields.maxPrice.value=data.maxPrice;fields.notifications.checked=data.notifications
      for(const input of form.querySelectorAll('[name=district]'))input.checked=data.districts.includes(input.value)
    }
    sync();onboarding.showModal()
  }
  listen(form.querySelector('[data-skip]'),'click',()=>onboarding.close())
  listen(form,'submit',async event=>{
    event.preventDefault()
    const status=form.querySelector('[role=status]'), button=form.querySelector('[type=submit]')
    button.disabled=true;status.textContent='Хадгалж байна…'
    try{
      await request('/api/v1/me/search-preferences',{method:'PUT',body:{
        lookingFor:fields.lookingFor.value,districts:[...form.querySelectorAll('[name=district]:checked')].map(input=>input.value),
        minPrice:0,maxPrice:Number(fields.maxPrice.value),notifications:fields.notifications.checked}})
      status.textContent='';onboarding.close();root.dispatchEvent(new Event('hamtry-search-preferences-changed'))
    }catch(error){status.textContent=error.message}finally{button.disabled=false}
  })
  const preferences=document.createElement('button');preferences.type='button';preferences.innerHTML=icon('<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>')+'<span class="preferences-copy"><strong>Хайлтын тохиргоо</strong><small>Дүүрэг, төсөв, мэдэгдэл</small></span>'+icon('<path d="m9 6 6 6-6 6"/>');preferences.className='preferences-open'
  const preferencesSection=document.createElement('section');preferencesSection.className='profile-preferences';preferencesSection.setAttribute('aria-label','Хайлтын тохиргоо');preferencesSection.append(preferences)
  root.querySelector('.notification-search-settings').append(preferencesSection)
  listen(preferences,'click',()=>void openPreferences(false))
  const nav=root.querySelector('[data-nav=chat]')
  nav.dataset.nav='profile'
  nav.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg><span>Профайл</span>'
  root.querySelector('.header-actions .profile-button')?.remove()
  const chatLink=document.createElement('a');chatLink.href='#chat';chatLink.textContent='Чат';current.append(chatLink)
  listen(nav,'click',event=>{
    if(state.user.get()?.advertiser)return
    if(state.user.get())return
    event.preventDefault();dialog.showModal()
  })
  useEffect(()=>{
    state.backend.get()
    const user=state.user.get()
    entry.hidden=Boolean(user)
    if (user) {
      root.querySelector('.profile-screen-content').append(current)
      dialog.close()
    } else {
      section.append(current)
      if (state.route.get().page === 'profile') dialog.showModal()
    }
    if(!user)select(selected)
    else email.hidden=true
    nav.href=user?.advertiser?'#dashboard':'#profile'
    nav.querySelector('span').textContent=user?.advertiser?'Хяналтын самбар':'Профайл'
    dialog.setAttribute('heading',user?'Миний профайл':'Нэвтрэх')
    if(user?.email?.endsWith('@phone.hamtry.invalid'))current.querySelector('.account-email').textContent='Утсаар бүртгүүлсэн'
  })
  useEffect(()=>{
    if(state.route.get().page==='profile' && !state.user.get()) dialog.showModal()
  })
  onCleanup(()=>{section.append(current);entry.remove();onboarding.remove();preferences.remove();preferencesSection.remove();chatLink.remove()})
}
