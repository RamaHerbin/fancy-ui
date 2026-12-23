/// <reference types="@webgpu/types" />
/**
 * One GPU device for several HDR canvases. The footer has two (the wordmark
 * and the light on its top edge): sharing keeps the landing page at two
 * devices, the hero's and the footer's.
 */
export interface DeviceHold {
	readonly device: GPUDevice;
	/** Lets go; the last holder ends the device. */
	release(): void;
}

const shared = new Map<string, { device: Promise<GPUDevice | null>; holders: number }>();

async function open(): Promise<GPUDevice | null> {
	try {
		const device = await (await navigator.gpu?.requestAdapter())?.requestDevice();
		// A late validation or memory error ends the device, and with it its
		// layers, instead of reaching the console on every frame.
		device?.addEventListener("uncapturederror", (event) => {
			event.preventDefault();
			device.destroy();
		});
		return device ?? null;
	} catch {
		return null;
	}
}

/**
 * A device of its own, or the one shared under `name`. Null when WebGPU is
 * refused; never throws.
 */
export async function holdDevice(name?: string): Promise<DeviceHold | null> {
	let entry = name === undefined ? undefined : shared.get(name);
	if (!entry) {
		entry = { device: open(), holders: 0 };
		if (name !== undefined) shared.set(name, entry);
	}
	const mine = entry;
	mine.holders++;
	const forget = () => {
		if (name !== undefined && shared.get(name) === mine) shared.delete(name);
	};
	const device = await mine.device;
	if (!device) {
		forget();
		return null;
	}
	// Whoever starts again after a loss gets a new device.
	void device.lost.then(forget);
	let held = true;
	return {
		device,
		release() {
			if (!held) return;
			held = false;
			if (--mine.holders) return;
			forget();
			device.destroy();
		},
	};
}
