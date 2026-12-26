import { useEffect, useRef } from 'react'

export interface ModalStackEntry {
  id: symbol
  onClose: () => void
  closeOnEscape: boolean
  closeOnBackspace: boolean
}

const modalStack: ModalStackEntry[] = []

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.isContentEditable) return true
  return Boolean(target.closest('[contenteditable="true"]'))
}

/**
 * Registers a modal/drawer in the global LIFO stack while open.
 * Ensures Escape and Backspace (outside editable fields) close the topmost modal first.
 */
export function useModalStack(
  isOpen: boolean,
  onClose: () => void,
  options?: { closeOnEscape?: boolean; closeOnBackspace?: boolean }
): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const closeOnEscape = options?.closeOnEscape ?? true
  const closeOnBackspace = options?.closeOnBackspace ?? true

  useEffect(() => {
    if (!isOpen) return

    const id = Symbol('modal')
    const entry: ModalStackEntry = {
      id,
      onClose: () => onCloseRef.current(),
      closeOnEscape,
      closeOnBackspace,
    }
    modalStack.push(entry)

    return () => {
      const idx = modalStack.findIndex((item) => item.id === id)
      if (idx !== -1) {
        modalStack.splice(idx, 1)
      }
    }
  }, [isOpen, closeOnEscape, closeOnBackspace])
}

/**
 * Handles global Escape and Backspace keys against the active modal stack.
 * Returns true if an active modal handled the key event.
 */
export function handleGlobalModalKeyDown(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || modalStack.length === 0) return false

  if (e.key === 'Escape') {
    for (let i = modalStack.length - 1; i >= 0; i--) {
      const entry = modalStack[i]
      if (entry.closeOnEscape) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation?.()
        entry.onClose()
        return true
      }
    }
    return false
  }

  if (e.key === 'Backspace') {
    if (isEditableElement(e.target)) return false
    for (let i = modalStack.length - 1; i >= 0; i--) {
      const entry = modalStack[i]
      if (entry.closeOnBackspace) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation?.()
        entry.onClose()
        return true
      }
    }
    return false
  }

  return false
}
