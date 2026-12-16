# SmokedMenu

A menu in smoked night glass that grows from its trigger on any side. Trigger and menu are one piece of glass joined by a neck, as in [SmokedPopover](../smoked-popover/README.md); each submenu is its own piece of glass that pours out of the row that opens it. The active item is a raised glass lens holding a soft light in the menu's hue (rose under a destructive item), sliding between rows. Items, checkbox and radio items, labels, groups, separators and shortcut text.

Part of the smoked-glass family; draws through the shared WebGL2 engine. Inspired by the menu of a glass UI kit (credited in the registry). Keyboard and roles follow the WAI-ARIA menu button pattern, on the same menu-focus helper as DropdownMenu.

## Usage

```svelte
<script lang="ts">
	import {
		SmokedMenu,
		SmokedMenuTrigger,
		SmokedMenuContent,
		SmokedMenuItem,
		SmokedMenuCheckboxItem,
		SmokedMenuSeparator,
		SmokedMenuSub,
		SmokedMenuSubTrigger,
		SmokedMenuSubContent,
	} from "fancy-ui-svelte";

	let grid = $state(true);
</script>

<SmokedMenu>
	<SmokedMenuTrigger>File</SmokedMenuTrigger>
	<SmokedMenuContent>
		<SmokedMenuItem shortcut="⌘N" onSelect={() => create()}>New board</SmokedMenuItem>
		<SmokedMenuSub>
			<SmokedMenuSubTrigger>Open recent</SmokedMenuSubTrigger>
			<SmokedMenuSubContent>
				<SmokedMenuItem onSelect={() => open("night")}>Night glass</SmokedMenuItem>
			</SmokedMenuSubContent>
		</SmokedMenuSub>
		<SmokedMenuSeparator />
		<SmokedMenuCheckboxItem bind:checked={grid}>Grid</SmokedMenuCheckboxItem>
		<SmokedMenuItem variant="destructive" onSelect={() => remove()}>Delete</SmokedMenuItem>
	</SmokedMenuContent>
</SmokedMenu>
```

## Props

### SmokedMenu

| Prop           | Type                                     | Default    | Description                                                                     |
| -------------- | ---------------------------------------- | ---------- | ------------------------------------------------------------------------------- |
| `open`         | `boolean`                                | `false`    | Bindable                                                                        |
| `onOpenChange` | `(open: boolean) => void`                | —          | Called on every change                                                          |
| `side`         | `"top" \| "bottom" \| "left" \| "right"` | `"bottom"` | Flips to the opposite side when only that one has room                          |
| `align`        | `"start" \| "center" \| "end"`           | `"start"`  | Physical (start is left or top); changes when the menu would leave the viewport |
| `offset`       | `number`                                 | `8`        | Gap between trigger and menu, px; the neck crosses it                           |
| `loop`         | `boolean`                                | `true`     | Arrow keys wrap at the ends                                                     |
| `glow`         | `string`                                 | `"violet"` | Light under the active item and press colour, at every level                    |
| `backdrop`     | `GlassBackdrop`                          | `"none"`   | What the glass shows through, at every level                                    |
| `tone`         | `"auto" \| "night" \| "day"`             | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass        |
| `class`        | `string`                                 | `""`       | Classes on the root, which holds the trigger's place                            |
| `ref`          | `HTMLDivElement`                         | —          | Bindable root                                                                   |

### Parts

| Component                | Props                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `SmokedMenuTrigger`      | `disabled`, `class`, `ref` (bindable), native button attributes                                                          |
| `SmokedMenuContent`      | `label` (else named by the trigger), `class` (width: default `w-max`, at least 12rem), `ref`                             |
| `SmokedMenuItem`         | `onSelect`, `disabled`, `variant` (`"default"` \| `"destructive"`), `shortcut`, `closeOnSelect` (`true`), `icon` snippet |
| `SmokedMenuCheckboxItem` | `checked` (bindable), `onCheckedChange`, `disabled`, `shortcut`, `closeOnSelect` (`false`)                               |
| `SmokedMenuRadioGroup`   | `value` (bindable), `onValueChange`, `label`                                                                             |
| `SmokedMenuRadioItem`    | `value` (required), `disabled`, `shortcut`, `closeOnSelect` (`false`)                                                    |
| `SmokedMenuGroup`        | `label`                                                                                                                  |
| `SmokedMenuLabel`        | a visible heading, never focusable                                                                                       |
| `SmokedMenuSeparator`    | `class`                                                                                                                  |
| `SmokedMenuSub`          | wraps one `SmokedMenuSubTrigger` and one `SmokedMenuSubContent`                                                          |
| `SmokedMenuSubTrigger`   | `disabled`, `icon` snippet                                                                                               |
| `SmokedMenuSubContent`   | `class`, `ref`                                                                                                           |

Shortcut text is display only: no key is bound.

## Roles and markup

```html
<div class="fancy-smoked-menu" data-state="open">
	<div data-glass-host data-side="bottom" data-mounted data-glass="on">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<button id="…-trigger" aria-haspopup="menu" aria-expanded="true" aria-controls="…-content">
			File
		</button>
		<div
			id="…-content"
			role="menu"
			aria-labelledby="…-trigger"
			aria-orientation="vertical"
			data-state="open"
		>
			<button role="menuitem" tabindex="-1" data-variant="default">
				… <kbd dir="ltr" aria-hidden="true">⌘N</kbd>
			</button>
			<button role="menuitem" aria-haspopup="menu" aria-expanded="true" aria-controls="…">
				Open recent
			</button>
			<div class="fancy-smoked-menu-sub-frame">
				<div class="fancy-smoked-menu-sub-host" data-glass-host data-side="right" data-glass="on">
					<canvas aria-hidden="true" data-glass-canvas></canvas>
					<div role="menu" aria-labelledby="…">…</div>
				</div>
			</div>
			<div role="separator"></div>
			<button role="menuitemcheckbox" aria-checked="true" data-state="checked">Grid</button>
			<div role="group" aria-label="Zoom">
				<button role="menuitemradio" aria-checked="false">…</button>
			</div>
		</div>
	</div>
</div>
```

## Keyboard

- On the trigger: Enter, Space or ArrowDown open the menu on its first item; ArrowUp on its last.
- In a menu: ArrowDown / ArrowUp move (skipping disabled items, wrapping with `loop`), Home / End (and PageUp / PageDown) jump to the ends, typing a character jumps to the next item that starts with it.
- Enter or Space choose the focused item. A plain item closes the menu; checkbox and radio items keep it open unless `closeOnSelect`.
- ArrowRight on a submenu row opens it and focuses its first item; ArrowLeft in a submenu closes it and returns to its row. In a right-to-left menu the two are swapped.
- Escape closes one level at a time; the root returns focus to the trigger. Tab closes the whole menu and lets focus move on.
- The pointer moves real focus: hovering a row makes it the active item. A submenu opens after 150 ms on its row and closes 200 ms after the pointer leaves both.

## Stacking: the menu is not portalled

The menu stays inside its glass host to be one piece of glass with the trigger, and each submenu is rendered inside its parent panel. While the menu is in the DOM the host is lifted out of the flow with `z-index: 40` in the root's stacking context. Consequences:

- An ancestor with `overflow: hidden` (or `clip`, or a scroll container) clips the menu and its submenus. Leave room for them.
- A later sibling with a higher stacking context paints over the menu: lift the wrapper (`class="relative z-50"` on the root, or a higher `z-index` on an ancestor).
- Menu panels do not scroll (a submenu inside a scrolling panel would be clipped): keep long lists in a submenu or a SmokedSearch.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, trigger and panels are CSS glass and the active item a soft violet pill.
- With `prefers-reduced-motion: reduce` menus appear and leave at once and the lens jumps between rows.
- In forced-colours mode the canvases are hidden; the active item uses `Highlight`.

## Implementation notes

- Root view: trigger, neck and panel bodies (laid out by `smoked-popover-core.ts`, so this component depends on smoked-popover) plus a `lens` under the active item with the engine's held `light`. Up to 4 shapes.
- Submenu view: a panel body that pours from a 2 px thread on the edge facing its row, level with the row's middle, plus its own lens. Placement (reading side, flip, slide up near the bottom of the viewport) is `smokedMenuSubPlace` in `smoked-menu-core.ts`.
- Each level answers only for the key events of its own panel (a submenu's keys bubble through its parent's panel in the DOM).
- No CSS ring is drawn on a focused item while the glass is on: the lens and its rim are the focus indicator. The CSS fallback draws its own.
