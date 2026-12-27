import { searchIcon } from '../../../../shared/atoms/icons/search-icons.js'
import { workspaceIcon } from '../../../../shared/atoms/icons/workspace-icons.js'
import { calendarIcon, sendIcon } from '../../atoms/icons/chat-icons.js'

export function chatComposerMarkup() {
  return `<form class="chat-compose" hidden>
          <button class="chat-more chat-tool" type="button" aria-label="Нэмэлт үйлдэл" aria-expanded="false" aria-controls="chat-tools-menu">${workspaceIcon('burger')}</button>
          <div id="chat-tools-menu" class="chat-tools-menu" hidden>
            <button type="button" data-chat-action="price">${searchIcon('money')}<span>Үнийн санал</span></button>
            <button type="button" data-chat-action="terms">${workspaceIcon('contract')}<span>Нөхцөл санал болгох</span></button>
            <button type="button" data-chat-action="file" >${workspaceIcon('file')}<span>Файл</span></button>
            <button type="button" data-chat-action="contract">${workspaceIcon('contract')}<span>Гэрээ харах</span></button>
            <button type="button" data-chat-action="listing">${workspaceIcon('info')}<span>Зарын мэдээлэл</span></button>
            <button type="button" data-chat-action="block"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></svg><span>Блоклох</span></button>
          </div>
          <input class="chat-file-input" type="file" accept=".pdf,.txt" hidden>
          <div class="chat-composer-content"><div class="chat-attachment-preview" hidden></div><textarea aria-label="Мессеж бичих" id="chat-message-input" name="message" rows="1" maxlength="1000" placeholder="Мессеж бичих…" required></textarea></div>
          <input class="chat-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
          <button class="chat-attach chat-tool" type="button" aria-label="Зураг нэмэх" title="Зураг нэмэх">${workspaceIcon('image')}</button>
          <hamtry-button class="chat-meeting" variant="ghost" type="button" aria-label="Уулзалт товлох" title="Уулзалт товлох">${calendarIcon}</hamtry-button>
          <hamtry-button class="chat-send" variant="ghost" type="submit" aria-label="Илгээх" title="Илгээх">${sendIcon}</hamtry-button>
        </form>`
}
