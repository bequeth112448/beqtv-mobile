package com.lagradost.cloudstream3.actions

import com.lagradost.cloudstream3.utils.Coroutines.atomicListOf

abstract class VideoClickAction {
  abstract val name: String
  var sourcePlugin: String? = null
}

object VideoClickActionHolder {
  val allVideoClickActions = atomicListOf<VideoClickAction>()
}
