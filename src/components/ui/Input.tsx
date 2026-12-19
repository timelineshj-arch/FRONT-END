import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    { label, error, hint, leftIcon, id, className = "", ...props },
    ref
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
          >
            {label}
            {props.required && (
              <span className="ml-0.5 text-rose-600" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className={`block w-full rounded-md border bg-white py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] disabled:bg-slate-50 disabled:text-slate-500 ${
              leftIcon ? "pl-9 pr-3" : "px-3"
            } ${
              error
                ? "border-rose-500 focus:outline-rose-500"
                : "border-slate-300 hover:border-slate-400"
            } ${className}`}
            {...props}
          />
        </div>
        {error ? (
          <p id={`${inputId}-error`} className="mt-1 text-xs text-rose-600">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  }
);
