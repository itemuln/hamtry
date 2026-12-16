import { listen, useEffect, onCleanup } from '@hamtry/library'
import { setupVerification } from './selfie-verification.js'
import './security-screen.css'

const paths = {
  phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',
  email:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  face:'<path d="M8 3H4v4m12-4h4v4M4 17v4h4m12-4v4h-4M8 9v2m8-2v2m-7 5q3 2 6 0M12 9v5"/>',
  key:'<circle cx="8" cy="9" r="5"/><path d="m12 13 8 8m-5-5 3-3m0 6 3-3"/>',
  dan:'<path d="m12 2 9 5-9 5-9-5Z M3 12l9 5 9-5M3 17l9 5 9-5"/>',
}
const icon = kind => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`

export function setupSecurityScreen(root, state) {
  const section=root.querySelector('.security-screen')
  const verification=root.querySelector('.account-verification')
  const sessions=root.querySelector('.account-sessions')
  const originalParent=verification.parentElement
  section.append(verification,sessions)
  const flow=document.createElement('section')
  flow.className='verification-flow'
  flow.setAttribute('aria-label','Баталгаажуулалт')
  flow.innerHTML=`<header><h1>Баталгаажуулалт</h1><strong data-security-percent>20%</strong></header>
    <progress max="100" value="20" aria-label="Баталгаажуулалтын явц"></progress>
    <ol class="verification-steps">
      ${[['phone','Утас'],['email','И-мэйл'],['face','Нүүр'],['key','Passkey'],['dan','ДАН']].map(([key,label])=>`<li>${icon(key)}<span>${label}</span></li>`).join('')}
    </ol>
    <div class="verification-stage"></div><p class="security-feedback" role="status" aria-live="polite"></p>`
  section.prepend(flow)
  const stage=flow.querySelector('.verification-stage'), feedback=flow.querySelector('[role=status]')
  let step=1, email='', otp=false, owner=null
  const selfie=setupVerification(root, listen, ()=>{
    if(step!==2 || !owner || state.user.get()?.id!==owner || state.route.get().page!=='security')return
    step++;render()
    feedback.textContent='Нүүрний хөдөлгөөний шалгалт амжилттай.'
    stage.querySelector('button').focus()
  })
  const reset=()=>{step=1;email='';otp=false;feedback.textContent='';render()}
  const render=()=>{
    const percent=Math.min(step,5)*20
    flow.querySelector('progress').value=percent
    flow.querySelector('[data-security-percent]').textContent=percent+'%'
    flow.querySelectorAll('li').forEach((li,index)=>{
      li.classList.toggle('is-complete',index<step)
      if(index===step)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')
    })
    if(step===1){
      stage.innerHTML=`<div class="security-stage-icon">${icon('email')}</div>
        <h2>${otp?'Кодоо оруулна уу':'И-мэйл хаягаа нэмэх'}</h2>
        <form class="security-email-form">
        ${otp ? '<div class="security-otp" role="group" aria-label="И-мэйлийн код">'+Array.from({length:6},(_,i)=>`<input aria-label="И-мэйлийн кодын ${i+1}-р орон" inputmode="numeric" maxlength="1" autocomplete="${i===0?'one-time-code':'off'}">`).join('')+'</div><small>Туршилтын горим · Дурын код оруулна уу.</small>' : '<label class="sr-only" for="security-email">И-мэйл</label><input id="security-email" name="email" type="email" autocomplete="email" placeholder="И-мэйл хаяг" required><small>Туршилтын горим · И-мэйл илгээхгүй.</small>'}
        <button type="submit">${otp?'Үргэлжлүүлэх':'Код авах'}</button>
        ${otp?'<button type="button" data-email-back>Хаяг өөрчлөх</button>':''}
        </form>`
      const form=stage.querySelector('form')
      if(!otp)form.elements.email.value=email
      form.addEventListener('submit',event=>{
        event.preventDefault()
        if(!otp){email=form.elements.email.value;otp=true}
        else {step++;otp=false}
        render()
      })
      stage.querySelector('[data-email-back]')?.addEventListener('click',()=>{otp=false;render()})
      const inputs=[...stage.querySelectorAll('.security-otp input')]
      inputs.forEach((input,index)=>{
        input.addEventListener('input',()=>{if(input.value && index<5)inputs[index+1].focus()})
        input.addEventListener('keydown',event=>{if(event.key==='Backspace'&&!input.value&&index>0)inputs[index-1].focus()})
        input.addEventListener('paste',event=>{
          event.preventDefault()
          const value=event.clipboardData.getData('text').slice(0,6)
          inputs.forEach((field,i)=>field.value=value[i]||'')
          inputs[Math.min(value.length,5)].focus()
        })
      })
      return
    }
    if(step===2){
      stage.innerHTML=`<div class="security-stage-icon">${icon('face')}</div><h2>Нүүрний баталгаажуулалт</h2>
        <p>Камераар нүүрний хөдөлгөөнөө шалгуулна.</p>
        <button type="button">Камерын шалгалт эхлүүлэх</button>`
      stage.querySelector('button').addEventListener('click',()=>{
        if(state.user.get())selfie.open()
        else root.querySelector('.profile-dialog').showModal()
      })
      return
    }
    const content={
      3:['key','Passkey тохируулах','Төхөөрөмжийн Face ID, хурууны хээ эсвэл PIN-ээр нэвтрэх.'],
      4:['dan','ДАН баталгаажуулалт','ДАН системээр иргэний мэдээллээ баталгаажуулах.'],
      5:['dan','Алхмуудыг үзэж дууслаа',''],
    }[step]
    stage.innerHTML=`<div class="security-stage-icon">${icon(content[0])}</div><h2>${content[1]}</h2><p>${content[2]}</p>
      <small>Интерфэйсийн туршилт · Бодит баталгаажуулалт хийгдэхгүй.</small>
      <button type="button" data-security-next>${step===5?'Дахин үзэх':'Үргэлжлүүлэх'}</button>`
    stage.querySelector('button').addEventListener('click',()=>{if(step===5)reset();else {step++;render()}})
  }
  useEffect(()=>{
    const user=state.user.get()
    if(owner!==user?.id){selfie.close();owner=user?.id;reset()}
    const visible=state.route.get().page==='security'
    section.hidden=!visible
    if(visible&&!user)root.querySelector('.profile-dialog').showModal()
  })
  listen(window,'hashchange',()=>{feedback.textContent=''})
  onCleanup(()=>{originalParent.append(verification,sessions);flow.remove()})
}
