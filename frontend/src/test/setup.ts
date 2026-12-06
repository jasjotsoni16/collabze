import '@testing-library/jest-dom/vitest'

// jsdom has no layout engine; React Router's ScrollRestoration calls scrollTo on navigation.
window.scrollTo = () => {}
