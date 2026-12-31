import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import AiSupportModal from '../components/session/AiSupportModal.jsx'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
    i18n: { language: 'vi', resolvedLanguage: 'vi' },
  }),
}))

vi.mock('../api/aiSupport', () => ({
  aiSupportApi: {
    getQuota: vi.fn(() => Promise.resolve({})),
    getHistory: vi.fn(() => Promise.resolve([])),
    ask: vi.fn(() => Promise.resolve({})),
  },
}))

describe('AiSupportModal', () => {
  it('renders closed without throwing (regression: stray `preset` dep crashed /session/result)', () => {
    const { container } = render(
      <AiSupportModal
        open={false}
        onClose={() => {}}
        exerciseCode="EX_246"
        exerciseName="Arm Circles & Shoulder Mobility Flow"
        formIssues={['SHOULDER']}
        accuracy={80}
        source="video"
        sets={[{ setNumber: 1, totalSeconds: 30, cleanSeconds: 24, formScore: 75 }]}
        formScore={75}
        issueStats={[{ key: 'shoulder', joint: 'SHOULDER', measured: 40, target: 90 }]}
      />,
    )
    expect(container).toBeTruthy()
  })

  it('renders open without throwing', () => {
    render(
      <AiSupportModal
        open
        onClose={() => {}}
        exerciseCode="EX_246"
        exerciseName="Arm Circles & Shoulder Mobility Flow"
        formIssues={[]}
        accuracy={null}
        source="camera"
        sets={[]}
        formScore={null}
        issueStats={[]}
      />,
    )
    expect(document.body.textContent).toContain('member:aiSupport.title')
  })
})
