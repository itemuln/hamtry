import { managementMarkup } from '../../workspace/organisms/management/management.js'
import { conversationListMarkup } from '../organisms/conversation-list/markup.js'
import { chatThreadMarkup } from '../organisms/chat-thread/markup.js'
import { searchIcon } from '../../../shared/atoms/icons/search-icons.js'
import { documentsMarkup } from '../../documents/organisms/contract-documents/contract-documents.js'
import { notificationCenterMarkup } from '../../notifications/organisms/notification-center/notification-center.js'
import { meetingPickerMarkup } from '../molecules/meeting-picker/meeting-picker.js'
import { calendarMarkup } from '../../workspace/organisms/calendar/workspace-calendar.js';
import { workspaceIcon } from '../../../shared/atoms/icons/workspace-icons.js';

import { calendarIcon, chatIcon } from "../atoms/icons/chat-icons.js"
export function chatMarkup() {
  return `<section class="provider-chat" aria-label="Чат" hidden>
    <div class="chat-shell">
      <nav class="chat-app-rail" aria-label="Модулиуд"><button type="button" class="workspace-toggle" aria-label="Хажуугийн цэсийг дэлгэх" aria-expanded="false">${workspaceIcon('menu')}</button>
        <a href="#profile" data-workspace="profile"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg><span>Хувийн мэдээлэл</span></a><a href="#security" data-workspace="security"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg><span>Аюулгүй байдал</span></a><a href="#chat" data-workspace="chat">${chatIcon}<span>Чат</span></a>
      <a href="#dashboard/leases" data-workspace="leases">${workspaceIcon('contract')}<span>Миний гэрээнүүд</span></a>
      <a href="#escrow" data-workspace="escrow">${searchIcon('money')}<span>Эскроу</span></a>
      <a href="#calendar"  data-workspace="calendar">${calendarIcon}<span>Хуанли</span></a><a href="#dashboard/documents" data-workspace="documents">${workspaceIcon('file')}<span>Гэрээ, баримт бичиг</span></a><a href="#notifications" data-workspace="notifications" aria-label="Мэдэгдэл">${workspaceIcon('bell')}<span>Мэдэгдэл</span><small data-notification-count hidden></small></a>
      </nav>
      ${managementMarkup()}
      ${documentsMarkup()}
      ${calendarMarkup()}
      ${notificationCenterMarkup()}
      <section class="profile-screen" aria-label="Миний профайл" hidden><div class="profile-screen-content"></div></section>
      <section class="escrow-screen" hidden></section>
      <section class="security-screen" aria-label="Аюулгүй байдал" hidden></section>
      ${conversationListMarkup()}
      ${chatThreadMarkup()}
    </div>
    <dialog class="chat-block-dialog" role="alertdialog" aria-labelledby="block-title" aria-describedby="block-description">
      <h2 id="block-title">Энэ хэрэглэгчийг блоклох уу?</h2>
      <p id="block-description">Бүх зарын чатад та хоёр харилцах боломжгүй болно. Блокоо Тохиргоо → Блоклосон хэрэглэгчид хэсгээс тайлж болно.</p>
      <footer>
        <button type="button" class="chat-secondary" data-block-cancel autofocus>Болих</button>
        <hamtry-button type="button" variant="destructive" data-block-confirm>Блоклох</hamtry-button>
      </footer>
    </dialog>
    <hamtry-dialog class="chat-contract-dialog" heading="Гэрээний загвар сонгох">
      <div class="chat-contract-picker">
        <div class="chat-contract-files" aria-label="Миний баримт бичгүүд"></div>
        <p class="chat-contract-feedback" role="status"></p>
        <hamtry-button type="button" variant="outline" data-contract-local>Компьютероос DOCX сонгох</hamtry-button>
        <input class="chat-contract-input" type="file" accept=".docx" hidden>
      </div>
      <div class="chat-contract-preview" hidden>
        <iframe title="Бөглөсөн гэрээ" sandbox="allow-same-origin"></iframe>
        <p class="chat-contract-missing" role="status"></p>
        <div class="chat-contract-actions">
          <hamtry-button type="button" variant="outline" data-contract-sign>Гарын үсэг зурах</hamtry-button>
          <hamtry-button type="button" data-contract-done hidden>Болсон</hamtry-button>
          <hamtry-button type="button" data-contract-print disabled>PDF хадгалах</hamtry-button>
        </div>
      </div>
    </hamtry-dialog>
    <hamtry-dialog class="chat-contract-signature" heading="Гарын үсэг зурах">
      <canvas width="600" height="200" aria-label="Гарын үсэг зурах талбар"></canvas>
      <p class="chat-signature-feedback" role="alert" hidden></p>
      <hamtry-button type="button" variant="ghost" data-contract-clear>Арилгах</hamtry-button>
      <hamtry-button type="button" data-contract-apply disabled>Гэрээнд нэмэх</hamtry-button>
    </hamtry-dialog>
    <dialog class="chat-meeting-dialog" aria-labelledby="chat-meeting-title">
      <form class="chat-meeting-form">
        <header><h2 id="chat-meeting-title">Уулзалт санал болгох</h2><p>Санал болгосон цагийг чатад илгээнэ.</p></header>
        ${meetingPickerMarkup()}
        <label>Байршил (заавал биш)<input name="note" maxlength="200" placeholder="Жишээ: Байрны үүдэнд"></label>
        <p class="chat-meeting-error" role="alert"></p>
        <footer><button type="button" class="chat-secondary chat-meeting-cancel">Болих</button><button class="chat-primary" type="submit">Санал илгээх</button></footer>
      </form>
    </dialog>
  </section>`
}
