package com.example.ui
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.web.CloudStreamExtensionManager
import com.example.web.CloudStreamPluginEntry
import kotlinx.coroutines.launch

@Composable
fun CloudStreamManagerDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var repositories by remember { mutableStateOf(CloudStreamExtensionManager.repositories(context)) }
    var installed by remember { mutableStateOf(CloudStreamExtensionManager.installed(context)) }
    var plugins by remember { mutableStateOf<List<CloudStreamPluginEntry>>(emptyList()) }
    var repoUrl by remember { mutableStateOf("") }
    var query by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("Memuat katalog ekstensi…") }
    var loading by remember { mutableStateOf(false) }
    var confirmInstall by remember { mutableStateOf<CloudStreamPluginEntry?>(null) }

    fun refresh() {
        scope.launch {
            loading = true
            message = "Memuat katalog repository…"
            runCatching { CloudStreamExtensionManager.fetchCatalog(context) }
                .onSuccess {
                    plugins = it
                    message = if (it.isEmpty()) "Belum ada ekstensi. Periksa URL repository." else it.size.toString() + " ekstensi tersedia."
                }
                .onFailure { message = it.message ?: "Gagal memuat repository." }
            repositories = CloudStreamExtensionManager.repositories(context)
            installed = CloudStreamExtensionManager.installed(context)
            loading = false
        }
    }

    LaunchedEffect(Unit) { refresh() }

    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(
            modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp, vertical = 28.dp),
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 6.dp,
        ) {
            Column(Modifier.fillMaxSize().padding(18.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column(Modifier.weight(1f)) {
                        Text("Ekstensi CloudStream", style = MaterialTheme.typography.titleLarge)
                        Text("Repository dan pemasangan provider .cs3", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    TextButton(onClick = onDismiss) { Text("Tutup") }
                }
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(value = repoUrl, onValueChange = { repoUrl = it }, modifier = Modifier.fillMaxWidth(), label = { Text("URL repository HTTPS") }, placeholder = { Text("https://…/repo.json") }, singleLine = true)
                Button(
                    onClick = {
                        val result = CloudStreamExtensionManager.addRepository(context, repoUrl)
                        message = result.fold(onSuccess = { repoUrl = ""; "Repository ditambahkan: " + it.name }, onFailure = { it.message ?: "Gagal menambahkan repository." })
                        repositories = CloudStreamExtensionManager.repositories(context)
                        refresh()
                    },
                    enabled = repoUrl.startsWith("https://") && !loading,
                    modifier = Modifier.fillMaxWidth(),
                ) { Text("Tambah repository") }

                Text("Repository terpasang", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(top = 10.dp, bottom = 6.dp))
                repositories.forEach { repo ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(repo.name, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
                        TextButton(onClick = {
                            CloudStreamExtensionManager.removeRepository(context, repo.url)
                            repositories = CloudStreamExtensionManager.repositories(context)
                            refresh()
                        }) { Text("Hapus") }
                    }
                }

                Spacer(Modifier.height(6.dp))
                OutlinedTextField(value = query, onValueChange = { query = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Cari ekstensi") }, singleLine = true)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(message, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    TextButton(onClick = { refresh() }, enabled = !loading) { Text("Muat ulang") }
                }
                if (loading) CircularProgressIndicator(Modifier.size(24.dp))

                LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(plugins.filter { it.name.contains(query, true) || it.description.contains(query, true) || it.internalName.contains(query, true) }, key = { it.internalName }) { plugin ->
                        val alreadyInstalled = installed.any { it.internalName == plugin.internalName }
                        Card(Modifier.fillMaxWidth()) {
                            Column(Modifier.fillMaxWidth().padding(12.dp)) {
                                Text(plugin.name, style = MaterialTheme.typography.titleSmall)
                                Text("v" + plugin.version + " • " + plugin.authors.ifBlank { "Unknown author" }, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                if (plugin.description.isNotBlank()) Text(plugin.description, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 5.dp))
                                Button(onClick = { confirmInstall = plugin }, enabled = !loading && plugin.status != 0 && !alreadyInstalled, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) {
                                    Text(if (alreadyInstalled) "Terpasang" else if (plugin.status == 0) "Tidak tersedia" else "Pasang")
                                }
                            }
                        }
                    }
                }

                if (installed.isNotEmpty()) Text("Terpasang: " + installed.joinToString { it.name }, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 8.dp))
                Text("Peringatan: ekstensi pihak ketiga menjalankan kode di dalam aplikasi. Pasang hanya dari repository yang kamu percaya.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 8.dp))
            }
        }
    }

    confirmInstall?.let { plugin ->
        AlertDialog(
            onDismissRequest = { confirmInstall = null },
            title = { Text("Pasang " + plugin.name + "?") },
            text = { Text("Ekstensi ini berasal dari repository pihak ketiga dan dapat menjalankan kode di aplikasi. Lanjutkan hanya jika kamu mempercayai sumbernya.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmInstall = null
                    scope.launch {
                        loading = true
                        message = "Mengunduh dan memuat " + plugin.name + "…"
                        val result = CloudStreamExtensionManager.installAndLoad(context, plugin)
                        installed = CloudStreamExtensionManager.installed(context)
                        message = result.fold(onSuccess = { it.name + " berhasil dipasang dan dimuat." }, onFailure = { it.message ?: "Pemasangan gagal." })
                        loading = false
                    }
                }) { Text("Pasang") }
            },
            dismissButton = { TextButton(onClick = { confirmInstall = null }) { Text("Batal") } },
        )
    }
}
