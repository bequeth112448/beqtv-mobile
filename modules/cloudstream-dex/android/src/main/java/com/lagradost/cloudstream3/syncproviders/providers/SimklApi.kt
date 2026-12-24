package com.lagradost.cloudstream3.syncproviders.providers

import com.lagradost.cloudstream3.syncproviders.SyncAPI

class SimklApi : SyncAPI {
  override val name: String = "Simkl"
  override val idPrefix: String = "simkl"
  override val mainUrl: String = "https://simkl.com"
}
