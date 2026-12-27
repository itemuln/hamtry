import { calendarGrid } from '../../../../shared/dates/calendar.js'
import { workspaceIcon } from '../../../../shared/atoms/icons/workspace-icons.js';
import './meeting-picker.css'

const isoDay = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const monthName = date => `${date.getFullYear()} оны ${date.getMonth()+1}-р сар`
export const meetingPickerMarkup = () => `<div class="meeting-date-picker">
  <div class="meeting-date-tabs" role="tablist" aria-label="Уулзалтын огноо сонгох">
    <button type="button" role="tab" id="meeting-exact-tab" aria-controls="meeting-exact-panel" aria-selected="true">Огноо</button>
    <button type="button" role="tab" id="meeting-flex-tab" aria-controls="meeting-flex-panel" aria-selected="false" tabindex="-1">Уян хатан</button>
  </div>
  <section id="meeting-exact-panel" role="tabpanel" aria-labelledby="meeting-exact-tab">
    <div class="meeting-month-navigation"><button type="button" data-picker-month="-1" aria-label="Өмнөх сар">‹</button><button type="button" data-picker-month="1" aria-label="Дараах сар">›</button></div>
    <div class="meeting-months"></div>
    <fieldset class="meeting-tolerances"><legend class="sr-only">Огнооны боломжит зөрүү</legend>${[0,1,2,3,7,14].map(value=>`<button type="button" data-tolerance="${value}" aria-pressed="${value===0}">${value?`± ${value} хоног`:'Яг энэ өдөр'}</button>`).join('')}</fieldset>
    <div class="meeting-time-row"><output class="meeting-selected-date" aria-live="polite">Уулзах өдрөө сонгоно уу.</output><label>Цаг<input name="time" type="time" required></label></div>
    <input name="date" type="hidden">
  </section>
  <section id="meeting-flex-panel" role="tabpanel" aria-labelledby="meeting-flex-tab" hidden>
    <h3>Танд тохирох өдрүүд</h3><div class="meeting-flex-days">${['Амралтын өдөр','Ажлын өдөр','Дурын өдөр'].map((value,index)=>`<button type="button" data-flex-day="${value}" aria-pressed="${index===2}">${value}</button>`).join('')}</div>
    <h3>Аль сард уулзах вэ?</h3><div class="meeting-flex-months"></div>
    <p class="meeting-flex-note">Тодорхой огноо, цагийг чатад тохиролцоно.</p>
  </section>
</div>`

// Өдрийн сонголт нь DOM дээр үлдэнэ. Уян хатан саналд зохиомол цаг оноохгүй.
export function setupMeetingPicker(form, listen) {
  const picker=form.querySelector('.meeting-date-picker'), months=picker.querySelector('.meeting-months')
  const tabs=[...picker.querySelectorAll('[role=tab]')], panels=[...picker.querySelectorAll('[role=tabpanel]')]
  const today=()=>{const date=new Date();date.setHours(0,0,0,0);return date}
  let base, selected='', tolerance=0, mode='exact', flexDay='Дурын өдөр', flexMonths=new Set()
  const setMode=index=>{
    mode=index?'flex':'exact'
    tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=index===i?0:-1;panels[i].hidden=index!==i})
    form.elements.time.disabled=Boolean(index);form.elements.time.required=!index
    renderSummary()
  }
  const renderSummary=()=>{
    picker.querySelector('output').textContent=selected?`${new Date(selected+'T12:00').getMonth()+1}-р сарын ${new Date(selected+'T12:00').getDate()}${tolerance?` · ± ${tolerance} хоног`:''}`:'Уулзах өдрөө сонгоно уу.'
    form.elements.date.value=selected
    for(const button of picker.querySelectorAll('[data-tolerance]'))button.setAttribute('aria-pressed',String(Number(button.dataset.tolerance)===tolerance))
  }
  const render=()=>{
    const min=today()
    picker.querySelector('[data-picker-month="-1"]').disabled=base.getFullYear()===min.getFullYear() && base.getMonth()===min.getMonth()
    months.replaceChildren(...[0,1].map(offset=>{
      const month=new Date(base.getFullYear(),base.getMonth()+offset,1), section=document.createElement('section')
      section.className='meeting-month'
      const title=document.createElement('h3');title.textContent=monthName(month)
      const weekdays=document.createElement('div');weekdays.className='meeting-weekdays'
      for(const day of ['Да','Мя','Лх','Пү','Ба','Бя','Ня']){const label=document.createElement('span');label.textContent=day;weekdays.append(label)}
      const grid=document.createElement('div');grid.className='meeting-day-grid'
      for(const day of calendarGrid(month.getFullYear(),month.getMonth())){
        if(!day){grid.append(document.createElement('span'));continue}
        const date=new Date(month.getFullYear(),month.getMonth(),day), value=isoDay(date), button=document.createElement('button')
        button.type='button';button.textContent=day;button.disabled=date<min
        button.setAttribute('aria-label',`${date.getFullYear()} оны ${date.getMonth()+1}-р сарын ${day}`)
        button.setAttribute('aria-pressed',String(value===selected));button.classList.toggle('is-today',value===isoDay(min))
        button.addEventListener('click',()=>{selected=value;render();renderSummary();months.querySelector(`[aria-pressed=true]`)?.focus()})
        grid.append(button)
      }
      section.append(title,weekdays,grid);return section
    }))
    renderSummary()
  }
  const renderFlex=()=>{
    const min=today()
    picker.querySelector('.meeting-flex-months').replaceChildren(...Array.from({length:6},(_,index)=>{
      const date=new Date(min.getFullYear(),min.getMonth()+index,1), value=`${date.getFullYear()}-${date.getMonth()+1}`, button=document.createElement('button')
      button.type='button';button.className='meeting-flex-month';button.innerHTML=workspaceIcon('calendar')
      const name=document.createElement('strong');name.textContent=`${date.getMonth()+1}-р сар`
      const year=document.createElement('span');year.textContent=date.getFullYear();button.append(name,year)
      button.setAttribute('aria-pressed',String(flexMonths.has(value)))
      button.addEventListener('click',()=>{if(flexMonths.has(value))flexMonths.delete(value);else flexMonths.add(value);button.setAttribute('aria-pressed',String(flexMonths.has(value)))})
      return button
    }))
  }
  tabs.forEach((tab,index)=>listen(tab,'click',()=>setMode(index)))
  listen(picker.querySelector('[role=tablist]'),'keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
    event.preventDefault();const index=event.key==='Home'?0:event.key==='End'?1:mode==='exact'?1:0;setMode(index);tabs[index].focus()
  })
  for(const button of picker.querySelectorAll('[data-picker-month]'))listen(button,'click',()=>{base=new Date(base.getFullYear(),base.getMonth()+Number(button.dataset.pickerMonth),1);render()})
  for(const button of picker.querySelectorAll('[data-tolerance]'))listen(button,'click',()=>{tolerance=Number(button.dataset.tolerance);renderSummary()})
  for(const button of picker.querySelectorAll('[data-flex-day]'))listen(button,'click',()=>{flexDay=button.dataset.flexDay;for(const item of picker.querySelectorAll('[data-flex-day]'))item.setAttribute('aria-pressed',String(item===button))})
  const reset=()=>{
    const now=today();base=new Date(now.getFullYear(),now.getMonth(),1);selected='';tolerance=0;flexDay='Дурын өдөр';flexMonths=new Set([`${now.getFullYear()}-${now.getMonth()+1}`])
    for(const button of picker.querySelectorAll('[data-flex-day]'))button.setAttribute('aria-pressed',String(button.dataset.flexDay===flexDay))
    setMode(0);render();renderFlex()
  }
  reset()
  return {reset, selection:()=>({mode,date:selected,tolerance,flexSummary:[...flexMonths].sort((a,b)=>{const [ay,am]=a.split('-').map(Number),[by,bm]=b.split('-').map(Number);return ay-by || am-bm}).map(value=>{const [year,month]=value.split('-');return `${year} оны ${month}-р сар`}).join(', ')+(flexMonths.size?` · ${flexDay}`:'')})}
}
