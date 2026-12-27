import { greetListing } from "./service.js";
import "./organisms/swipe-deck/deck.js";
import "./organisms/swipe-deck/deck.css";

export function setupDiscovery(deck, state, actions) {
  Object.assign(deck, actions, {
    changeKind: kind => state.kind.set(kind),
    like: item => greetListing(item.id),
  });
}
