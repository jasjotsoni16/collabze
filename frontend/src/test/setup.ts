import '@testing-library/jest-dom/vitest'

// jsdom has no layout engine; React Router's ScrollRestoration calls scrollTo on navigation.
window.scrollTo = () => {}

// Radix popovers measure their trigger, and cmdk scrolls the active option into view; jsdom has neither.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView ??= () => {}
