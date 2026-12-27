import { searchIcon } from '../../../../shared/atoms/icons/search-icons.js'
import { workspaceIcon } from '../../../../shared/atoms/icons/workspace-icons.js'
import { chatIcon } from '../../atoms/icons/chat-icons.js'

export function conversationListMarkup() {
  return `<aside class="chat-conversations" aria-label="Хадгалсан зар ба чат">
        <label class="chat-search">${workspaceIcon('search')}<span class="sr-only">Чат хайх</span><input type="search" placeholder="Хайх" autocomplete="off"></label><div class="chat-list-heading" role="group" aria-label="Чатын жагсаалт"><button type="button" class="chat-messages-toggle" aria-pressed="true">${chatIcon}Мессежүүд</button><button type="button" class="chat-requests-toggle" aria-pressed="false">${searchIcon('mail')}Хүсэлтүүд</button></div>
        <h3 class="chat-section-title">Хадгалсан</h3><div class="chat-saved-list"></div>
        <h3 class="chat-section-title chat-recent-caption" hidden>Мессежүүд</h3><div class="chat-conversation-list"></div>
        <p class="chat-search-empty" hidden>Илэрц алга.</p>
      </aside>`
}
