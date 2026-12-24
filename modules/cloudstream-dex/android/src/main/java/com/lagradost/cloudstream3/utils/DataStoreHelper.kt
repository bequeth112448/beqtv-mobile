@file:Suppress("UNUSED")

package com.lagradost.cloudstream3.utils

object DataStoreHelper {
  var currentAccount: String = "0"

  data class ResumeWatchingResult(
    val parentId: Int? = null,
    val episodeId: Int? = null,
    val episode: Int? = null,
    val season: Int? = null,
    val updateTime: Long? = null,
    val isFromDownload: Boolean = false
  )
}
