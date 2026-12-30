import React, { useEffect, useRef } from 'react';
import { useEscape } from '../../hooks/useEscape';
import './Modal.css';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'small' | 'medium' | 'large' | 'fullscreen';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'medium'
}) => {
  const contentRef = useRef<HTMLDivElement>(null);

  useEscape(onClose, isOpen);

  /*
   * Take the focus on opening, so the keyboard is in the window rather than behind it. A field
   * inside that has already taken the focus keeps it.
   */
  useEffect(() => {
    if (!isOpen) return;
    const content = contentRef.current;
    if (content && !content.contains(document.activeElement)) content.focus({ preventScroll: true });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        ref={contentRef}
        className={`modal-content modal-content--${size}`}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {title && (
          <div className="modal-header">
            <h2 className="modal-title">{title}</h2>
            <button className="modal-close" aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </div>
        )}
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );
};
