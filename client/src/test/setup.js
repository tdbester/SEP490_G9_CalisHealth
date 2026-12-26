import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Modal.jsx uses react-i18next for the close button aria-label.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}))
