# Interface design

The product is a restaurant assistant, so the interface is set like a printed menu rather
than a generic chat or dashboard: serif dish names, dotted leaders to the price, hairline
rules between dishes, and very few boxes.

## Tokens

Defined once in [`frontend/src/index.css`](../frontend/src/index.css).

| Token | Use |
| --- | --- |
| `pine` | header, primary action, the diner's own messages |
| `saffron` | brand name and the current section only |
| `paper`, `card` | page and sheet surfaces |
| `ink`, `muted` | text and secondary text |
| `ember` | spice level and focus outline |
| `alert` | allergens that rule a dish out, safety notices, errors |
| `herb` | reasons a dish suits the diner |
| `notice` | something waiting for the diner's answer |
| Fraunces, Figtree | dish names and headings; everything else |
| 6 px, 10 px | radius of controls and of panels; nothing is pill-shaped |

## Arabic

Choosing Arabic sets `dir="rtl"` on the page; spacing and borders use start and end rather
than left and right, arrows mirror, and Arabic text falls through to Noto Naskh Arabic for
headings and IBM Plex Sans Arabic for body text. Prices use Western digits in both languages.

## Phones

Below 768 px the layout changes rather than shrinks:

- A single 48 px top bar holds the name, the language switch and, in the conversation,
  buttons for past conversations and a new one. Sections move to a bottom tab bar with
  icons and labels.
- Past conversations open as a sheet from the bottom instead of a side panel.
- The tab bar steps aside while the message box has focus, and the app sizes itself to the
  visible viewport, so the keyboard does not cover the box (`interactive-widget` for Chrome,
  `visualViewport` for Safari).
- The message box grows to about five lines; Enter sends, Shift+Enter adds a line.
- A dish shows name, price, description, spice, diets, allergens and its main reason.
  Ingredients and further reasons open with **Details**. Allergens are never folded away.
- On the preferences page the change history starts folded, with its count shown, and the
  account controls (language, sign out) sit at the bottom.
- Only the conversation or menu scrolls; the page itself never does. The menu's course bar
  stays at the top while scrolling.

No dish photography: the dishes are fictional, and stock photos would misrepresent them.

## Order

- Each dish has one filled **Add** button; it changes to "Added · n" and is disabled when the
  dish is unavailable. **Save as favourite** moved into Details to keep one primary action.
- Once something is added, a pine bar above the tab bar (at the foot of the view on desktop)
  shows the count and total with **Review**.
- Review opens as a bottom sheet on phones and a centred dialog from 768 px. Quantity
  buttons are 44 px. A dish that conflicts with the diner's record shows the reason in
  `alert`, and **Confirm** stays disabled until the diner ticks an acknowledgement; an
  unavailable dish must be removed first.
- The confirmation states that it is a demonstration in both the review and the result.

Desktop was compared with the previous build at 1440 and 1920 px: header, navigation, side
panels, headings and the composer are at the same positions; only the dish footer changed.

## Rules

- One primary button in a view. Others are outlined or plain text actions.
- Allergen text is larger and darker than other dish details.
- Colour never carries meaning alone: warnings have an icon and words.
- Controls are at least 44 px tall on touch screens; form fields use 16 px text so iOS does
  not zoom.
- Each section has its own address, so back and bookmarks work.
- Motion is limited to the loading indicator and respects reduced-motion settings.

## How it was reviewed

- UI UX Pro Max supplied the design checklist. Its suggested direction (red, bold block layout, enterprise landing page) was
  rejected as wrong for this product; the existing identity was kept and tightened.
- Impeccable's critique and polish guidance was applied by hand. Its automated detector was
  not run.
- [Vercel's Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines)
  were used as a separate checklist. Two were not followed on purpose: headings and buttons
  stay in sentence case, and the assistant speaks in the first person.

## Not done

No dark theme, no dish photography (the dishes are fictional), and no automated visual or
accessibility tests.
