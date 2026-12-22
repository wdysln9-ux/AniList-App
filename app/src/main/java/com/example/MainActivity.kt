package com.example

import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.getValue
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import com.example.ui.AniListShellScreen
import com.example.ui.CloudStreamManagerDialog
import com.example.ui.theme.AniListTheme
import com.example.web.AniListHaptics
import com.example.web.AniListPageState
import com.example.web.AniListSiteConfig
import com.example.web.AniListWebEngine
import com.example.web.AniListWebViewModel
import com.example.web.AniTab
import com.example.web.AppIconManager
import com.example.web.BlobDownloadSaver
import com.example.web.CloudStreamExtensionManager
import com.example.web.LinkPolicy
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private val viewModel: AniListWebViewModel by viewModels()
    private var showCloudStreamManager by mutableStateOf(false)

    private var webView: WebView? = null
    private lateinit var webEngine: AniListWebEngine

    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var customFullscreenView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null

    private val singleFilePickerLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            val callback = pendingFileCallback
            pendingFileCallback = null
            callback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        }

    private val multiFilePickerLauncher =
        registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
            val callback = pendingFileCallback
            pendingFileCallback = null
            callback?.onReceiveValue(if (uris.isNotEmpty()) uris.toTypedArray() else null)
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )

        webEngine = AniListWebEngine(
            context = this,
            onThemeChanged = { bg, surface, primary, isDark ->
                viewModel.onThemeSynced(bg, surface, primary, isDark)
            },
            onCustomThemeSelected = { themeId ->
                viewModel.onCustomThemeSelected(themeId)
            },
            onSwapForumNotificationChanged = { swapped ->
                viewModel.onSwapForumNotificationChanged(swapped)
            },
            onAutoHideNavbarChanged = { enabled ->
                viewModel.onAutoHideNavbarChanged(enabled)
            },
            onRouteChanged = { url ->
                viewModel.onRouteChanged(url)
            },
            onUserStateChanged = { username, avatarUrl, unreadCount, isSignedIn, isLandingPage ->
                viewModel.onUserStateChanged(username, avatarUrl, unreadCount, isSignedIn, isLandingPage)
            },
            onTopBarScrollChanged = { visible ->
                viewModel.onTopBarScrollChanged(visible)
            },
            onPullGateChanged = { canPull ->
                viewModel.onPullToRefreshGateChanged(canPull)
            },
            onBlobDownload = { fileName, mimeType, base64 ->
                handleBlobDownload(fileName, mimeType, base64)
            },
            onHaptic = { kind ->
                triggerHaptic(kind)
            },
            onOpenCloudStreamManager = { showCloudStreamManager = true },
            onProgressChanged = { progress ->
                viewModel.onProgressChanged(progress)
            },
            onPageStarted = { url ->
                viewModel.onPageStarted(url)
            },
            onPageVisibleOrFinished = { url ->
                viewModel.onPageVisibleOrFinished(url)
            },
            onMainFrameError = { failingUrl ->
                viewModel.onMainFrameError(failingUrl)
            },
            onOpenExternalUrl = { url ->
                AniListWebEngine.openCustomTab(
                    context = this,
                    url = url,
                    toolbarArgb = viewModel.uiState.value.syncedTheme.backgroundArgb,
                )
            },
            onOpenSystemIntent = { url ->
                AniListWebEngine.openSystemIntent(this, url)
            },
            onShowFileChooser = { callback, params ->
                launchSafFilePicker(callback, params)
            },
            onEnterFullscreen = { view, callback ->
                enterFullscreen(view, callback)
            },
            onExitFullscreen = {
                exitFullscreen()
            },
        )

        webEngine.warmUp()
        lifecycleScope.launch {
            CloudStreamExtensionManager.loadInstalled(this@MainActivity)
        }

        val initialUrl = extractDeepLink(intent) ?: AniListSiteConfig.HOME_URL
        val createdWebView = getOrCreateWebView()
        if (savedInstanceState != null) {
            createdWebView.restoreState(savedInstanceState)
            if (createdWebView.url.isNullOrBlank()) {
                createdWebView.loadUrl(initialUrl)
            }
            viewModel.onRouteChanged(createdWebView.url ?: initialUrl)
        } else {
            viewModel.onRouteChanged(initialUrl)
            createdWebView.loadUrl(initialUrl)
        }

        setContent {
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()

            val isBooting = uiState.pageState is AniListPageState.InitialLoading
            LaunchedEffect(uiState.syncedTheme, isBooting) {
                val bgArgb = if (isBooting) {
                    Color.BLACK
                } else {
                    uiState.syncedTheme.backgroundArgb
                }
                val isLight = if (isBooting) false else !uiState.syncedTheme.isDark
                window.decorView.setBackgroundColor(bgArgb)
                val insetsController = WindowCompat.getInsetsController(window, window.decorView)
                insetsController.isAppearanceLightStatusBars = isLight
                insetsController.isAppearanceLightNavigationBars = isLight
            }

            LaunchedEffect(uiState.syncedTheme.customThemeId) {
                webEngine.applyCustomTheme(webView, uiState.syncedTheme.customThemeId)
            }

            LaunchedEffect(uiState.swapForumNotification) {
                webEngine.applySwapForumNotification(webView, uiState.swapForumNotification)
            }

            LaunchedEffect(uiState.autoHideNavbar) {
                webEngine.applyAutoHideNavbar(webView, uiState.autoHideNavbar)
            }

            LaunchedEffect(uiState.isOnline) {
                webEngine.updateNetworkCacheMode(webView, uiState.isOnline)
            }

            LaunchedEffect(Unit) {
                viewModel.autoReloadEvents.collect {
                    retryLoad()
                }
            }

            BackHandler(enabled = true) {
                if (customFullscreenView != null) {
                    exitFullscreen()
                    return@BackHandler
                }
                webEngine.handleSmartBack(
                    webView = webView,
                    onExitApp = { finish() },
                )
            }

            AniListTheme(syncedTheme = uiState.syncedTheme) {
                if (showCloudStreamManager) {
                    CloudStreamManagerDialog(onDismiss = { showCloudStreamManager = false })
                }
                AniListShellScreen(
                    uiState = uiState,
                    webViewProvider = { getOrCreateWebView() },
                    onRefresh = {
                        triggerHaptic("key")
                        viewModel.onRefreshTriggered()
                        webView?.reload()
                    },
                    onRetry = {
                        triggerHaptic("confirm")
                        retryLoad()
                    },
                    onOpenInBrowser = { url ->
                        triggerHaptic("tick")
                        AniListWebEngine.openCustomTab(
                            context = this@MainActivity,
                            url = url,
                            toolbarArgb = uiState.syncedTheme.backgroundArgb,
                        )
                    },
                    onSelectTab = { tab ->
                        if (uiState.activeTab == tab) {
                            webEngine.scrollToTop(webView)
                        } else {
                            viewModel.onTabSelectedOptimistic(tab)
                            webEngine.navigateToPath(webView, viewModel.targetPathForTab(tab))
                        }
                    },
                    onBrandClick = {
                        if (uiState.activeTab == AniTab.HOME) {
                            webEngine.scrollToTop(webView)
                        } else {
                            viewModel.onTabSelectedOptimistic(AniTab.HOME)
                            webEngine.navigateToPath(webView, viewModel.targetPathForTab(AniTab.HOME))
                        }
                    },
                    onTopForumOrNotificationClick = {
                        val targetPath = if (uiState.swapForumNotification) {
                            viewModel.targetPathForNotifications()
                        } else {
                            viewModel.targetPathForForum()
                        }
                        viewModel.onHeaderDestinationSelected(targetPath)
                        webEngine.navigateToPath(webView, targetPath)
                    },
                    onProfileClick = {
                        val targetPath = viewModel.targetPathForProfile()
                        viewModel.onHeaderDestinationSelected(targetPath)
                        webEngine.navigateToPath(webView, targetPath)
                    },
                    onSettingsClick = {
                        val targetPath = viewModel.targetPathForSettings()
                        viewModel.onHeaderDestinationSelected(targetPath)
                        webEngine.navigateToPath(webView, targetPath)
                    },
                    onSignInClick = {
                        val targetPath = viewModel.targetPathForSignIn()
                        viewModel.onHeaderDestinationSelected(targetPath)
                        webEngine.navigateToPath(webView, targetPath)
                    },
                    onInsetsChanged = { statusDp, navDp, topBarDp, bottomBarDp, topBarVisible, bottomBarVisible, hasTopSpace, isLanding ->
                        webEngine.updateWebInsets(
                            webView = webView,
                            statusDp = statusDp,
                            navDp = navDp,
                            topBarDp = topBarDp,
                            bottomBarDp = bottomBarDp,
                            topBarVisible = topBarVisible,
                            bottomBarVisible = bottomBarVisible,
                            hasTopSpace = hasTopSpace,
                            isLanding = isLanding,
                        )
                    },
                    onBlurPillRectChanged = { which, rect ->
                        webEngine.updateBlurPillRect(webView, which, rect)
                    },
                )
            }
        }
    }

    private fun triggerHaptic(kind: String) {
        AniListHaptics.play(this, kind, webView ?: window.decorView)
    }

    private fun getOrCreateWebView(): WebView {
        val existing = webView
        if (existing != null) return existing
        val created = webEngine.createWebView(viewModel.uiState.value.syncedTheme.backgroundArgb)
        webView = created
        return created
    }

    private fun retryLoad() {
        viewModel.onRetryClicked()
        val target = webView ?: return
        val url = viewModel.uiState.value.currentUrl.ifBlank { AniListSiteConfig.HOME_URL }
        if (target.url.isNullOrBlank() || target.url == "about:blank") {
            target.loadUrl(url)
        } else {
            target.reload()
        }
    }

    private fun launchSafFilePicker(
        callback: ValueCallback<Array<Uri>>,
        params: WebChromeClient.FileChooserParams,
    ): Boolean {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = callback

        val acceptTypes = params.acceptTypes
            ?.filter { it.isNotBlank() }
            ?.map { type ->
                when {
                    type.startsWith(".") -> "*/*"
                    type.contains("/") -> type
                    else -> "*/*"
                }
            }
            ?.distinct()
            ?.toTypedArray()
            ?.takeIf { it.isNotEmpty() }
            ?: arrayOf("*/*")

        val isMultiple = params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE
        return runCatching {
            if (isMultiple) {
                multiFilePickerLauncher.launch(acceptTypes)
            } else {
                singleFilePickerLauncher.launch(acceptTypes)
            }
            true
        }.getOrElse {
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            false
        }
    }

    private fun handleBlobDownload(fileName: String, mimeType: String, base64: String) {
        lifecycleScope.launch {
            val result = BlobDownloadSaver.saveBase64File(
                context = this@MainActivity,
                rawFileName = fileName,
                mimeType = mimeType,
                base64Payload = base64,
            )
            val message = if (result.isSuccess) {
                "${getString(R.string.download_saved)}: ${result.getOrNull()}"
            } else {
                getString(R.string.download_failed)
            }
            Toast.makeText(this@MainActivity, message, Toast.LENGTH_SHORT).show()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val deepLinkUrl = extractDeepLink(intent)
        if (!deepLinkUrl.isNullOrBlank()) {
            webView?.loadUrl(deepLinkUrl)
        }
    }

    private fun extractDeepLink(intent: Intent?): String? {
        val data = intent?.data ?: return null
        val host = data.host?.lowercase() ?: return null
        return if (LinkPolicy.isAniListHost(host)) data.toString() else null
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView?.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
    }

    override fun onPause() {
        runCatching { CookieManager.getInstance().flush() }
        webView?.onPause()
        super.onPause()
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) {
            AppIconManager.applyPendingIconIfNeeded(applicationContext)
        }
    }

    private fun enterFullscreen(view: View, callback: WebChromeClient.CustomViewCallback) {
        if (customFullscreenView != null) {
            exitFullscreen()
        }
        customFullscreenView = view
        customViewCallback = callback
        view.setBackgroundColor(Color.BLACK)
        (window.decorView as? ViewGroup)?.addView(
            view,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun exitFullscreen() {
        val view = customFullscreenView ?: return
        customFullscreenView = null
        (window.decorView as? ViewGroup)?.removeView(view)
        val callback = customViewCallback
        customViewCallback = null
        callback?.onCustomViewHidden()
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.show(WindowInsetsCompat.Type.systemBars())
    }

    override fun onDestroy() {
        exitFullscreen()
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        webView?.let { wv ->
            wv.stopLoading()
            wv.removeJavascriptInterface(AniListSiteConfig.JS_BRIDGE_NAME)
            wv.destroy()
        }
        webView = null
        super.onDestroy()
    }
}
