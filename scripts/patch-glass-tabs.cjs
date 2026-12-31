#!/usr/bin/env node
/**
 * Patches expo-android-glass-view for BeqTV (V2):
 * 1. Keeps the selected tab indicator rendered with the refractive AGSL liquid-glass frame
 *    at rest AND while dragging (no dull gray resting pill).
 * 2. Adds transparent white-centered theme-matched radial glow (`dropletThemeColor` +
 *    `dropletCenterGlow`) inside the selected droplet so it blends crystal-clear glass with
 *    a soft white core and the active theme accent color.
 * 3. Prevents the droplet and bar from swelling or dragging outside the bar bounds
 *    (`PRESSED_SCALE = 1.0f`, `barSwellDp = 0f`, `clip = true`, strict inner-bounds clamp).
 * 4. Lets GlassBackdropSource skip display-list capture completely when sourceName is empty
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

  const MARKER_V1 = "// BEQTV_LIQUID_GLASS_PATCH_V1";
  const MARKER_V2 = "// BEQTV_LIQUID_GLASS_PATCH_V2";

  function replaceExact(content, target, replacement, label) {
    if (!content.includes(target)) {
      throw new Error(`[patch-glass-tabs] Expected snippet not found for: ${label}`);
    }
    return content.replace(target, replacement);
  }

  // 1. Patch GlassThumb.kt to allow custom droplet radial-glow drawing
  const thumbKtPath = path.join(
    pkgDir,
    "android/src/main/java/expo/modules/androidglassview/GlassThumb.kt"
  );
  let thumbKt = fs.readFileSync(thumbKtPath, "utf8");
  if (!thumbKt.includes(MARKER_V2)) {
    thumbKt = replaceExact(
      thumbKt,
      `internal class GlassThumb(
  density: Float,
  private val fill: (progress: Float) -> Int,
  private val shadow: Boolean,
) {`,
      `${MARKER_V2}
internal class GlassThumb(
  density: Float,
  private val fill: (progress: Float) -> Int,
  private val shadow: Boolean,
  private val customFill: ((Canvas, Float, Float, Float) -> Unit)? = null,
) {`,
      "GlassThumb.kt constructor"
    );

    thumbKt = replaceExact(
      thumbKt,
      `    val recording = node.beginRecording()
    try {
      paint.color = fill(progress)
      recording.drawRoundRect(0f, 0f, w, h, h / 2f, h / 2f, paint)
    } finally {
      node.endRecording()
    }`,
      `    val recording = node.beginRecording()
    try {
      if (customFill != null) {
        customFill.invoke(recording, w, h, progress)
      } else {
        paint.color = fill(progress)
        recording.drawRoundRect(0f, 0f, w, h, h / 2f, h / 2f, paint)
      }
    } finally {
      node.endRecording()
    }`,
      "GlassThumb.kt customFill recording"
    );

    thumbKt = replaceExact(
      thumbKt,
      `  private val elevation = 2f * density`,
      `  private val elevation = 2f * density
  /** 0..1 corner roundness (1 = full capsule). */
  var roundness: Float = 1f`,
      "GlassThumb.kt roundness field"
    );
    thumbKt = replaceExact(
      thumbKt,
      `outline.setRoundRect(0, 0, iw, ih, h / 2f)`,
      `outline.setRoundRect(0, 0, iw, ih, h / 2f * roundness)`,
      "GlassThumb.kt outline"
    );
    thumbKt = replaceExact(
      thumbKt,
      `lensOutline.setRoundRect(0, 0, iw, ih, h / 2f)`,
      `lensOutline.setRoundRect(0, 0, iw, ih, h / 2f * roundness)`,
      "GlassThumb.kt lensOutline"
    );
    thumbKt = replaceExact(
      thumbKt,
      `cornerRadius = h / 2f,`,
      `cornerRadius = h / 2f * roundness,`,
      "GlassThumb.kt shader cornerRadius"
    );

    fs.writeFileSync(thumbKtPath, thumbKt, "utf8");
    console.log("[patch-glass-tabs] Patched GlassThumb.kt (V2)");
  }

  // 2. Patch AndroidGlassTabs.kt (supports both fresh upstream and V1->V2 upgrade)
  const tabsKtPath = path.join(
    pkgDir,
    "android/src/main/java/expo/modules/androidglassview/AndroidGlassTabs.kt"
  );
  let tabsKt = fs.readFileSync(tabsKtPath, "utf8");
  if (!tabsKt.includes(MARKER_V2)) {
    if (!tabsKt.includes(MARKER_V1)) {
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
        `  ${MARKER_V1}
  /** Keep bar width fixed so the dock never expands past screen bounds while pressed. */
  protected open val barSwellDp: Float get() = 0f
  /** Always keep the crystal-clear pressed droplet fill (3%) instead of a dull gray pill at rest. */
  protected open fun dropletFill(progress: Float): Int {
    val alpha = (255 * 0.03f).roundToInt().coerceIn(0, 255)
    return (alpha shl 24) or (effectiveTheme.droplet and 0xFFFFFF)
  }`,
        "AndroidGlassTabs.kt V1 barSwellDp & dropletFill"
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
        "AndroidGlassTabs.kt V1 init clip"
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
    val r = dropletRect.height() / 2f * dropletRoundness`,
        "AndroidGlassTabs.kt V1 dispatchDraw clamp"
      );

      tabsKt = replaceExact(
        tabsKt,
        `    droplet.draw(canvas, cx, cy, w, h, progress, sx, sy, under)`,
        `    // Always draw the refractive liquid-glass lens (1f) so resting and pressed frames match
    droplet.roundness = dropletRoundness
    droplet.draw(canvas, cx, cy, w, h, 1f, sx, sy, under)`,
        "AndroidGlassTabs.kt V1 droplet.draw always glass"
      );

      tabsKt = replaceExact(
        tabsKt,
        `    val magnify = 1f + 0.2f * progress`,
        `    val magnify = 1f + 0.06f * progress`,
        "AndroidGlassTabs.kt V1 drawAccentCopy magnify"
      );

      tabsKt = replaceExact(
        tabsKt,
        `    const val PRESSED_SCALE = 78f / 56f`,
        `    const val PRESSED_SCALE = 1.0f`,
        "AndroidGlassTabs.kt V1 PRESSED_SCALE"
      );
    }

    // Apply V2 white-centered theme-matched transparent droplet glow
    tabsKt = replaceExact(
      tabsKt,
      `  /** Null: the theme's. */
  var accentColor: Int? = null`,
      `  ${MARKER_V2}
  /** Null: the theme's. */
  var accentColor: Int? = null
  /** Theme color blended around the transparent white-centered droplet glow. */
  var dropletThemeColor: Int? = null
    set(value) {
      if (field == value) return
      field = value
      invalidate()
    }
  /** 0..1 corner roundness of the droplet (1 = full pill). */
  var dropletRoundness: Float = 1f
    set(value) {
      val clamped = value.coerceIn(0f, 1f)
      if (field == clamped) return
      field = clamped
      invalidate()
    }
  /** Target tap-to-slide duration in ms (150 = fast .. 1200 = very slow). */
  var dropletSlideDurationMs: Float = 550f
    set(value) {
      field = value.coerceIn(150f, 1200f)
    }
  /** 0..1 intensity of the transparent white + theme radial glow inside the droplet. */
  var dropletCenterGlow: Float = 0.6f
    set(value) {
      val clamped = value.coerceIn(0f, 1f)
      if (field == clamped) return
      field = clamped
      invalidate()
    }`,
      "AndroidGlassTabs.kt V2 dropletThemeColor props"
    );

    tabsKt = replaceExact(
      tabsKt,
      `  private val droplet = GlassThumb(
    density = resources.displayMetrics.density,
    fill = { p -> dropletFill(p) },
    shadow = dropletShadow,
  )`,
      `  private val dropletGlowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val dropletRimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }

  private fun drawDropletSurface(canvas: Canvas, w: Float, h: Float, progress: Float) {
    val r = h / 2f * dropletRoundness
    val glow = dropletCenterGlow.coerceIn(0f, 1f)
    if (glow > 0.01f) {
      val themeRgb = (dropletThemeColor ?: 0xFFFFFF) and 0xFFFFFF
      val centerWhiteAlpha = (255f * 0.34f * glow).roundToInt().coerceIn(0, 255)
      val midThemeAlpha = (255f * 0.28f * glow).roundToInt().coerceIn(0, 255)
      val edgeThemeAlpha = (255f * 0.05f * glow).roundToInt().coerceIn(0, 255)
      val centerColor = (centerWhiteAlpha shl 24) or 0xFFFFFF
      val midColor = (midThemeAlpha shl 24) or themeRgb
      val edgeColor = (edgeThemeAlpha shl 24) or themeRgb
      val radius = max(w, h) * 0.56f
      dropletGlowPaint.shader = android.graphics.RadialGradient(
        w / 2f,
        h / 2f,
        radius.coerceAtLeast(1f),
        intArrayOf(centerColor, midColor, edgeColor),
        floatArrayOf(0f, 0.54f, 1f),
        android.graphics.Shader.TileMode.CLAMP,
      )
      canvas.drawRoundRect(0f, 0f, w, h, r, r, dropletGlowPaint)
      dropletGlowPaint.shader = null

      val rimAlpha = (255f * 0.34f * glow).roundToInt().coerceIn(0, 255)
      dropletRimPaint.color = (rimAlpha shl 24) or themeRgb
      dropletRimPaint.strokeWidth = (1f * density).coerceAtLeast(1f)
      val inset = dropletRimPaint.strokeWidth / 2f
      canvas.drawRoundRect(
        inset,
        inset,
        (w - inset).coerceAtLeast(inset),
        (h - inset).coerceAtLeast(inset),
        (r - inset).coerceAtLeast(0f),
        (r - inset).coerceAtLeast(0f),
        dropletRimPaint,
      )
    } else {
      dropletGlowPaint.shader = null
      dropletGlowPaint.color = dropletFill(progress)
      canvas.drawRoundRect(0f, 0f, w, h, r, r, dropletGlowPaint)
    }
  }

  private val droplet = GlassThumb(
    density = resources.displayMetrics.density,
    fill = { p -> dropletFill(p) },
    shadow = dropletShadow,
    customFill = ::drawDropletSurface,
  )`,
      "AndroidGlassTabs.kt V2 droplet customFill"
    );

    fs.writeFileSync(tabsKtPath, tabsKt, "utf8");
    console.log("[patch-glass-tabs] Patched AndroidGlassTabs.kt (V2)");
  }

  // 2b. Slower tap slide: make Spring stiffness mutable, use a soft spring for taps, stiff for drag.
  const springKtPath = path.join(
    pkgDir,
    "android/src/main/java/expo/modules/androidglassview/PressInteraction.kt"
  );
  let springKt = fs.readFileSync(springKtPath, "utf8");
  if (!springKt.includes("var stiffness: Float")) {
    springKt = replaceExact(
      springKt,
      "  private val stiffness: Float,\n  private val threshold: Float,",
      "  var stiffness: Float,\n  private val threshold: Float,",
      "PressInteraction.kt Spring stiffness var"
    );
    fs.writeFileSync(springKtPath, springKt, "utf8");
    tabsKt = fs.readFileSync(tabsKtPath, "utf8");
    tabsKt = replaceExact(
      tabsKt,
      "    value.target = v.coerceIn(0f, lastIndex)\n    trackVelocity = true",
      "    value.stiffness = 1000f\n    value.target = v.coerceIn(0f, lastIndex)\n    trackVelocity = true",
      "AndroidGlassTabs.kt updateValue stiffness"
    );
    tabsKt = replaceExact(
      tabsKt,
      "    value.target = v.coerceIn(0f, lastIndex)\n    trackVelocity = false",
      "    val slideSec = (dropletSlideDurationMs / 1000f).coerceIn(0.15f, 1.2f)\n    val slideOmega = 5.8f / slideSec\n    value.stiffness = (slideOmega * slideOmega).coerceIn(18f, 600f)\n    value.target = v.coerceIn(0f, lastIndex)\n    trackVelocity = false",
      "AndroidGlassTabs.kt moveToValue stiffness"
    );
    fs.writeFileSync(tabsKtPath, tabsKt, "utf8");
    console.log("[patch-glass-tabs] Patched slow tap slide");
  }

  // 2c. V3: Preserve requestedIndex if selectedIndex arrives before tabsCount on mount/rotation,
  //     and stop/reset droplet springs cleanly on onSizeChanged so portrait <-> landscape never
  //     leaves the droplet stretched or misplaced.
  const MARKER_V3 = "// BEQTV_LIQUID_GLASS_PATCH_V3";
  tabsKt = fs.readFileSync(tabsKtPath, "utf8");
  if (!tabsKt.includes(MARKER_V3)) {
    tabsKt = replaceExact(
      tabsKt,
      `  var tabsCount: Int = 0
    set(value) {
      field = value.coerceAtLeast(0)
      snapToSelection()
    }`,
      `  ${MARKER_V3}
  var tabsCount: Int = 0
    set(value) {
      field = value.coerceAtLeast(0)
      if (field > 0) {
        currentIndex = requestedIndex.coerceIn(0, field - 1)
      }
      snapToSelection()
    }`,
      "AndroidGlassTabs.kt V3 tabsCount preserves requestedIndex"
    );

    tabsKt = replaceExact(
      tabsKt,
      `  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    snapToSelection()
    applyCollapse()
  }`,
      `  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    loop.stop()
    releasePending = false
    trackVelocity = false
    gesture = Gesture.None
    velocity.snapTo(0f)
    pressProgress.snapTo(0f)
    scaleXSpring.snapTo(1f)
    scaleYSpring.snapTo(1f)
    if (tabsCount > 0) {
      currentIndex = requestedIndex.coerceIn(0, tabsCount - 1)
    }
    snapToSelection()
    applyCollapse()
  }`,
      "AndroidGlassTabs.kt V3 onSizeChanged reset"
    );

    fs.writeFileSync(tabsKtPath, tabsKt, "utf8");
    console.log("[patch-glass-tabs] Patched AndroidGlassTabs.kt (V3 rotation & mount sync)");
  }

  // 2d. V4: Do not pass the capture-path `under` callback to droplet.draw — on Android 13+
  //     forcing lensNode every frame creates a sharp vertical seam and distorted corner smear
  //     cutting right through the active tab text/icon (especially visible in landscape mode).
  //     The outer bar still renders full real-time GPU AGSL refraction & blur, while the droplet
  //     renders cleanly with drawDropletSurface + drawAccentCopy and exact tab alignment.
  const MARKER_V4 = "// BEQTV_LIQUID_GLASS_PATCH_V4";
  tabsKt = fs.readFileSync(tabsKtPath, "utf8");
  if (!tabsKt.includes(MARKER_V4)) {
    tabsKt = replaceExact(
      tabsKt,
      `    droplet.draw(canvas, cx, cy, w, h, 1f, sx, sy, under)`,
      `    ${MARKER_V4}
    droplet.draw(canvas, cx, cy, w, h, 1f, sx, sy, null)`,
      "AndroidGlassTabs.kt V4 disable misaligned lensNode under overlay"
    );
    fs.writeFileSync(tabsKtPath, tabsKt, "utf8");
    console.log("[patch-glass-tabs] Patched AndroidGlassTabs.kt (V4 remove lensNode seam)");
  }

  // 2e. V5: Disable applyPlatformBackdrop (Android 15+/API 37+ RenderNode.setBackdropRenderEffect)
  //     AND drawLens (Android 13-14 capture path) inside GlassThumb.kt. On both paths the inner
  //     droplet's liquid shader draws a narrower rounded rect with sharp vertical seams cutting
  //     straight through the active tab text/icon (e.g. Anasayfa / Ara) in landscape mode.
  //     The outer bar keeps 100% real-time GPU AGSL refraction & blur, while the droplet renders
  //     cleanly with drawDropletSurface + drawAccentCopy and exact tab alignment.
  const MARKER_V5 = "// BEQTV_LIQUID_GLASS_PATCH_V5";
  thumbKt = fs.readFileSync(thumbKtPath, "utf8");
  if (!thumbKt.includes(MARKER_V5)) {
    thumbKt = replaceExact(
      thumbKt,
      `    if (under != null && !BackdropApi.hasRenderNodeSetter) drawLens(canvas, cx, cy, w, h, iw, ih, progress, sx, sy, under)`,
      `    ${MARKER_V5}\n    // Disabled capture-path drawLens to prevent misaligned vertical seam inside the active droplet`,
      "GlassThumb.kt V5 disable drawLens"
    );
    thumbKt = replaceExact(
      thumbKt,
      `    if (BackdropApi.hasRenderNodeSetter) applyPlatformBackdrop(node, w, h, progress)`,
      `    // Disabled platform droplet backdrop shader to prevent vertical seam & corner distortion\n    if (BackdropApi.hasRenderNodeSetter) BackdropApi.set(node, null)`,
      "GlassThumb.kt V5 disable applyPlatformBackdrop"
    );
    fs.writeFileSync(thumbKtPath, thumbKt, "utf8");
    console.log("[patch-glass-tabs] Patched GlassThumb.kt (V5 disable droplet shader seam)");
  }

  // 3. Patch ExpoAndroidGlassViewModule.kt to expose dropletThemeColor & dropletCenterGlow
  const moduleKtPath = path.join(
    pkgDir,
    "android/src/main/java/expo/modules/androidglassview/ExpoAndroidGlassViewModule.kt"
  );
  let moduleKt = fs.readFileSync(moduleKtPath, "utf8");
  if (!moduleKt.includes(MARKER_V2)) {
    moduleKt = replaceExact(
      moduleKt,
      `      Prop("accentColor") { view: AndroidGlassTabs, value: Int? -> view.accentColor = value }
      OnViewDidUpdateProps { view: AndroidGlassTabs -> view.commit() }`,
      `      ${MARKER_V2}
      Prop("accentColor") { view: AndroidGlassTabs, value: Int? -> view.accentColor = value }
      Prop("dropletThemeColor") { view: AndroidGlassTabs, value: Int? -> view.dropletThemeColor = value }
      Prop("dropletCenterGlow") { view: AndroidGlassTabs, value: Float? -> view.dropletCenterGlow = value ?: 0.6f }
      Prop("dropletRoundness") { view: AndroidGlassTabs, value: Float? -> view.dropletRoundness = value ?: 1f }
      Prop("dropletSlideDurationMs") { view: AndroidGlassTabs, value: Float? -> view.dropletSlideDurationMs = value ?: 550f }
      OnViewDidUpdateProps { view: AndroidGlassTabs -> view.commit() }`,
      "ExpoAndroidGlassViewModule.kt V2 droplet props"
    );
    fs.writeFileSync(moduleKtPath, moduleKt, "utf8");
    console.log("[patch-glass-tabs] Patched ExpoAndroidGlassViewModule.kt (V2)");
  }

  // 4. Patch GlassBackdropSource.kt (skip all capture work when sourceName is empty)
  const backdropKtPath = path.join(
    pkgDir,
    "android/src/main/java/expo/modules/androidglassview/GlassBackdropSource.kt"
  );
  let backdropKt = fs.readFileSync(backdropKtPath, "utf8");
  if (!backdropKt.includes(MARKER_V1)) {
    backdropKt = replaceExact(
      backdropKt,
      `      field = value
      if (isAttachedToWindow) value?.let { GlassSources.register(it, this) }`,
      `      ${MARKER_V1}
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

  // 5. Patch AndroidGlassTabs.android.js (clip={true} + forward dropletThemeColor & dropletCenterGlow)
  const tabsJsPath = path.join(pkgDir, "build/AndroidGlassTabs.android.js");
  let tabsJs = fs.readFileSync(tabsJsPath, "utf8");
  if (!tabsJs.includes(MARKER_V2)) {
    if (!tabsJs.includes(MARKER_V1)) {
      tabsJs = replaceExact(
        tabsJs,
        `    // The pressed droplet swells past the bar.
    clip={false} {...rest}`,
        `    ${MARKER_V1}
    clip={true} {...rest}`,
        "AndroidGlassTabs.android.js V1 clip={true}"
      );
    }

    tabsJs = replaceExact(
      tabsJs,
      `export default function AndroidGlassTabs({ selectedIndex, onTabSelected, accentColor, tintColor, fallbackColor,`,
      `${MARKER_V2}
export default function AndroidGlassTabs({ selectedIndex, onTabSelected, accentColor, dropletThemeColor, dropletCenterGlow, dropletRoundness, dropletSlideDurationMs, tintColor, fallbackColor,`,
      "AndroidGlassTabs.android.js V2 params"
    );

    tabsJs = replaceExact(
      tabsJs,
      `accentColor={toNative(accentColor)} tintColor={toNative(tintColor)}`,
      `accentColor={toNative(accentColor)} dropletThemeColor={toNative(dropletThemeColor)} dropletCenterGlow={dropletCenterGlow} dropletRoundness={dropletRoundness} dropletSlideDurationMs={dropletSlideDurationMs} tintColor={toNative(tintColor)}`,
      "AndroidGlassTabs.android.js V2 forward props"
    );

    fs.writeFileSync(tabsJsPath, tabsJs, "utf8");
    console.log("[patch-glass-tabs] Patched AndroidGlassTabs.android.js (V2)");
  }

  console.log("[patch-glass-tabs] All Liquid Glass V2 patches verified.");
}

applyGlassTabsPatch();
module.exports = applyGlassTabsPatch;
