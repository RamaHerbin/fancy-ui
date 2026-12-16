import { useCallback, useRef, useState } from "react";

/**
 * The React shape of a Svelte `$bindable` prop: controlled when `value` is given,
 * otherwise held internally from `defaultValue`. The setter skips a write that changes
 * nothing, so `onChange` fires once per real change, however it happened.
 */
export function useControllable<T>(
	value: T | undefined,
	defaultValue: T,
	onChange?: (next: T) => void
): [T, (next: T) => boolean] {
	const [inner, setInner] = useState<T>(defaultValue);
	const controlled = value !== undefined;
	const current = controlled ? (value as T) : inner;

	// The latest value as seen by event handlers that run before the next render.
	const currentRef = useRef(current);
	currentRef.current = current;
	const controlledRef = useRef(controlled);
	controlledRef.current = controlled;
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;

	/** Returns whether the value changed. */
	const set = useCallback((next: T): boolean => {
		if (Object.is(currentRef.current, next)) return false;
		if (!controlledRef.current) {
			currentRef.current = next;
			setInner(next);
		}
		onChangeRef.current?.(next);
		return true;
	}, []);

	return [current, set];
}
