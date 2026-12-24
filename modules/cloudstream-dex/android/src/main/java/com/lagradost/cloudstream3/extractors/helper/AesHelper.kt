@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.extractors.helper

import com.fasterxml.jackson.annotation.JsonProperty
import com.lagradost.cloudstream3.base64DecodeArray
import com.lagradost.cloudstream3.base64Encode
import com.lagradost.cloudstream3.utils.AppUtils
import kotlinx.coroutines.runBlocking
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec

data class AesData(
  @JsonProperty("ct") val ct: String = "",
  @JsonProperty("iv") val iv: String = "",
  @JsonProperty("s") val s: String = ""
)

object AesHelper {
  private fun String.hexToBytes(): ByteArray {
    val clean = this.trim()
    val len = clean.length
    val out = ByteArray(len / 2)
    var i = 0
    while (i + 1 < len) {
      out[i / 2] = ((Character.digit(clean[i], 16) shl 4) + Character.digit(clean[i + 1], 16)).toByte()
      i += 2
    }
    return out
  }

  suspend fun cryptoAESHandler(
    data: String,
    pass: ByteArray,
    encrypt: Boolean = true,
    padding: Boolean = true
  ): String? {
    return try {
      val parsed = AppUtils.tryParseJson<AesData>(data) ?: return null
      val saltBytes = parsed.s.hexToBytes()
      val (key, iv) = generateKeyAndIv(
        password = pass,
        salt = saltBytes,
        keyLength = 32,
        ivLength = parsed.iv.length / 2,
        saltLength = saltBytes.size
      ) ?: return null

      val transformation = if (padding) "AES/CBC/PKCS5Padding" else "AES/CBC/NoPadding"
      val cipher = Cipher.getInstance(transformation)
      val keySpec = SecretKeySpec(key, "AES")
      val ivSpec = IvParameterSpec(iv)

      if (!encrypt) {
        cipher.init(Cipher.DECRYPT_MODE, keySpec, ivSpec)
        cipher.doFinal(base64DecodeArray(parsed.ct)).toString(Charsets.UTF_8)
      } else {
        cipher.init(Cipher.ENCRYPT_MODE, keySpec, ivSpec)
        base64Encode(cipher.doFinal(parsed.ct.toByteArray(Charsets.UTF_8)))
      }
    } catch (_: Throwable) {
      null
    }
  }

  fun cryptoAESHandler(
    data: String,
    pass: ByteArray,
    encrypt: Boolean = true,
    padding: String
  ): String? {
    val hasPadding = !padding.endsWith("NoPadding")
    return runBlocking { cryptoAESHandler(data, pass, encrypt, hasPadding) }
  }

  fun decryptAES(inputHex: String, key: String, iv: String): String {
    val cipher = Cipher.getInstance("AES/CBC/PKCS5Padding")
    val keySpec = SecretKeySpec(key.toByteArray(Charsets.UTF_8), "AES")
    val ivSpec = IvParameterSpec(iv.toByteArray(Charsets.UTF_8))
    cipher.init(Cipher.DECRYPT_MODE, keySpec, ivSpec)
    return cipher.doFinal(inputHex.hexToBytes()).toString(Charsets.UTF_8)
  }

  fun generateKeyAndIv(
    password: ByteArray,
    salt: ByteArray,
    keyLength: Int = 32,
    ivLength: Int,
    saltLength: Int,
    iterations: Int = 1
  ): Pair<ByteArray, ByteArray>? {
    return try {
      val digestLength = 16
      val targetKeySize = keyLength + ivLength
      val requiredLength = (targetKeySize + digestLength - 1) / digestLength * digestLength
      val generatedData = ByteArray(requiredLength)
      var generatedLength = 0

      while (generatedLength < targetKeySize) {
        val md5 = MessageDigest.getInstance("MD5")
        if (generatedLength > 0) {
          md5.update(generatedData, generatedLength - digestLength, digestLength)
        }
        md5.update(password)
        md5.update(salt, 0, saltLength)
        var digest = md5.digest()
        for (i in 1 until iterations) {
          val iterMd5 = MessageDigest.getInstance("MD5")
          iterMd5.update(digest)
          digest = iterMd5.digest()
        }
        digest.copyInto(generatedData, generatedLength)
        generatedLength += digestLength
      }

      generatedData.copyOfRange(0, keyLength) to generatedData.copyOfRange(keyLength, targetKeySize)
    } catch (_: Throwable) {
      null
    }
  }
}
