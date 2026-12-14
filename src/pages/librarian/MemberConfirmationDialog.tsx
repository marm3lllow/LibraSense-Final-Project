import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';

interface MemberConfirmationDialogProps {
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => string | null;
    onClose: () => void;
}

export default function MemberConfirmationDialog({
    title, message, confirmLabel, danger = false,
    onConfirm, onClose
}: MemberConfirmationDialogProps) {

    const dialogRef = useRef<HTMLDialogElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
            cancelRef.current?.focus();
        }
    }, []);

    function handleConfirm() {
        try {
            const result = onConfirm();

            if (result) {
                setError(result);
                return;
            }

            onClose();

        } catch {
            setError('Unable to complete this action.');
        }
    }

    return (
        <dialog ref={dialogRef}
            className="mm-confirm-dialog"
            aria-labelledby="mm-confirm-title"
            aria-describedby="mm-confirm-message"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}>

            <div className="mm-confirm-content">

                <button type="button"
                    className="mm-confirm-close"
                    aria-label="Close confirmation"
                    onClick={onClose}>
                    <X size={20} />
                </button>

                <div className={`mm-confirm-icon ${danger ? 'danger' : 'positive'}`}>
                    {danger
                        ? <AlertTriangle size={28} />
                        : <CheckCircle size={28} />}
                </div>

                <h3 id="mm-confirm-title">{title}</h3>
                <p id="mm-confirm-message">{message}</p>

                {error && (
                    <p className="account-message error" role="alert">
                        {error}
                    </p>
                )}

                <div className="mm-confirm-actions">

                    <button ref={cancelRef} type="button"
                        className="mm-cancel-button"
                        onClick={onClose}>
                        Cancel
                    </button>

                    <button type="button"
                        className={`mm-confirm-button ${danger ? 'danger' : 'positive'}`}
                        onClick={handleConfirm}>
                        {confirmLabel}
                    </button>

                </div>
            </div>
        </dialog>
    );
}