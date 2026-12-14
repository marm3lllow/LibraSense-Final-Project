
import { useEffect, useRef, useState } from 'react';

import {
    CalendarCheck,
    CheckCircle,
    XCircle,
    X,
    Info,
    AlertCircle
} from 'lucide-react';

import '../../styles/books-circulation.css';

interface ConfirmActionDialogProps {
    title: string;
    description: string;
    notice: string;
    confirmLabel: string;

    variant: 'confirm' | 'return' | 'reject';

    onClose: () => void;

    onConfirm: () => {
        success: boolean;
        message?: string;
    };
}

export default function ConfirmActionDialog({

    title,
    description,
    notice,
    confirmLabel,
    variant,
    onClose,
    onConfirm

}: ConfirmActionDialogProps) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const [error, setError] = useState('');

    const Icon =
        variant === 'return'
            ? CheckCircle
            : variant === 'reject'
                ? XCircle
                : CalendarCheck;

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

    }, []);

    function closeDialog() {
        dialogRef.current?.close();
    }

    function handleConfirm() {

        setError('');

        const result = onConfirm();

        if (!result.success) {

            setError(
                result.message ??
                'Unable to complete this action.'
            );

            return;
        }

        closeDialog();
    }

    return (

        <dialog
            ref={dialogRef}
            className={`cc-issue-dialog cc-confirm-dialog cc-confirm-${variant}`}
            aria-labelledby="cc-confirm-title"
            aria-describedby="cc-confirm-description"
            onClose={onClose}
        >

            <div className="cc-issue-form">

                <div className="cc-issue-header">

                    <div className="cc-issue-icon">
                        <Icon size={23} />
                    </div>

                    <button
                        type="button"
                        className="cc-issue-close"
                        aria-label="Close confirmation"
                        onClick={closeDialog}
                    >
                        <X size={19} />
                    </button>

                </div>

                <div className="cc-issue-intro">

                    <h2 id="cc-confirm-title">
                        {title}
                    </h2>

                    <p id="cc-confirm-description">
                        {description}
                    </p>

                </div>

                <div className="cc-issue-notice">

                    <Info size={17} />

                    <span>{notice}</span>

                </div>

                {error && (

                    <div
                        className="cc-issue-error"
                        role="alert"
                    >

                        <AlertCircle size={17} />

                        <span>{error}</span>

                    </div>

                )}

                <div className="cc-issue-actions">

                    <button
                        type="button"
                        className="lu-outline-button"
                        onClick={closeDialog}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="lu-primary-button cc-confirm-button"
                        onClick={handleConfirm}
                    >

                        <Icon size={16} />

                        {confirmLabel}

                    </button>

                </div>

            </div>

        </dialog>
    );
}
