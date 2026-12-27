import { HamtryElement, emit, listen, required, useEffect } from '../../../core/index.js'
import { style } from '../../styles.js'

export class HamtryAlert extends HamtryElement {
  // Хуудас текстээ slot-д өгнө; сан нь өнгө, байрлал, хаах үйлдлийг хариуцна.
  static observedAttributes = ['tone', 'heading', 'dismissible']
  render() {
    style(this.root)
    this.root.innerHTML =
      '<div part="alert" role="status"><div class="ht-alert-content"><strong></strong><p><slot></slot></p></div><button class="ht-icon-button" type="button" aria-label="Хаах">×</button></div>'
  }
  setup() {
    const container = required('div', this.root)
    const dismiss = required('button', this.root)
    useEffect(() => {
      this.attributesChanged.get()
      container.className = `ht-alert ht-tone--${this.getAttribute('tone') || 'info'}`
      required('strong', this.root).textContent =
        this.getAttribute('heading') || ''
      dismiss.hidden = !this.hasAttribute('dismissible')
    })
    listen(dismiss, 'click', () => {
      this.hidden = true
      emit(this, 'hamtry-dismiss', {})
    })
  }
}
