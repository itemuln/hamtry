import { HamtryDoor } from './organisms/door/door.js'
import { HamtryNavbar } from './organisms/navbar/navbar.js'
import { HamtryChip } from './atoms/chip/chip.js'
import { HamtryDialog } from './molecules/dialog/dialog.js'
import { HamtryButton } from './atoms/button/button.js'
import { HamtryBadge } from './atoms/badge/badge.js'
import { HamtryAlert } from './atoms/alert/alert.js'
import {
  HamtryInput,
  HamtryTextarea,
  HamtrySelect,
  HamtryCheckbox,
  HamtryRadio,
  HamtrySwitch,
} from './atoms/fields/fields.js'
import { HamtryTabs } from './molecules/tabs/tabs.js'
import { HamtryRoommateCard, HamtryPropertyCard } from './organisms/cards/cards.js'
export function registerComponents() {
  // Нэг tag-ийг browser дээр хоёр бүртгэж болохгүй тул өмнө бүртгэсэн эсэхийг шалгана.
  const elements = {
    'hamtry-navbar': HamtryNavbar,
    'hamtry-door': HamtryDoor,
    'hamtry-chip': HamtryChip,
    'hamtry-dialog': HamtryDialog,
    'hamtry-button': HamtryButton,
    'hamtry-input': HamtryInput,
    'hamtry-textarea': HamtryTextarea,
    'hamtry-select': HamtrySelect,
    'hamtry-checkbox': HamtryCheckbox,
    'hamtry-radio': HamtryRadio,
    'hamtry-switch': HamtrySwitch,
    'hamtry-badge': HamtryBadge,
    'hamtry-alert': HamtryAlert,
    'hamtry-tabs': HamtryTabs,
    'hamtry-roommate-card': HamtryRoommateCard,
    'hamtry-property-card': HamtryPropertyCard,
  }
  for (const [name, element] of Object.entries(elements)) {
    if (!customElements.get(name)) customElements.define(name, element)
  }
}
export {
  HamtryNavbar,
  HamtryDoor,
  HamtryChip,
  HamtryDialog,
  HamtryButton,
  HamtryBadge,
  HamtryAlert,
  HamtryInput,
  HamtryTextarea,
  HamtrySelect,
  HamtryCheckbox,
  HamtryRadio,
  HamtrySwitch,
  HamtryTabs,
  HamtryRoommateCard,
  HamtryPropertyCard,
}
