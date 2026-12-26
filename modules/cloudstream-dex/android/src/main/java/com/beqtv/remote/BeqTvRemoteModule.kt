package com.beqtv.remote

import android.app.UiModeManager
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.google.gson.Gson
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class BeqTvRemoteModule : Module() {
  private val gson = Gson()
  private val udpPort = 47589
  private val preferredHttpPort = 47588
  private val nsdServiceType = "_beqtv._tcp."
  private val running = AtomicBoolean(false)

  private val peers = ConcurrentHashMap<String, MutableMap<String, Any?>>()
  private val nsdResolveQueue = java.util.concurrent.ConcurrentLinkedQueue<NsdServiceInfo>()
  private val nsdResolving = AtomicBoolean(false)
  private var httpServer: ServerSocket? = null
  private var udpSocket: DatagramSocket? = null
  private var multicastLock: WifiManager.MulticastLock? = null
  private var nsdManager: NsdManager? = null
  private var registrationListener: NsdManager.RegistrationListener? = null
  private var discoveryListener: NsdManager.DiscoveryListener? = null
  @Volatile
  private var registeredServiceName: String = ""
  private val executor = Executors.newCachedThreadPool()

  @Volatile
  private var actualHttpPort: Int = preferredHttpPort
  @Volatile
  private var localIp: String = ""
  @Volatile
  private var deviceId: String = ""
  @Volatile
  private var deviceName: String = ""
  @Volatile
  private var deviceType: String = "phone"
  @Volatile
  private var nowPlayingTitle: String = ""
  @Volatile
  private var currentStatusJson: String = "{}"
  @Volatile
  private var lastBroadcastHash: String = ""

  private val reactContext: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context unavailable")

  private fun initIdentity() {
    val prefs = reactContext.getSharedPreferences("beqtv_remote", Context.MODE_PRIVATE)
    var savedId = prefs.getString("device_id", null)
    if (savedId.isNullOrBlank()) {
      savedId = "beq-${UUID.randomUUID().toString().take(8)}"
      prefs.edit().putString("device_id", savedId).apply()
    }
    deviceId = savedId

    val uiModeManager = reactContext.getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager
    val isTv = uiModeManager?.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION
    deviceType = if (isTv) "tv" else "phone"

    val model = (Build.MODEL ?: "Cihaz").trim()
    val manufacturer = (Build.MANUFACTURER ?: "").trim().replaceFirstChar { it.uppercase() }
    val baseName = if (manufacturer.isNotEmpty() && !model.startsWith(manufacturer, ignoreCase = true)) {
      "$manufacturer $model"
    } else {
      model
    }
    deviceName = if (isTv && !baseName.contains("TV", ignoreCase = true)) {
      "$baseName (TV)"
    } else {
      baseName
    }
    localIp = resolveLocalIpv4()
  }

  private fun resolveLocalIpv4(): String {
    try {
      val interfaces = NetworkInterface.getNetworkInterfaces() ?: return ""
      var fallback = ""
      for (intf in interfaces) {
        if (!intf.isUp || intf.isLoopback) continue
        val addrs = intf.inetAddresses
        while (addrs.hasMoreElements()) {
          val addr = addrs.nextElement()
          if (addr is Inet4Address && !addr.isLoopbackAddress) {
            val host = addr.hostAddress ?: continue
            if (host.startsWith("192.168.") || host.startsWith("10.") || host.startsWith("172.")) {
              return host
            }
            if (fallback.isEmpty()) fallback = host
          }
        }
      }
      return fallback
    } catch (_: Throwable) {
      return ""
    }
  }

  private fun resolveBroadcastAddresses(): List<InetAddress> {
    val result = mutableListOf<InetAddress>()
    try {
      result.add(InetAddress.getByName("255.255.255.255"))
    } catch (_: Throwable) {
      // ignore
    }
    try {
      val interfaces = NetworkInterface.getNetworkInterfaces() ?: return result
      for (intf in interfaces) {
        if (!intf.isUp || intf.isLoopback) continue
        for (ia in intf.interfaceAddresses) {
          val bcast = ia.broadcast
          if (bcast is Inet4Address && !result.any { it.hostAddress == bcast.hostAddress }) {
            result.add(bcast)
          }
        }
      }
    } catch (_: Throwable) {
      // ignore
    }
    return result
  }

  private fun emitPeersChanged() {
    try {
      val now = System.currentTimeMillis()
      val list = peers.values
        .filter { it["nsdName"] != null || now - ((it["lastSeen"] as? Long) ?: 0L) <= 14_000L }
        .sortedBy { (it["name"] as? String) ?: "" }
      val json = gson.toJson(list)
      if (json != lastBroadcastHash) {
        lastBroadcastHash = json
        sendEvent("onPeersChanged", mapOf("peersJson" to json))
      }
    } catch (_: Throwable) {
      // Event bridge may detach
    }
  }

  private fun sendBeacon() {
    try {
      val socket = udpSocket ?: return
      if (socket.isClosed) return
      localIp = resolveLocalIpv4()
      val payload = JSONObject().apply {
        put("type", "beqtv-peer")
        put("id", deviceId)
        put("name", deviceName)
        put("deviceType", deviceType)
        put("ip", localIp)
        put("port", actualHttpPort)
        put("nowPlaying", nowPlayingTitle)
      }.toString().toByteArray(Charsets.UTF_8)

      for (addr in resolveBroadcastAddresses()) {
        try {
          val packet = DatagramPacket(payload, payload.size, addr, udpPort)
          socket.send(packet)
        } catch (_: Throwable) {
          // ignore single interface failure
        }
      }
    } catch (_: Throwable) {
      // ignore
    }
  }

  private fun startHttpServer() {
    val portsToTry = listOf(preferredHttpPort, 47590, 47591, 0)
    var server: ServerSocket? = null
    for (p in portsToTry) {
      try {
        server = ServerSocket().apply {
          reuseAddress = true
          bind(InetSocketAddress(p))
        }
        actualHttpPort = server.localPort
        break
      } catch (_: Throwable) {
        try { server?.close() } catch (_: Throwable) {}
        server = null
      }
    }
    if (server == null) return
    httpServer = server

    executor.execute {
      while (running.get() && !server.isClosed) {
        try {
          val client = server.accept()
          executor.execute { handleHttpClient(client) }
        } catch (_: Throwable) {
          if (!running.get()) break
        }
      }
    }
  }

  private fun writeHttpResponse(socket: Socket, status: String, bodyJson: String) {
    val bytes = bodyJson.toByteArray(Charsets.UTF_8)
    val writer = OutputStreamWriter(socket.getOutputStream(), Charsets.UTF_8)
    writer.write("HTTP/1.1 $status\r\n")
    writer.write("Content-Type: application/json; charset=utf-8\r\n")
    writer.write("Access-Control-Allow-Origin: *\r\n")
    writer.write("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n")
    writer.write("Access-Control-Allow-Headers: Content-Type\r\n")
    writer.write("Content-Length: ${bytes.size}\r\n")
    writer.write("Connection: close\r\n\r\n")
    writer.flush()
    socket.getOutputStream().write(bytes)
    socket.getOutputStream().flush()
  }

  private fun handleHttpClient(client: Socket) {
    client.use { socket ->
      try {
        socket.soTimeout = 4000
        val reader = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.UTF_8))
        val requestLine = reader.readLine() ?: return
        val parts = requestLine.split(" ")
        if (parts.size < 2) return
        val method = parts[0].uppercase()
        val path = parts[1].substringBefore("?")

        var contentLength = 0
        while (true) {
          val line = reader.readLine() ?: break
          if (line.isEmpty()) break
          if (line.startsWith("Content-Length:", ignoreCase = true)) {
            contentLength = line.substringAfter(":").trim().toIntOrNull() ?: 0
          }
        }

        if (method == "OPTIONS") {
          writeHttpResponse(socket, "204 No Content", "{}")
          return
        }

        when {
          method == "GET" && (path == "/ping" || path == "/") -> {
            localIp = resolveLocalIpv4()
            val info = mapOf(
              "id" to deviceId,
              "name" to deviceName,
              "deviceType" to deviceType,
              "ip" to localIp,
              "port" to actualHttpPort,
              "nowPlaying" to nowPlayingTitle
            )
            writeHttpResponse(socket, "200 OK", gson.toJson(info))
          }
          method == "GET" && path == "/status" -> {
            writeHttpResponse(socket, "200 OK", currentStatusJson)
          }
          method == "POST" && path == "/command" -> {
            val safeLen = contentLength.coerceIn(0, 128 * 1024)
            val buf = CharArray(safeLen)
            var readTotal = 0
            while (readTotal < safeLen) {
              val n = reader.read(buf, readTotal, safeLen - readTotal)
              if (n <= 0) break
              readTotal += n
            }
            val body = String(buf, 0, readTotal)
            if (body.isNotBlank()) {
              sendEvent("onRemoteCommand", mapOf("commandJson" to body))
              writeHttpResponse(socket, "200 OK", "{\"ok\":true}")
            } else {
              writeHttpResponse(socket, "400 Bad Request", "{\"ok\":false}")
            }
          }
          else -> {
            writeHttpResponse(socket, "404 Not Found", "{\"error\":\"not_found\"}")
          }
        }
      } catch (_: Throwable) {
        // ignore broken client socket
      }
    }
  }

  private fun startUdpDiscovery() {
    try {
      val wifi = reactContext.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
      multicastLock = wifi?.createMulticastLock("beqtv_remote_lock")?.apply {
        setReferenceCounted(false)
        try { acquire() } catch (_: Throwable) {}
      }
    } catch (_: Throwable) {
      // ignore
    }

    try {
      val socket = DatagramSocket(null).apply {
        reuseAddress = true
        broadcast = true
        bind(InetSocketAddress(udpPort))
        soTimeout = 2000
      }
      udpSocket = socket

      // Listener thread
      executor.execute {
        val buffer = ByteArray(4096)
        while (running.get() && !socket.isClosed) {
          try {
            val packet = DatagramPacket(buffer, buffer.size)
            socket.receive(packet)
            val text = String(packet.data, 0, packet.length, Charsets.UTF_8)
            val json = JSONObject(text)
            if (json.optString("type") != "beqtv-peer") continue
            val id = json.optString("id")
            if (id.isBlank() || id == deviceId) continue
            val ip = packet.address?.hostAddress?.takeIf { it.isNotBlank() } ?: json.optString("ip")
            val port = json.optInt("port", preferredHttpPort)
            if (ip.isBlank() || port <= 0) continue

            val existingNsd = peers[id]?.get("nsdName") as? String
            peers[id] = mutableMapOf(
              "id" to id,
              "name" to json.optString("name", "BeqTV Cihazı"),
              "deviceType" to json.optString("deviceType", "phone"),
              "ip" to ip,
              "port" to port,
              "nowPlaying" to json.optString("nowPlaying", ""),
              "nsdName" to existingNsd,
              "lastSeen" to System.currentTimeMillis()
            )
            emitPeersChanged()
          } catch (_: Throwable) {
            if (!running.get()) break
            // Prune stale peers on socket timeout tick
            val now = System.currentTimeMillis()
            val before = peers.size
            peers.entries.removeIf {
              it.value["nsdName"] == null &&
                now - ((it.value["lastSeen"] as? Long) ?: 0L) > 14_000L
            }
            if (peers.size != before) {
              emitPeersChanged()
            }
          }
        }
      }

      // Broadcaster thread
      executor.execute {
        while (running.get() && !socket.isClosed) {
          sendBeacon()
          try {
            Thread.sleep(2500L)
          } catch (_: InterruptedException) {
            break
          }
        }
      }
    } catch (_: Throwable) {
      // UDP port busy or blocked on this device
    }
  }

  private fun resolveNextNsdService() {
    val nsd = nsdManager ?: return
    if (!running.get() || !nsdResolving.compareAndSet(false, true)) return
    val next = nsdResolveQueue.poll()
    if (next == null) {
      nsdResolving.set(false)
      return
    }
    try {
      @Suppress("DEPRECATION")
      nsd.resolveService(next, object : NsdManager.ResolveListener {
        override fun onResolveFailed(serviceInfo: NsdServiceInfo?, errorCode: Int) {
          nsdResolving.set(false)
          resolveNextNsdService()
        }

        override fun onServiceResolved(resolved: NsdServiceInfo?) {
          try {
            if (resolved != null) {
              val attrs = resolved.attributes
              val id = attrs["id"]?.toString(Charsets.UTF_8) ?: ""
              if (id.isNotBlank() && id != deviceId) {
                @Suppress("DEPRECATION")
                val ip = resolved.host?.hostAddress ?: ""
                val port = resolved.port
                val name = attrs["name"]?.toString(Charsets.UTF_8)
                  ?: resolved.serviceName
                val dType = attrs["deviceType"]?.toString(Charsets.UTF_8) ?: "phone"
                if (ip.isNotBlank() && port > 0) {
                  peers[id] = mutableMapOf(
                    "id" to id,
                    "name" to name,
                    "deviceType" to dType,
                    "ip" to ip,
                    "port" to port,
                    "nsdName" to resolved.serviceName,
                    "nowPlaying" to (peers[id]?.get("nowPlaying") as? String ?: ""),
                    "lastSeen" to System.currentTimeMillis()
                  )
                  emitPeersChanged()
                }
              }
            }
          } catch (_: Throwable) {
            // ignore malformed resolve payload
          } finally {
            nsdResolving.set(false)
            resolveNextNsdService()
          }
        }
      })
    } catch (_: Throwable) {
      nsdResolving.set(false)
      resolveNextNsdService()
    }
  }

  private fun startNsdDiscovery() {
    try {
      val nsd = reactContext.applicationContext.getSystemService(Context.NSD_SERVICE) as? NsdManager
        ?: return
      nsdManager = nsd

      val serviceInfo = NsdServiceInfo().apply {
        serviceName = "BeqTV-$deviceId"
        serviceType = nsdServiceType
        port = actualHttpPort
        setAttribute("id", deviceId)
        setAttribute("name", deviceName)
        setAttribute("deviceType", deviceType)
      }

      val regListener = object : NsdManager.RegistrationListener {
        override fun onServiceRegistered(info: NsdServiceInfo?) {
          registeredServiceName = info?.serviceName ?: ""
        }
        override fun onRegistrationFailed(serviceInfo: NsdServiceInfo?, errorCode: Int) {}
        override fun onServiceUnregistered(serviceInfo: NsdServiceInfo?) {}
        override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo?, errorCode: Int) {}
      }
      registrationListener = regListener
      nsd.registerService(serviceInfo, NsdManager.PROTOCOL_DNS_SD, regListener)

      val discListener = object : NsdManager.DiscoveryListener {
        override fun onDiscoveryStarted(regType: String?) {}
        override fun onServiceFound(service: NsdServiceInfo?) {
          if (service == null || !running.get()) return
          val foundName = service.serviceName ?: return
          if (foundName == registeredServiceName || foundName == "BeqTV-$deviceId") return
          nsdResolveQueue.offer(service)
          resolveNextNsdService()
        }
        override fun onServiceLost(service: NsdServiceInfo?) {
          val lostName = service?.serviceName ?: return
          val removed = peers.entries.removeIf { it.value["nsdName"] == lostName }
          if (removed) emitPeersChanged()
        }
        override fun onDiscoveryStopped(serviceType: String?) {}
        override fun onStartDiscoveryFailed(serviceType: String?, errorCode: Int) {}
        override fun onStopDiscoveryFailed(serviceType: String?, errorCode: Int) {}
      }
      discoveryListener = discListener
      nsd.discoverServices(nsdServiceType, NsdManager.PROTOCOL_DNS_SD, discListener)
    } catch (_: Throwable) {
      // NSD may be unavailable on some emulators/ROMs; UDP broadcast still covers discovery
    }
  }

  private fun stopAll() {
    running.set(false)
    try {
      discoveryListener?.let { nsdManager?.stopServiceDiscovery(it) }
    } catch (_: Throwable) {}
    discoveryListener = null
    try {
      registrationListener?.let { nsdManager?.unregisterService(it) }
    } catch (_: Throwable) {}
    registrationListener = null
    nsdResolveQueue.clear()
    nsdResolving.set(false)
    try { httpServer?.close() } catch (_: Throwable) {}
    httpServer = null
    try { udpSocket?.close() } catch (_: Throwable) {}
    udpSocket = null
    try {
      if (multicastLock?.isHeld == true) {
        multicastLock?.release()
      }
    } catch (_: Throwable) {}
    multicastLock = null
    peers.clear()
    lastBroadcastHash = ""
  }

  override fun definition() = ModuleDefinition {
    Name("BeqTvRemote")
    Events("onPeersChanged", "onRemoteCommand")

    Function("isAvailable") {
      true
    }

    AsyncFunction("startService") { promise: Promise ->
      try {
        initIdentity()
        if (!running.getAndSet(true)) {
          startHttpServer()
          startUdpDiscovery()
          startNsdDiscovery()
        } else {
          localIp = resolveLocalIpv4()
          executor.execute { sendBeacon() }
        }
        val info = mapOf(
          "id" to deviceId,
          "name" to deviceName,
          "deviceType" to deviceType,
          "ip" to localIp,
          "port" to actualHttpPort
        )
        promise.resolve(gson.toJson(info))
      } catch (err: Throwable) {
        promise.reject("REMOTE_START_ERROR", err.message ?: "Başlatılamadı", err)
      }
    }

    AsyncFunction("stopService") { promise: Promise ->
      stopAll()
      promise.resolve(true)
    }

    AsyncFunction("discoverNow") { promise: Promise ->
      executor.execute {
        sendBeacon()
        emitPeersChanged()
      }
      val now = System.currentTimeMillis()
      val list = peers.values.filter {
        it["nsdName"] != null || now - ((it["lastSeen"] as? Long) ?: 0L) <= 14_000L
      }
      promise.resolve(gson.toJson(list))
    }

    Function("updateStatus") { statusJson: String, title: String ->
      currentStatusJson = statusJson
      nowPlayingTitle = title
      if (running.get()) {
        executor.execute { sendBeacon() }
      }
    }

    Function("updateStatusQuiet") { statusJson: String, title: String ->
      currentStatusJson = statusJson
      nowPlayingTitle = title
    }

    Function("canInstallPackages") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        try {
          reactContext.packageManager.canRequestPackageInstalls()
        } catch (_: Throwable) {
          true
        }
      } else {
        true
      }
    }

    AsyncFunction("openInstallPermissionSettings") { promise: Promise ->
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          val intent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${reactContext.packageName}")
          ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          try {
            reactContext.startActivity(intent)
            promise.resolve(true)
            return@AsyncFunction
          } catch (_: Throwable) {
            // Fall through to generic security settings for older TV ROMs
          }
        }
        val fallback = Intent(Settings.ACTION_SECURITY_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(fallback)
        promise.resolve(true)
      } catch (_: Throwable) {
        promise.resolve(false)
      }
    }

    AsyncFunction("installApk") { fileUriOrPath: String, promise: Promise ->
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
          !reactContext.packageManager.canRequestPackageInstalls()
        ) {
          promise.reject(
            "INSTALL_PERMISSION_REQUIRED",
            "Otomatik kurulum için 'Bilinmeyen uygulamaları yükle' izni gerekli.",
            null
          )
          return@AsyncFunction
        }

        val uri: Uri = if (fileUriOrPath.startsWith("content://")) {
          Uri.parse(fileUriOrPath)
        } else {
          val path = if (fileUriOrPath.startsWith("file://")) {
            Uri.parse(fileUriOrPath).path ?: ""
          } else {
            fileUriOrPath
          }
          val file = File(path)
          if (!file.exists() || file.length() <= 0L) {
            promise.reject("APK_NOT_FOUND", "İndirilen APK dosyası bulunamadı.", null)
            return@AsyncFunction
          }
          FileProvider.getUriForFile(
            reactContext,
            "${reactContext.packageName}.FileSystemFileProvider",
            file
          )
        }

        val intent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(uri, "application/vnd.android.package-archive")
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
          clipData = ClipData.newRawUri("apk", uri)
        }
        reactContext.startActivity(intent)
        promise.resolve(true)
      } catch (err: Throwable) {
        promise.reject(
          "APK_INSTALL_ERROR",
          err.message ?: "Paket yükleyici başlatılamadı.",
          err
        )
      }
    }

    OnDestroy {
      stopAll()
      executor.shutdownNow()
    }
  }
}
