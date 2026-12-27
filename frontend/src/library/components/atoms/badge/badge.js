import { HamtryElement, required, useEffect } from '../../../core/index.js'
import { style } from '../../styles.js'

export class HamtryBadge extends HamtryElement {
  static observedAttributes = ['tone']
  render() {
    style(this.root)
    this.root.innerHTML = '<span part="badge"><slot></slot></span>'
  }
  setup() {
    useEffect(() => {
      this.attributesChanged.get()
      required('span', this.root).className =
        `ht-badge ht-tone--${this.getAttribute('tone') || 'neutral'}`
    })
  }
}
