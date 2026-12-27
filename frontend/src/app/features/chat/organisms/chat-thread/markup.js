import { chatIcon } from '../../atoms/icons/chat-icons.js'
import { chatComposerMarkup } from '../chat-composer/markup.js'

export function chatThreadMarkup() {
  return `<section class="chat-thread" aria-label="Харилцан яриа">
        <header class="chat-thread-header" hidden>
          <span class="chat-person-avatar" data-chat-initial aria-hidden="true"></span>
          <div><h2 data-chat-name></h2><a data-chat-context-title></a><small data-chat-presence></small></div>
        </header>
        <section class="chat-request" aria-label="Чатын хүсэлт" hidden></section>
        <div class="chat-thread-messages" role="log" aria-live="polite" hidden></div>
        <div class="chat-empty" role="status"><span aria-hidden="true">${chatIcon}</span><p></p><hamtry-button class="chat-login" variant="outline" type="button" hidden>Нэвтрэх</hamtry-button></div>
        <small class="chat-live-state" data-chat-live aria-live="polite" hidden></small>
      ${chatComposerMarkup()}
      </section>`
}
