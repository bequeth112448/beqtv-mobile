#!/usr/bin/env node
/**
 * Patches expo-android-glass-view for BeqTV:
 * 1. Keeps the selected tab indicator rendered with the exact same clear refracting
 *    AGSL liquid-glass frame at rest as when pressed/dragged (no dull gray resting pill).
 * 2. Prevents the droplet and bar from swelling or dragging outside the bar bounds
 *    (PRESSED_SCALE = 1.0f, barSwellDp = 0f, clip = true, strict inner-bounds clamp).
 * 3. Lets GlassBackdropSource skip display-list capture completely when sourceName is empty
 *    (zero GPU/capture overhead when the user turns off Liquid Glass in Settings).
 */
const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const pkgDir = path.join(rootDir, "node_modules", "expo-android-glass-view");

function applyGlassTabsPatch() {
  if (!fs.existsSync(pkgDir)) {
    console.log("[patch-glass-tabs] expo-android-glass-view not installed yet; skipping.");
    return;
  }

const MARKER = "// BEQTV_LIQUID_GLASS_PATCH_V1";

function replaceExact(content, target, replacement, label) {
  if (!content.includes(target)) {
    throw new Error(`[patch-glass-tabs] Expected snippet not found for: ${label}`);
  }
  return content.replace(target, replacement);
}

// 1. Patch AndroidGlassTabs.kt
const tabsKtPath = path.join(
  pkgDir,
  "android/src/main/java/expo/modules/androidglassview/AndroidGlassTabs.kt"
);
let tabsKt = fs.readFileSync(tabsKtPath, "utf8");
if (!tabsKt.includes(MARKER)) {
  tabsKt = replaceExact(
    tabsKt,
    `  /** How much wider the bar grows while the droplet is pressed, in dp. */
  protected open val barSwellDp: Float get() = 16f
  /** The droplet's surface by press progress (0..1). */
  protected open fun dropletFill(progress: Float): Int {
    // LiquidBottomTabs' droplet surface: black (dark theme: white) 10% at rest, 3% while pressed.
    val alpha = (255 * (0.10f * (1f - progress) + 0.03f * progress)).roundToInt().coerceIn(0, 255)
    return (alpha shl 24) or (effectiveTheme.droplet and 0xFFFFFF)
  }`,
    `  ${MARKER}
  /** Keep bar width fixed so the dock never expands past screen bounds while pressed. */
  protected open val barSwellDp: Float get() = 0f
  /** Always keep the crystal-clear pressed droplet fill (3%) instead of a dull gray pill at rest. */
  protected open fun dropletFill(progress: Float): Int {
    val alpha = (255 * 0.03f).roundToInt().coerceIn(0, 255)
    return (alpha shl 24) or (effectiveTheme.droplet and 0xFFFFFF)
  }`,
    "AndroidGlassTabs.kt barSwellDp & dropletFill"
  );

  tabsKt = replaceExact(
    tabsKt,
    `  init {
    clip = false // the pressed droplet swells past the bar
    isClickable = true
  }`,
    `  init {
    clip = true // keep the droplet strictly inside the bar bounds
    isClickable = true
  }`,
    "AndroidGlassTabs.kt init clip"
  );

  tabsKt = replaceExact(
    tabsKt,
    `    val progress = pressProgress.value
    val stretch = velocity.value / 10f
    val sx = scaleXSpring.value / (1f - (stretch * 0.75f).coerceIn(-0.2f, 0.2f))
    val sy = scaleYSpring.value * (1f - (stretch * 0.25f).coerceIn(-0.2f, 0.2f))
    val w = tabWidth
    val h = height - padding * 2f
    val cx = dropletCenterX()
    val cy = height / 2f
    dropletRect.set(cx - w * sx / 2f, cy - h * sy / 2f, cx + w * sx / 2f, cy + h * sy / 2f)
    val r = dropletRect.height() / 2f`,
    `    val progress = pressProgress.value
    val stretch = (velocity.value / 10f).coerceIn(-1f, 1f)
    val rawSx = (scaleXSpring.value / (1f - (stretch * 0.35f).coerceIn(-0.08f, 0.08f))).coerceIn(0.94f, 1.08f)
    val rawSy = (scaleYSpring.value * (1f - (stretch * 0.15f).coerceIn(-0.05f, 0.05f))).coerceIn(0.94f, 1.0f)
    val w = tabWidth
    val h = (height - padding * 2f).coerceAtLeast(1f)
    val maxW = (width - padding * 2f).coerceAtLeast(1f)
    val effW = (w * rawSx).coerceAtMost(maxW)
    val effH = (h * rawSy).coerceAtMost(h)
    val minCx = padding + effW / 2f
    val maxCx = width - padding - effW / 2f
    val cx = if (minCx <= maxCx) dropletCenterX().coerceIn(minCx, maxCx) else width / 2f
    val cy = height / 2f
    val sx = if (w > 0f) effW / w else 1f
    val sy = if (h > 0f) effH / h else 1f
    dropletRect.set(cx - effW / 2f, cy - effH / 2f, cx + effW / 2f, cy + effH / 2f)
    val r = dropletRect.height() / 2f`,
    "AndroidGlassTabs.kt dispatchDraw clamp"
  );

  tabsKt = replaceExact(
    tabsKt,
    `    droplet.draw(canvas, cx, cy, w, h, progress, sx, sy, under)`,
    `    // Always draw the refractive liquid-glass lens (1f) so resting and pressed frames match
    droplet.draw(canvas, cx, cy, w, h, 1f, sx, sy, under)`,
    "AndroidGlassTabs.kt droplet.draw always glass"
  );

  tabsKt = replaceExact(
    tabsKt,
    `    val magnify = 1f + 0.2f * progress`,
    `    val magnify = 1f + 0.06f * progress`,
    "AndroidGlassTabs.kt drawAccentCopy magnify"
  );

  tabsKt = replaceExact(
    tabsKt,
    `    const val PRESSED_SCALE = 78f / 56f`,
    `    const val PRESSED_SCALE = 1.0f`,
    "AndroidGlassTabs.kt PRESSED_SCALE"
  );

  fs.writeFileSync(tabsKtPath, tabsKt, "utf8");
  console.log("[patch-glass-tabs] Patched AndroidGlassTabs.kt");
}

// 2. Patch GlassBackdropSource.kt (skip all capture work when sourceName is empty)
const backdropKtPath = path.join(
  pkgDir,
  "android/src/main/java/expo/modules/androidglassview/GlassBackdropSource.kt"
);
let backdropKt = fs.readFileSync(backdropKtPath, "utf8");
if (!backdropKt.includes(MARKER)) {
  backdropKt = replaceExact(
    backdropKt,
    `      field = value
      if (isAttachedToWindow) value?.let { GlassSources.register(it, this) }`,
    `      ${MARKER}
      field = value
      if (isAttachedToWindow && !value.isNullOrEmpty()) GlassSources.register(value, this)`,
    "GlassBackdropSource.kt sourceName setter"
  );

  backdropKt = replaceExact(
    backdropKt,
    `  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    val node = captureNode ?: return`,
    `  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    if (sourceName.isNullOrEmpty()) return
    val node = captureNode ?: return`,
    "GlassBackdropSource.kt dispatchDraw guard"
  );

  fs.writeFileSync(backdropKtPath, backdropKt, "utf8");
  console.log("[patch-glass-tabs] Patched GlassBackdropSource.kt");
}

// 3. Patch AndroidGlassTabs.android.js (clip={true} so droplet never overflows the capsule)
const tabsJsPath = path.join(pkgDir, "build/AndroidGlassTabs.android.js");
let tabsJs = fs.readFileSync(tabsJsPath, "utf8");
if (!tabsJs.includes(MARKER)) {
  tabsJs = replaceExact(
    tabsJs,
    `    // The pressed droplet swells past the bar.
    clip={false} {...rest}`,
    `    ${MARKER}
    clip={true} {...rest}`,
    "AndroidGlassTabs.android.js clip={true}"
  );
  fs.writeFileSync(tabsJsPath, tabsJs, "utf8");
  console.log("[patch-glass-tabs] Patched AndroidGlassTabs.android.js");
}

  console.log("[patch-glass-tabs] All Liquid Glass patches verified.");
}

applyGlassTabsPatch();
module.exports = applyGlassTabsPatch;
