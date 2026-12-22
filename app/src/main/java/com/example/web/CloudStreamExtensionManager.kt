package com.example.web

import android.content.Context
import dalvik.system.DexClassLoader
import com.lagradost.cloudstream3.plugins.BasePlugin
import com.lagradost.cloudstream3.plugins.Plugin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.zip.ZipFile

data class CloudStreamRepository(
    val name: String,
    val url: String,
)

data class CloudStreamPluginEntry(
    val name: String,
    val internalName: String,
    val version: Int,
    val description: String,
    val url: String,
    val fileHash: String?,
    val repositoryUrl: String?,
    val authors: String,
    val status: Int,
)

data class InstalledCloudStreamPlugin(
    val internalName: String,
    val name: String,
    val version: Int,
    val filePath: String,
    val pluginClassName: String,
)

object CloudStreamExtensionManager {
    private val loadedPlugins = java.util.concurrent.ConcurrentHashMap<String, BasePlugin>()
    private const val PREFS = "cloudstream_extension_manager"
    private const val REPOSITORIES = "repositories"
    private const val INSTALLED = "installed"
    private const val MAX_PLUGIN_BYTES = 50L * 1024L * 1024L
    private const val DEFAULT_REPO = "https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json"
    private const val INDONESIAN_REPO = "https://raw.githubusercontent.com/streamcraftlabs/indosub-cloudstream-plugin/builds/repo.json"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun pluginDirectory(context: Context) = File(context.filesDir, "cloudstream/plugins").apply { mkdirs() }

    fun repositories(context: Context): List<CloudStreamRepository> {
        val raw = prefs(context).getString(REPOSITORIES, null)
        if (raw.isNullOrBlank()) return listOf(
            CloudStreamRepository("CloudStream Official", DEFAULT_REPO),
            CloudStreamRepository("IndoSub CloudStream", INDONESIAN_REPO),
        )
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { i ->
                val item = array.optJSONObject(i) ?: return@mapNotNull null
                val url = item.optString("url").trim()
                if (!url.startsWith("https://")) null
                else CloudStreamRepository(item.optString("name").ifBlank { URL(url).host }, url)
            }
        }.getOrDefault(emptyList())
    }

    fun addRepository(context: Context, urlInput: String): Result<CloudStreamRepository> {
        val url = urlInput.trim()
        if (!url.startsWith("https://")) return Result.failure(IllegalArgumentException("Repository harus memakai HTTPS."))
        val normalized = url.removeSuffix("/")
        val current = repositories(context).toMutableList()
        if (current.any { it.url.equals(normalized, true) }) {
            return Result.failure(IllegalArgumentException("Repository sudah ditambahkan."))
        }
        val repo = CloudStreamRepository(runCatching { URL(normalized).host }.getOrDefault("CloudStream Repository"), normalized)
        current.add(repo)
        saveRepositories(context, current)
        return Result.success(repo)
    }

    fun removeRepository(context: Context, url: String) {
        saveRepositories(context, repositories(context).filterNot { it.url == url })
    }

    private fun saveRepositories(context: Context, repositories: List<CloudStreamRepository>) {
        val array = JSONArray()
        repositories.forEach { array.put(JSONObject().put("name", it.name).put("url", it.url)) }
        prefs(context).edit().putString(REPOSITORIES, array.toString()).apply()
    }

    suspend fun fetchCatalog(context: Context): List<CloudStreamPluginEntry> = withContext(Dispatchers.IO) {
        val all = LinkedHashMap<String, CloudStreamPluginEntry>()
        repositories(context).forEach { repo ->
            runCatching {
                val body = httpGet(repo.url, 5L * 1024L * 1024L)
                val root = body.trim()
                val listUrls = if (root.startsWith("[")) {
                    listOf(repo.url)
                } else {
                    val obj = JSONObject(root)
                    val urls = obj.optJSONArray("pluginLists")
                    when {
                        urls != null -> (0 until urls.length()).mapNotNull { urls.optString(it).takeIf(String::isNotBlank) }
                        obj.optJSONArray("plugins") != null -> listOf(repo.url)
                        else -> emptyList()
                    }
                }
                listUrls.forEach { listUrl ->
                    val listBody = if (listUrl == repo.url) body else httpGet(listUrl, 8L * 1024L * 1024L)
                    val array = JSONArray(listBody)
                    for (i in 0 until array.length()) {
                        val item = array.optJSONObject(i) ?: continue
                        val entry = parsePlugin(item, repo.url) ?: continue
                        all[entry.internalName.lowercase()] = entry
                    }
                }
            }
        }
        all.values.sortedBy { it.name.lowercase() }
    }

    private fun parsePlugin(item: JSONObject, fallbackRepo: String): CloudStreamPluginEntry? {
        val name = item.optString("name").ifBlank { item.optString("internalName") }
        val internal = item.optString("internalName").ifBlank { name }
        val url = item.optString("url").ifBlank { item.optString("fileUrl") }
        if (name.isBlank() || internal.isBlank() || !url.startsWith("https://")) return null
        val authors = item.optJSONArray("authors")?.let { a ->
            (0 until a.length()).map { a.optString(it) }.filter(String::isNotBlank).joinToString(", ")
        }.orEmpty()
        return CloudStreamPluginEntry(
            name = name,
            internalName = internal,
            version = item.optInt("version", 0),
            description = item.optString("description"),
            url = url,
            fileHash = item.optString("fileHash").takeIf { it.startsWith("sha256-") },
            repositoryUrl = item.optString("repositoryUrl").ifBlank { fallbackRepo },
            authors = authors,
            status = item.optInt("status", 1),
        )
    }

    suspend fun installAndLoad(context: Context, entry: CloudStreamPluginEntry): Result<InstalledCloudStreamPlugin> =
        withContext(Dispatchers.IO) {
            runCatching {
                require(entry.status != 0) { "Ekstensi sedang dinonaktifkan oleh repository." }
                val bytes = httpBytes(entry.url, MAX_PLUGIN_BYTES)
                require(bytes.isNotEmpty()) { "File ekstensi kosong." }
                entry.fileHash?.let { expected ->
                    val actual = "sha256-" + sha256(bytes)
                    require(actual.equals(expected, true)) { "Pemeriksaan SHA-256 gagal." }
                }

                val safeName = entry.internalName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(100)
                val target = File(pluginDirectory(context), "$safeName.cs3")
                val temp = File(pluginDirectory(context), "$safeName.cs3.part")
                temp.writeBytes(bytes)
                validateArchive(temp)
                if (android.os.Build.VERSION.SDK_INT >= 28) temp.setReadOnly()
                if (target.exists()) target.delete()
                check(temp.renameTo(target)) { "Tidak dapat menyimpan ekstensi." }

                val manifest = readManifest(target)
                val loaded = loadPlugin(context, target, manifest)
                val installed = InstalledCloudStreamPlugin(
                    internalName = entry.internalName,
                    name = manifest.optString("name").ifBlank { entry.name },
                    version = manifest.optInt("version", entry.version),
                    filePath = target.absolutePath,
                    pluginClassName = manifest.optString("pluginClassName"),
                )
                saveInstalled(context, installed)
                check(loaded) { "File terpasang, tetapi plugin gagal dimuat. Periksa kompatibilitas API ekstensi." }
                installed
            }
        }

    suspend fun loadInstalled(context: Context): List<String> = withContext(Dispatchers.IO) {
        installed(context).mapNotNull { item ->
            runCatching {
                val file = File(item.filePath)
                require(file.isFile) { "Berkas ekstensi tidak ditemukan." }
                val manifest = readManifest(file)
                require(loadPlugin(context, file, manifest)) { "Gagal memuat ${item.name}." }
                item.name
            }.getOrNull()
        }
    }

    fun installed(context: Context): List<InstalledCloudStreamPlugin> {
        val raw = prefs(context).getString(INSTALLED, null) ?: return emptyList()
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { i ->
                val o = array.optJSONObject(i) ?: return@mapNotNull null
                InstalledCloudStreamPlugin(
                    o.optString("internalName"), o.optString("name"), o.optInt("version"),
                    o.optString("filePath"), o.optString("pluginClassName"),
                )
            }
        }.getOrDefault(emptyList())
    }

    fun uninstall(context: Context, internalName: String) {
        val remaining = installed(context).filterNot { it.internalName == internalName }
        val file = File(pluginDirectory(context), internalName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(100) + ".cs3")
        runCatching { file.delete() }
        val array = JSONArray()
        remaining.forEach { array.put(JSONObject().put("internalName", it.internalName).put("name", it.name).put("version", it.version).put("filePath", it.filePath).put("pluginClassName", it.pluginClassName)) }
        prefs(context).edit().putString(INSTALLED, array.toString()).apply()
    }

    private fun saveInstalled(context: Context, plugin: InstalledCloudStreamPlugin) {
        val updated = installed(context).filterNot { it.internalName == plugin.internalName }.toMutableList()
        updated.add(plugin)
        val array = JSONArray()
        updated.forEach { array.put(JSONObject().put("internalName", it.internalName).put("name", it.name).put("version", it.version).put("filePath", it.filePath).put("pluginClassName", it.pluginClassName)) }
        prefs(context).edit().putString(INSTALLED, array.toString()).apply()
    }

    private fun validateArchive(file: File) {
        ZipFile(file).use { zip ->
            require(zip.getEntry("manifest.json") != null) { "Manifest CloudStream tidak ditemukan." }
            require(zip.getEntry("classes.dex") != null) { "DEX ekstensi tidak ditemukan." }
            val manifest = JSONObject(zip.getInputStream(zip.getEntry("manifest.json")).bufferedReader().use { it.readText() })
            require(manifest.optString("pluginClassName").isNotBlank()) { "Nama class plugin tidak valid." }
            require(!manifest.optBoolean("requiresResources", false)) { "Ekstensi ini membutuhkan resource Android khusus yang belum didukung." }
        }
    }

    private fun readManifest(file: File): JSONObject =
        ZipFile(file).use { zip ->
            val entry = zip.getEntry("manifest.json") ?: error("Manifest tidak ditemukan.")
            JSONObject(zip.getInputStream(entry).bufferedReader().use { it.readText() })
        }

    private fun loadPlugin(context: Context, file: File, manifest: JSONObject): Boolean {
        loadedPlugins[file.absolutePath]?.let { return true }
        return runCatching {
            val optimized = File(context.codeCacheDir, "cloudstream-dex").apply { mkdirs() }
            val loader = DexClassLoader(file.absolutePath, optimized.absolutePath, null, context.classLoader)
            val className = manifest.getString("pluginClassName")
            val instance = loader.loadClass(className).getDeclaredConstructor().newInstance()
            val plugin = instance as? BasePlugin ?: error("Class ekstensi bukan turunan BasePlugin.")
            plugin.filename = file.absolutePath
            if (plugin is Plugin) plugin.load(context)
            else plugin.load()
            loadedPlugins[file.absolutePath] = plugin
            true
        }.getOrElse { false }
    }

    private fun httpGet(url: String, maxBytes: Long): String =
        String(httpBytes(url, maxBytes), Charsets.UTF_8)

    private fun httpBytes(url: String, maxBytes: Long): ByteArray {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.connectTimeout = 20_000
        connection.readTimeout = 30_000
        connection.instanceFollowRedirects = true
        connection.setRequestProperty("User-Agent", "AniList-App/CloudStreamExtensionManager")
        connection.setRequestProperty("Accept", "application/json, application/octet-stream, */*")
        try {
            val code = connection.responseCode
            require(code in 200..299) { "Server mengembalikan HTTP $code." }
            val length = connection.contentLengthLong
            require(length <= maxBytes || length < 0) { "File melebihi batas ukuran." }
            val output = java.io.ByteArrayOutputStream()
            connection.inputStream.use { input ->
                val buffer = ByteArray(16 * 1024)
                var total = 0L
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    total += read
                    require(total <= maxBytes) { "File melebihi batas ukuran." }
                    output.write(buffer, 0, read)
                }
            }
            return output.toByteArray()
        } finally {
            connection.disconnect()
        }
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}
