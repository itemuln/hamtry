import { listen, onCleanup, useEffect } from '@hamtry/library'
import { request } from '../state/api.js'
import './profile-screen.css'

const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const actionIcons = {
  '.account-verification summary': '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
  '.account-sessions summary': '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M8 21h8m-4-5v5"/>',
  '.account-logout': '<path d="M9 4H4v16h5m5-13 5 5-5 5M8 12h11"/>',
}
const pencil = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15Z"/></svg>'

export function setupProfileScreen(root, state) {
  const current = root.querySelector('.account-current')
  const panel = document.createElement('section')
  panel.className = 'profile-information'
  panel.setAttribute('aria-label','Хувийн мэдээлэл')
  panel.innerHTML = `<header class="profile-identity"><div class="profile-avatar" aria-hidden="true"></div><div><h1></h1><p></p></div></header>
    <div class="profile-fields"></div><p class="profile-feedback" role="status" aria-live="polite"></p>`
  current.prepend(panel)
  const insertedIcons = []
  for (const [selector,path] of Object.entries(actionIcons)) {
    const target = current.querySelector(selector)
    if (!target) continue
    const span = document.createElement('span')
    span.className = 'profile-action-icon'; span.innerHTML = icon(path)
    target.prepend(span); insertedIcons.push(span)
  }
  const rows = panel.querySelector('.profile-fields'), feedback = panel.querySelector('.profile-feedback')
  let editing, busy = false, owner
  const definitions = [
    ['name','Нэр','Таны нэр',80],
    ['occupation','Ажил, мэргэжил','Ажил, мэргэжлээ нэмэх',80],
    ['bio','Өөрийн тухай','Өөрийгөө танилцуулах',1500],
  ]
  const render = user => {
    panel.querySelector('h1').textContent = user?.name || 'Хэрэглэгч'
    panel.querySelector('.profile-avatar').textContent = (user?.name || 'Х').trim().slice(0,1).toLocaleUpperCase()
    const email = user?.email && !user.email.endsWith('@phone.hamtry.invalid') ? user.email : ''
    panel.querySelector('.profile-identity p').textContent = email
    rows.replaceChildren(...definitions.map(([key,label,empty,max])=>{
      const row=document.createElement('div')
      row.className='profile-field'
      const copy=document.createElement('div'), heading=document.createElement('h2'), value=document.createElement('p')
      heading.textContent=label;value.textContent=user?.[key] || empty
      value.classList.toggle('is-empty',!user?.[key])
      copy.append(heading,value)
      const button=document.createElement('button')
      button.type='button';button.className='profile-edit';button.innerHTML=pencil
      button.setAttribute('aria-label',label+' засах')
      button.disabled=busy
      button.addEventListener('click',()=>{
        if(busy)return
        editing=key
        renderEditor(user,key,label,max)
      })
      row.append(copy,button)
      return row
    }))
  }
  const renderEditor = (user,key,label,max) => {
    render(user)
    const target=rows.children[definitions.findIndex(item=>item[0]===key)]
    const form=document.createElement('form')
    form.className='profile-edit-form'
    const caption=document.createElement('label')
    caption.textContent=label
    const input=document.createElement(key==='bio'?'textarea':'input')
    input.value=user[key] || '';input.maxLength=max;input.required=key==='name';input.name=key;input.id='profile-edit-'+key;caption.htmlFor=input.id
    if(key==='bio')input.rows=4
    const wrapper=document.createElement('div')
    wrapper.className='profile-input-wrapper'
    wrapper.append(input)
    const actions=document.createElement('div')
    actions.className='profile-edit-actions'
    const cancel=document.createElement('button'), save=document.createElement('button')
    cancel.type='button';cancel.innerHTML=icon('<path d="m6 6 12 12M18 6 6 18"/>');cancel.setAttribute('aria-label','Болих');cancel.title='Болих'
    save.type='submit';save.innerHTML=icon('<path d="m5 12 4 4L19 6"/>');save.setAttribute('aria-label','Хадгалах');save.title='Хадгалах'
    actions.append(save,cancel);wrapper.append(actions);form.append(caption,wrapper);target.replaceChildren(form);input.focus()
    cancel.addEventListener('click',()=>{editing=null;feedback.textContent='';render(state.user.get())})
    form.addEventListener('submit',async event=>{
      event.preventDefault()
      if(busy || state.user.get()?.id!==user.id)return
      busy=true;save.disabled=true;cancel.disabled=true;input.disabled=true;feedback.textContent='Хадгалж байна…'
      try{
        const body={name:user.name,bio:user.bio || '',occupation:user.occupation || '',[key]:input.value.trim()}
        await request('/api/v1/me',{method:'PATCH',body})
        if(state.user.get()?.id!==user.id)return
        editing=null
        state.user.set({...state.user.get(),...body})
        feedback.textContent='Хадгалагдлаа.'
      }catch(error){if(state.user.get()?.id===user.id)feedback.textContent=error.message}
      finally{
        busy=false;save.disabled=false;cancel.disabled=false;input.disabled=false
        if(!editing)render(state.user.get())
      }
    })
  }
  useEffect(()=>{
    const user=state.user.get()
    if(owner!==user?.id){owner=user?.id;editing=null;feedback.textContent=''}
    if(!editing)render(user)
  })
  listen(window,'hashchange',()=>{editing=null;render(state.user.get())})
  onCleanup(()=>{panel.remove();insertedIcons.forEach(icon=>icon.remove())})
}
