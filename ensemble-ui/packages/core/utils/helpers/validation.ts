import type { Alert, Validation, ValidationResult } from './types';

/** Evaluate text rules in order; a custom message is returned to the component. */
export function validateText(value: string, rules?: Validation): boolean | string {
    if (!rules) return true;
    if (rules.required && !value.trim()) return false;
    if (rules.minLength && value.length < rules.minLength) return false;
    if (rules.maxLength && value.length > rules.maxLength) return false;
    if (rules.pattern) {
        // Global and sticky regexes carry lastIndex between calls. Start at
        // index zero without mutating the consumer's RegExp.
        const pattern = rules.pattern.global || rules.pattern.sticky
            ? new RegExp(rules.pattern.source, rules.pattern.flags)
            : rules.pattern;
        if (!pattern.test(value)) return false;
    }
    return rules.custom ? rules.custom(value) : true;
}

/** Normalize the existing boolean/message contract without changing rule behavior. */
export function evaluateTextValidation(value: string, rules?: Validation): ValidationResult {
    const result = validateText(value, rules);
    if (typeof result === 'string') return { valid: false, message: result };
    return result ? { valid: true } : { valid: false };
}

/** Resolve presentation separately from rules and consumer configuration. */
export function resolveValidationAlert(
    result: ValidationResult,
    alert: Alert,
    invalid: boolean,
    errorMessage: string | undefined,
    showLocal: boolean,
): Alert | undefined {
    if (invalid || (showLocal && !result.valid)) {
        return {
            type: 'danger',
            message: errorMessage ?? (!result.valid && showLocal ? result.message : undefined)
                ?? (alert?.type === 'danger' ? alert.message : "There's an error!"),
        };
    }
    return showLocal && result.valid && alert?.type === 'success' ? alert : undefined;
}
