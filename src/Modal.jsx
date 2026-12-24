import React, { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { localeFromPath, translatePublicDom, translatePublicMutations } from './lib/i18n.js'

let openModalCount = 0
let modalPreviousOverflow = ''

// `footer` holds the buttons that finish the task. They sit outside the part
// that scrolls, so they are on screen at every window size.
export default function Modal({ open, onClose, title, children, footer = null, className = '' }) {
  const titleId = React.useId()
  const dialogRef = useRef(null)
  const panelRef = useRef(null)
  const bodyRef = useRef(null)
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => { onCloseRef.current = onClose }, [onClose])
  useLayoutEffect(() => {
    if (!open) return undefined
    const dialog = dialogRef.current
    const opener = document.activeElement
    // Native modal dialogs put background content (including older dialogs)
    // outside the active focus scope and expose this state to assistive tools.
    dialog.showModal()
    panelRef.current.scrollTop = 0
    if (bodyRef.current) bodyRef.current.scrollTop = 0
    if (openModalCount++ === 0) {
      modalPreviousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    return () => {
      dialog.close()
      if (--openModalCount === 0) document.body.style.overflow = modalPreviousOverflow
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open])
  const locale = localeFromPath(window.location.pathname)
  useLayoutEffect(() => {
    if (!open || !['es', 'nl'].includes(locale)) return undefined
    const root = dialogRef.current
    const options = { childList: true, subtree: true, characterData: true }
    const observer = new MutationObserver(mutations => {
      observer.disconnect()
      translatePublicMutations(root, mutations, locale)
      observer.observe(root, options)
    })
    translatePublicDom(root, locale)
    observer.observe(root, options)
    return () => observer.disconnect()
  }, [open, locale])
  if (!open) return null
  const trapTab = event => {
    if (event.key !== 'Tab') return
    const items = [...panelRef.current.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
      .filter(item => !item.disabled && item.tabIndex >= 0 && item.getClientRects().length)
    const first = items[0] || panelRef.current
    const last = items.at(-1) || first
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      event.preventDefault(); last.focus()
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panelRef.current)) {
      event.preventDefault(); first.focus()
    }
  }
  return createPortal(
    <dialog ref={dialogRef} className="modal-backdrop fixed inset-0 z-50 bg-black/65 p-4 backdrop-blur-sm" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', margin: 0, border: 0 }} aria-modal="true" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onCloseRef.current() }} onMouseDown={event => { if (event.target === event.currentTarget) onCloseRef.current() }} onKeyDown={trapTab}>
      <div className="flex min-h-full items-center justify-center" onMouseDown={event => { if (event.target === event.currentTarget) onCloseRef.current() }}>
        <div ref={panelRef} tabIndex={-1} className={['modal-panel max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl border border-border bg-card p-6 text-foreground shadow-xl', footer && 'has-footer', className].filter(Boolean).join(' ')} onMouseDown={event => event.stopPropagation()}>
          <div className="modal-header mb-6 flex items-start justify-between gap-4">
            <div id={titleId} className="text-lg font-semibold leading-none">{title}</div>
            <button type="button" aria-label="Close" className="-mr-1 -mt-1 rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" onClick={onClose}><X className="h-4 w-4" /></button>
          </div>
          {footer ? <>
            <div ref={bodyRef} className="modal-body">{children}</div>
            <div className="modal-footer">{footer}</div>
          </> : children}
        </div>
      </div>
    </dialog>, document.body,
  )
}
