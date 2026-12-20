'use client'

import { Fragment, ReactNode } from 'react'
import { Dialog as HeadlessDialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react'
import { X } from 'lucide-react'

interface DialogProps {
    isOpen: boolean
    onClose: () => void
    title?: string
    children: ReactNode
    className?: string
}

export default function Dialog({ isOpen, onClose, title, children, className = '' }: DialogProps) {
    return (
        <Transition appear show={isOpen} as={Fragment}>
            <HeadlessDialog as="div" className="relative z-50" onClose={onClose}>
                <TransitionChild
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
                </TransitionChild>
                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-end justify-center p-0 text-center sm:items-center sm:p-4">
                        <TransitionChild
                            as={Fragment}
                            enter="ease-out duration-300"
                            enterFrom="opacity-0 translate-y-8 sm:translate-y-0 sm:scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="ease-in duration-200"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 translate-y-8 sm:translate-y-0 sm:scale-95"
                        >
                            <DialogPanel className={`w-full max-w-md transform overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 text-left align-middle shadow-xl transition-all border border-gray-100 ${className}`}>
                                <div className="flex justify-between items-center mb-4">
                                    {title && (
                                        <DialogTitle as="h3" className="text-lg font-bold leading-6 text-gray-900">
                                            {title}
                                        </DialogTitle>
                                    )}
                                    <button
                                        onClick={onClose}
                                        aria-label="Close"
                                        className="-mr-2 rounded-full p-2.5 sm:mr-0 sm:p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-900"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                                {children}
                            </DialogPanel>
                        </TransitionChild>
                    </div>
                </div>
            </HeadlessDialog>
        </Transition>
    )
}
