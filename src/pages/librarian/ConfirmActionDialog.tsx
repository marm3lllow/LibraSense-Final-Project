import type { ReactNode } from 'react';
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

/* ========================================
   CONFIRMATION DIALOG PROPERTIES
======================================== */

interface ConfirmActionDialogProps {
    title: string;
    description: string;
    notice: string;
    confirmLabel: string;
    details?: ReactNode;

    variant: 'confirm' | 'return' | 'reject';

    onClose: () => void;

    onConfirm: () => {
        success: boolean;
        message?: string;
    };
}

/* ========================================
   REUSABLE CONFIRMATION DIALOG
======================================== */

export default function ConfirmActionDialog({

    title,
    description,
    details,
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

    /* ========================================
       OPEN DIALOG
    ======================================== */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

    }, []);

    /* ========================================
       CLOSE DIALOG
    ======================================== */

    function closeDialog() {

        dialogRef.current?.close();

    }

    /* ========================================
       CONFIRM ACTION
    ======================================== */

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

    /* ========================================
       DIALOG CONTENT
    ======================================== */

    return (

        <dialog
            ref={dialogRef}
            className={`cc-issue-dialog cc-confirm-dialog cc-confirm-${variant}`}
            aria-labelledby="cc-confirm-title"
            aria-describedby="cc-confirm-description"
            onClose={onClose}
        >

            <div className="cc-issue-form">

                {/* Dialog header */}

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

                {/* Title and description */}

                <div className="cc-issue-intro">

                    <h2 id="cc-confirm-title">

                        {title}

                    </h2>

                    <p id="cc-confirm-description">

                        {description}

                    </p>

                </div>

                {/* ========================================
                    STRUCTURED CONFIRMATION DETAILS
                ======================================== */}

                {details && (

                    <div className="cc-confirm-details">

                        {details}

                    </div>

                )}

                {/* Confirmation notice */}

                <div className="cc-issue-notice">

                    <Info size={17} />

                    <span>{notice}</span>

                </div>

                {/* Error message */}

                {error && (

                    <div
                        className="cc-issue-error"
                        role="alert"
                    >

                        <AlertCircle size={17} />

                        <span>{error}</span>

                    </div>

                )}

                {/* Dialog action buttons */}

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
