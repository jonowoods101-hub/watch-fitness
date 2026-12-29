# Build brief: native iPhone version of My Fitness

The files in the root (`index.html`, `app.js`, `app.css`, `health.js`) are a finished, live web app. Don't change them.
Build a native SwiftUI version of the same app in `ios/`. The web app is the reference for behaviour and wording:

| Read | For |
|---|---|
| `app.js` | Screens, plan templates (`START`, `SLOT`), exercises (`LIFTS`), run sizes (`runSize`), advice rules (`advice`), usual range (`usual`), example data (`exampleData`) |
| `health.js`, `test.mjs` | How sleep, naps, steps and workouts are worked out from Apple Health records |
| `app.css` | Subject colours, light and dark |

## Build in this order, showing a preview after each step
1. **Today** with example data: date and title, two rings (training done this week, sleep against 7 hours), the seven-day strip, today's workout, "How do you feel?", and tiles for sleep, steps, HRV and resting heart rate.
2. **Tab bar and other screens**: Training, Sleep, Food (only when turned on), You.
3. **First-run setup**: goal, days a week, gym or home, log food. Then save everything on the device.
4. **HealthKit**, last, behind a protocol such as `HealthSource`, with `ExampleHealthSource` as the default in previews. The preview has no Apple Health data, so never let the app depend on it to launch.

## Look
- Feel like an Apple app. Use system components first: `TabView`, `NavigationStack`, `Form`, `Toggle`, segmented `Picker`, SF Symbols, Dynamic Type.
- Use real Liquid Glass (`glassEffect`, glass button styles) for floating controls only. Keep cards clear and readable. If the preview doesn't support it, fall back to `.ultraThinMaterial` behind an availability check.
- Number first, then the usual range, then a small chart. One colour per subject: sleep blue, heart aqua, training orange, food yellow, body violet. A soft colour wash behind each screen.
- Support light, dark, large text, VoiceOver, Reduce Motion and Reduce Transparency.

## Rules
- Health data stays on the device. No accounts, analytics, network calls or third-party packages. Read-only HealthKit access, only for the types used.
- Never put real health data in this repository, a prompt, a test or a preview. Use the made-up example data and label it "Example data, not yours".
- Food and weight are off until turned on. No weight-loss prompts, calorie advice, streaks or guilt.
- Being sick or in pain always beats the plan. This isn't medical advice.
- Say when a number is an estimate or missing. Sleep counts overlapping records once. Naps are separate from the night. Steps use one device's count, never the sum (with HealthKit, use `HKStatisticsQuery`, which already handles this).
- Plain Australian English, metric, short sentences.
- Keep the calculations in plain Swift with no SwiftUI imports, and test them with the same cases as `test.mjs`.
- If the preview doesn't support something, say so plainly and use the closest supported option. Don't claim a feature works unless you've run it.
