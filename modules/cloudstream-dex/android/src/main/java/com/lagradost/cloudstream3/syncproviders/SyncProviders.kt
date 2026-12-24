@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.syncproviders

import com.lagradost.cloudstream3.SearchResponse
import com.lagradost.cloudstream3.TvType
import com.lagradost.cloudstream3.Score
import com.lagradost.cloudstream3.SearchQuality
import com.lagradost.cloudstream3.utils.UiText
import com.lagradost.cloudstream3.utils.txt

enum class SyncIdName {
  Anilist,
  MyAnimeList,
  Kitsu,
  Trakt,
  Imdb,
  Simkl,
  LocalList
}

data class AuthUser(
  val name: String? = null,
  val id: Int = -1,
  val profilePicture: String? = null
)

data class AuthToken(
  val accessToken: String? = null,
  val refreshToken: String? = null
)

data class AuthData(
  val user: AuthUser,
  val token: AuthToken
)

interface SyncAPI {
  val name: String
  val idPrefix: String
  val mainUrl: String

  data class LibraryMetadata(
    val allLibraryLists: List<LibraryList>,
    val supportedListSorting: Set<Any> = emptySet()
  )

  data class LibraryList(
    val name: UiText,
    val items: List<LibraryItem>
  )

  data class LibraryItem(
    override val name: String,
    override val url: String,
    val syncId: String,
    val episodesCompleted: Int?,
    val episodesTotal: Int?,
    override var score: Score?,
    val lastUpdatedUnixTime: Long?,
    override val apiName: String,
    override var type: TvType?,
    override var posterUrl: String?,
    override var posterHeaders: Map<String, String>?,
    override var quality: SearchQuality?,
    override var id: Int? = null,
    val plot: String? = null,
    val releaseDate: java.util.Date? = null,
    val tags: List<String>? = null
  ) : SearchResponse
}

open class SyncRepo(val api: SyncAPI) {
  val idPrefix: String get() = api.idPrefix
  val name: String get() = api.name

  fun authUser(): AuthUser? = null

  suspend fun library(): Result<SyncAPI.LibraryMetadata> {
    return Result.failure(IllegalStateException("No sync account configured"))
  }

  fun hasAccount(): Boolean = false
}

abstract class AccountManager {
  companion object {
    const val NONE_ID: Int = -1
    val simklApi = com.lagradost.cloudstream3.syncproviders.providers.SimklApi()
  }
}
