# Ticked Watch

A one-tap event logger for the **Huawei Watch D2**: a much smaller sibling of [Ticked](https://ticked.ranzlappen.com/).

- **+ Log now** saves an event with the current time.
- **Label buttons** (Meds, Water, …) save an event with that label.
- **Tap an event** in the list to change its label or delete it (delete asks once more).
- **Older / Newest** pages through the log; the crown scrolls.
- **Swipe right** goes back, or closes the app from the home page.

Left out compared to Ticked: processes and checkpoints, free text, tags, colours, search, reminders and sync. The newest 200 events are kept on the watch; older ones drop off. Uninstalling the app deletes the log.

## Changing the labels

Edit [`entry/src/main/js/MainAbility/common/labels.js`](entry/src/main/js/MainAbility/common/labels.js) (up to 10 plain characters each). This can be done in the browser on GitHub.

## Why this is not part of the D2 Prototype app

Huawei classes the Watch D series as **Lite Wearable** ([official guide, Chinese](https://developer.huawei.com/consumer/cn/doc/lite-wearable-guides/lite-wearable-bpta-guide)). Those watches run small HML/CSS/JS apps (FA model, `config.json`), not ArkTS apps like the one in the repository root. The Watch D2 screen is 408×480 and rectangular.

Constraints that shape the code:

| Constraint | Consequence |
|---|---|
| JerryScript engine without regular expressions | One regex literal stops a page from loading. A unit test forbids them. |
| Very small JS heap (48 KB in the SDK's engine) | The log stays one string; only 10 rows at a time become objects. |
| `@system.storage` values are capped at 128 bytes | The log is a file, `internal://app/log.txt`. |
| No toast, no `router.push`, no dependable keyboard | The button confirms, pages use `router.replace`, labels are fixed. |
| Install error 47 if `compatibleSdkVersion` exceeds the firmware's API level | It is kept low in `build-profile.json5`. |

## Build

CI builds it on every PR: Actions → *Build D2 Prototype HAP* → artifact `ticked-watch-hap`. Locally:

```bash
cd ticked-watch && ./hvigorw assembleHap -p buildMode=debug --no-daemon
```

The logic in `common/eventlog.js` is covered by `npm test` in the repository root.

## Install

The built HAP is **unsigned** and must be signed before a watch accepts it:

1. In AppGallery Connect, register the watch's UDID and create a debug certificate and a debug profile for the bundle name `com.ranzlappen.tickedwatch`.
2. Sign. A Lite HAP contains a `.bin` that has to be signed **before** it is packed, and then the HAP itself is signed. DevEco Studio does both with a manual signing config; Huawei does not support automatic signing for these watches. The release workflow's signing step only signs the outer HAP, so it does not cover this app.
3. Install from a Huawei phone (Huawei's guide requires one running a version before HarmonyOS 5), with the watch paired in *Huawei Health*: copy the signed HAP to `/sdcard/haps/`, then pick it in the *DevEco Assistant* (应用调测助手) app.

## On-watch checklist

Not yet verified on a real Watch D2. After installing, check that:

1. the app opens and shows "0 today";
2. **+ Log now** briefly shows "Logged HH:MM" and the event appears with the right local time;
3. events are still there after closing and reopening the app;
4. relabel, delete, Older/Newest, crown scrolling and swipe right all work;
5. nothing is cut off at the rounded screen corners.
