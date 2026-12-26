import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Modal from '../components/Modal.jsx'

describe('Modal (popup close fixes)', () => {
  it('renders in a portal and calls onClose for Escape, close button and backdrop', () => {
    const onClose = vi.fn()
    render(
      <Modal title="Adjust difficulty" onClose={onClose}>
        <p>Modal body</p>
      </Modal>,
    )

    expect(screen.getByRole('dialog', { name: 'Adjust difficulty' })).toBeInTheDocument()
    expect(screen.getByText('Modal body')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'common.ui.closeAria' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'common.ui.closeAria' }))
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)

    const backdrop = document.querySelector('.mdl-backdrop')
    fireEvent.mouseDown(backdrop)
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})
