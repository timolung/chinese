# Mobile design checklist

Use this for new screens, features and CSS changes.

- Check 320 and 393 px in light and dark. Open the screen at its normal entry point with real-length Chinese, pinyin and English. Check empty, active and completed states where they apply.
- Give standalone controls a hit area of at least 44 × 44 CSS px. Leave at least 8 px between neighboring buttons. Keep inline word taps within the text.
- Leave 24 px above the phone's bottom safe area for pinned actions. Use `pb-thumb` and reserve room for the bar so the last content remains reachable.
- Keep the page stationary during games and flashcards. Fit the prompt and actions on screen. Give long explanations their own scroll region and let readers, lists and recaps scroll normally.
- Nothing flashes: a right answer is one soft pulse, and a steady beat keeps its own clock. Stay well under three flashes a second, also when answering fast.
- Open sheets above page controls and the safe area. Use an opaque surface, a clear close control and a scrollable panel for long content. Check that opening and closing the sheet keeps the card or paragraph in place.
- Test with taps and the software keyboard. Make important actions visible without hovering, keep focus visible and use the shared colors from `src/theme/colors.css`.
- Write for a phone: "tap", not "click"; "swipe" or "slide", not "drag" or "scroll down".
